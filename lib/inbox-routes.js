// Voice Inbox HTTP routes and watch-folder poller (#496).
import { writeJson, writeMethodNotAllowed, isTrustedCaller, readJsonObject } from './http-util.js'
import { createVoiceInbox } from './voice-inbox.js'

export function registerInboxRoutes(ctx, { live, transcribe, processor = null } = {}) {
  const inbox = processor || createVoiceInbox({ live, transcribe })
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact', path: '/dsh-voice/inbox/status',
    handler: async (req, res) => {
      if (req.method !== 'GET') { writeMethodNotAllowed(res, 'GET', { ok: false, error: { code: 'method', message: 'GET only' } }); return }
      if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
      writeJson(res, 200, { ok: true, inbox: inbox.getStatus() })
    },
  }), 'dsh-voice: inbox status route')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact', path: '/dsh-voice/inbox/scan',
    handler: async (req, res) => {
      if (req.method !== 'POST') { writeMethodNotAllowed(res, 'POST', { ok: false, error: { code: 'method', message: 'POST only' } }); return }
      if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
      const parsed = await readJsonObject(req, res, 4096)
      if (!parsed.ok) return
      const result = await inbox.scanOnce()
      const summary = { ok: result.ok !== false, processed: result.processed || [], skipped: result.skipped || [], errors: result.errors || [] }
      if (result.error) summary.error = { code: 'inbox', message: String(result.error) }
      writeJson(res, result.ok === false ? 400 : 200, { ...summary, inbox: inbox.getStatus() })
    },
  }), 'dsh-voice: inbox scan route')

  let last = 0
  ctx.effect(() => {
    const timer = setInterval(() => {
      const cfg = live() || {}
      if (cfg.inboxEnabled !== true) return
      if (!String(cfg.inboxDir || '').trim()) return
      const sec = Math.max(10, Math.min(3600, Number(cfg.inboxPollSec) || 30))
      const now = Date.now()
      if (last && now - last < sec * 1000) return
      last = now
      inbox.scanOnce().catch(() => null)
    }, 5000)
    if (timer && typeof timer.unref === 'function') timer.unref()
    return () => clearInterval(timer)
  }, 'dsh-voice: inbox poller')
  return inbox
}
