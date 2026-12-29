// Opt-in loopback external trigger endpoint and SSE event delivery (#502).
import {
  writeJson, writeMethodNotAllowed, readJsonObject, isTrustedCaller, isLoopback,
  verifyVoiceSessionToken, hasDshAuthCookie, hasSameOrigin,
} from './http-util.js'

const ACTIONS = new Set(['toggle', 'start', 'stop', 'cancel', 'cycle_mode'])
const PING_MS = 20000

export function createTriggerService({ now = () => Date.now() } = {}) {
  const clients = new Set()
  let seq = 0

  function dropClient(client) {
    if (!client || client.closed) return
    client.closed = true
    if (client.ping) { try { clearInterval(client.ping) } catch { /* ignore */ void 0 } client.ping = null }
    clients.delete(client)
  }

  function addClient(req, res) {
    let params = null
    try { params = new URL(String(req.url || '/'), 'http://127.0.0.1').searchParams } catch { params = null }
    const activeParam = params ? String(params.get('active') || '1').toLowerCase() : '1'
    const active = activeParam !== '0' && activeParam !== 'false'
    const tab = params ? String(params.get('tab') || '').slice(0, 64) : ''
    const client = { res, active, tab, seq: ++seq, connectedAt: now(), closed: false, ping: null }
    clients.add(client)
    client.ping = setInterval(() => {
      if (client.closed) return
      try { res.write(': ping\n\n') } catch { dropClient(client) }
    }, PING_MS)
    if (client.ping && typeof client.ping.unref === 'function') client.ping.unref()
    const cleanup = () => dropClient(client)
    if (req && typeof req.on === 'function') req.on('close', cleanup)
    if (res && typeof res.on === 'function') res.on('close', cleanup)
    return client
  }

  function broadcast(event) {
    const active = Array.from(clients)
      .filter((c) => !c.closed && c.active)
      .sort((a, b) => b.seq - a.seq)
    const payload = 'event: trigger\ndata: ' + JSON.stringify(event) + '\n\n'
    for (const client of active) {
      try {
        client.res.write(payload)
        return { deliveredClients: 1, tab: client.tab }
      } catch {
        dropClient(client)
      }
    }
    return { deliveredClients: 0, tab: '' }
  }

  function closeAll() {
    for (const client of Array.from(clients)) {
      dropClient(client)
      try {
        if (client.res && typeof client.res.end === 'function' && !client.res.writableEnded) client.res.end()
      } catch { /* ignore */ void 0 }
    }
    return clients.size
  }

  return {
    addClient,
    broadcast,
    dropClient,
    closeAll,
    clientCount: () => clients.size,
    activeCount: () => Array.from(clients).filter((c) => !c.closed && c.active).length,
  }
}

export function registerTriggerRoutes(ctx, { live } = {}) {
  const trigger = createTriggerService()

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact', path: '/dsh-voice/trigger',
    handler: async (req, res) => {
      if (req.method !== 'POST') { writeMethodNotAllowed(res, 'POST', { ok: false, error: { code: 'method', message: 'POST only' } }); return }
      const cfg = live() || {}
      if (cfg.externalTriggerEnabled !== true) {
        writeJson(res, 403, { ok: false, error: { code: 'disabled', message: 'externalTriggerEnabled is false' } })
        return
      }
      if (!isTrustedCaller(req, { loopbackOnly: true }) || !isLoopback(req.socket?.remoteAddress || req.connection?.remoteAddress || '')) {
        writeJson(res, 403, { ok: false, error: { code: 'loopback', message: 'trigger requires a loopback caller' } })
        return
      }
      const token = req.headers?.['x-dsh-voice-token'] || req.headers?.['x-voice-token'] || ''
      const validToken = Boolean(token && verifyVoiceSessionToken(token))
      const cookieOk = hasDshAuthCookie(req) && hasSameOrigin(req)
      if (!validToken && !cookieOk) {
        writeJson(res, 401, { ok: false, error: { code: 'auth', message: 'valid x-dsh-voice-token or session cookie required' } })
        return
      }
      const parsed = await readJsonObject(req, res, 4096)
      if (!parsed.ok) return
      const payload = parsed.payload || {}
      const action = String(payload.action || '').trim()
      if (!ACTIONS.has(action)) {
        writeJson(res, 400, { ok: false, error: { code: 'action', message: 'action must be toggle, start, stop, cancel, or cycle_mode' } })
        return
      }
      const mode = payload.mode === 'dictation' || payload.mode === 'message' ? payload.mode : ''
      const out = trigger.broadcast({ action, mode, at: Date.now() })
      writeJson(res, 200, {
        ok: true,
        deliveredClients: out.deliveredClients,
        action,
        ...(mode ? { mode } : {}),
      })
    },
  }), 'dsh-voice: external trigger route')

  ctx.effect(() => {
    const unregister = ctx.webServer.register({
      kind: 'exact', path: '/dsh-voice/events',
      handler: async (req, res) => {
        if (req.method !== 'GET') { writeMethodNotAllowed(res, 'GET', { ok: false, error: { code: 'method', message: 'GET only' } }); return }
        if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
        const cfg = live() || {}
        if (cfg.externalTriggerEnabled !== true) {
          writeJson(res, 403, { ok: false, error: { code: 'disabled', message: 'externalTriggerEnabled is false' } })
          return
        }
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no',
        })
        if (typeof res.flushHeaders === 'function') res.flushHeaders()
        res.write('retry: 2000\n\n')
        trigger.addClient(req, res)
      },
    })
    return () => {
      if (typeof unregister === 'function') unregister()
      trigger.closeAll()
    }
  }, 'dsh-voice: external trigger events route')

  return trigger
}
