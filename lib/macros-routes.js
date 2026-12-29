// Trusted macro sandbox route (#491).
import { writeJson, writeMethodNotAllowed, isTrustedCaller, readJsonObject } from './http-util.js'
import { testVoiceMacros, MACRO_PRESETS } from './macros.js'

function sanitizeMacros(input) {
  if (!Array.isArray(input)) return []
  return input.slice(0, 100)
    .filter((m) => m && typeof m === 'object')
    .map((m) => ({
      trigger: String(m.trigger || '').slice(0, 500),
      template: String(m.template || '').slice(0, 4000),
      autoSend: m.autoSend === true,
    }))
}

export function registerMacroRoutes(ctx, { live } = {}) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact', path: '/dsh-voice/macros/presets',
    handler: async (req, res) => {
      if (req.method !== 'GET') { writeMethodNotAllowed(res, 'GET', { ok: false, error: { code: 'method', message: 'GET only' } }); return }
      if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
      writeJson(res, 200, { ok: true, presets: MACRO_PRESETS })
    },
  }), 'dsh-voice: macros presets route')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact', path: '/dsh-voice/macros/test',
    handler: async (req, res) => {
      if (req.method !== 'POST') { writeMethodNotAllowed(res, 'POST', { ok: false, error: { code: 'method', message: 'POST only' } }); return }
      if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
      const parsed = await readJsonObject(req, res, 65536)
      if (!parsed.ok) return
      const payload = parsed.payload || {}
      const cfg = (live() || {})
      const text = typeof payload.text === 'string' ? payload.text.slice(0, 4000) : ''
      const macros = Array.isArray(payload.macros) ? sanitizeMacros(payload.macros) : sanitizeMacros(cfg.voiceMacros)
      const mode = typeof payload.mode === 'string' ? payload.mode.slice(0, 40) : 'clean'
      const result = testVoiceMacros(text, macros, { mode })
      writeJson(res, 200, { ok: true, result, presets: MACRO_PRESETS })
    },
  }), 'dsh-voice: macros sandbox route')
}
