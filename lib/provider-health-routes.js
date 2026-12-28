// Provider health and circuit-breaker routes (#479).
import { defaultProviderRegistry } from './providers.js'
import { writeJson, writeMethodNotAllowed, isTrustedCaller, readJsonObject } from './http-util.js'

export function createProviderHealthService({ resolveKey, breaker, cacheMs = 30000 } = {}) {
  let cachedHealth = null
  let cachedHealthAt = 0

  async function getProviderHealth(cfg) {
    const now = Date.now()
    let health
    if (cachedHealth && (now - cachedHealthAt < cacheMs)) {
      health = cachedHealth
    } else {
      const activeKeys = new Set()
      for (const entry of (cfg?.dictation?.chain || [])) {
        if (entry?.provider) activeKeys.add(entry.provider)
      }
      for (const entry of (cfg?.message?.chain || [])) {
        if (entry?.provider) activeKeys.add(entry.provider)
      }
      health = await defaultProviderRegistry.checkHealth({ resolveKey, cfg }, { keys: Array.from(activeKeys) })
      const customList = Array.isArray(cfg?.customProviders) ? cfg.customProviders : []
      for (const spec of customList) {
        const key = String(spec && spec.key || '').trim()
        if (key && activeKeys.has(key) && !health[key]) {
          const configured = Boolean(spec.baseURL && spec.model)
          let hasKey = true
          if (spec.keyEnv) {
            const k = await resolveKey?.(spec.keyEnv)
            hasKey = Boolean(k)
          }
          health[key] = {
            key, configured, hasKey,
            ok: configured && hasKey,
            reason: !configured ? 'missing baseURL or model' : (!hasKey ? `no ${spec.keyEnv}` : null),
          }
        }
      }
      cachedHealth = health
      cachedHealthAt = now
    }
    const circuit = breaker && typeof breaker.snapshot === 'function' ? breaker.snapshot() : {}
    const out = {}
    for (const [key, item] of Object.entries(health)) {
      const c = circuit[key]
      out[key] = {
        ...item,
        circuitState: c ? c.state : 'CLOSED',
        cooldownUntil: c ? c.cooldownUntil : 0,
        circuitFailures: c ? c.failures : 0,
        configLocked: c ? Boolean(c.configLocked) : false,
      }
    }
    return out
  }

  function registerRoutes(ctx, live) {
    ctx.effect(() => ctx.webServer.register({
      kind: 'exact',
      path: '/dsh-voice/providers/health',
      handler: async (req, res) => {
        if (req.method !== 'GET') { writeMethodNotAllowed(res, 'GET', { ok: false, error: { code: 'method', message: 'GET only' } }); return }
        if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
        const cfg = live()
        const health = await getProviderHealth(cfg)
        writeJson(res, 200, { ok: true, health })
      },
    }), 'dsh-voice: provider health route')

    ctx.effect(() => ctx.webServer.register({
      kind: 'exact',
      path: '/dsh-voice/providers/reset-circuit',
      handler: async (req, res) => {
        if (req.method !== 'POST') { writeMethodNotAllowed(res, 'POST', { ok: false, error: { code: 'method', message: 'POST only' } }); return }
        if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
        const parsed = await readJsonObject(req, res, 16384)
        if (!parsed.ok) return
        const provider = parsed.payload && typeof parsed.payload.provider === 'string' && parsed.payload.provider.trim()
          ? parsed.payload.provider.trim() : null
        if (breaker && typeof breaker.reset === 'function') breaker.reset(provider)
        writeJson(res, 200, {
          ok: true,
          reset: provider || 'all',
          circuitBreakers: breaker && typeof breaker.snapshot === 'function' ? breaker.snapshot() : {},
        })
      },
    }), 'dsh-voice: reset circuit route')
  }

  return { getProviderHealth, registerRoutes }
}