// Meeting notes HTTP route (#486).
import { writeJson, writeMethodNotAllowed, isTrustedCaller, readJsonObject } from './http-util.js'

export function registerMeetingRoutes(ctx, { live, summarizeMeeting }) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact', path: '/dsh-voice/meeting-notes',
    handler: async (req, res) => {
      if (req.method !== 'POST') { writeMethodNotAllowed(res, 'POST', { ok: false, error: { code: 'method', message: 'POST only' } }); return }
      if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
      const parsed = await readJsonObject(req, res, 512 * 1024)
      if (!parsed.ok) return
      const p = parsed.payload || {}
      const text = typeof p.text === 'string' ? p.text.slice(0, 200000) : ''
      const segments = Array.isArray(p.segments)
        ? p.segments.slice(0, 5000).map((s) => ({
            speaker: typeof (s && s.speaker) === 'string' ? s.speaker.slice(0, 80) : '',
            startMs: Number(s && s.startMs) || 0,
            endMs: Number(s && s.endMs) || 0,
            text: typeof (s && s.text) === 'string' ? s.text.slice(0, 12000) : '',
          }))
        : null
      const mode = p.mode === 'brief' ? 'brief' : 'meeting'
      if (!text.trim() && !(segments && segments.length)) {
        writeJson(res, 400, { ok: false, error: { code: 'empty', message: 'text or segments is required' } })
        return
      }
      if (typeof summarizeMeeting !== 'function') {
        writeJson(res, 503, { ok: false, error: { code: 'unavailable', message: 'meeting notes are unavailable' } })
        return
      }
      const out = await summarizeMeeting({ text, segments, mode })
      const body = { ok: !out.error, notes: out.notes || '', mode: out.mode || mode }
      if (out.error) body.error = { code: 'meeting-notes', message: String(out.error) }
      writeJson(res, 200, body)
    },
  }), 'dsh-voice: meeting notes route')
}
