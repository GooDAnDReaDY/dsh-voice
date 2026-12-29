// Trusted POST /dsh-voice/tts route (#482).
import { writeJson, writeMethodNotAllowed, isTrustedCaller, readJsonObject } from './http-util.js'
import { synthesizeTts } from './tts.js'

export function registerTtsRoutes(ctx, { live, resolveKey, statsTracker } = {}) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact', path: '/dsh-voice/tts',
    handler: async (req, res) => {
      if (req.method !== 'POST') { writeMethodNotAllowed(res, 'POST', { ok: false, error: { code: 'method', message: 'POST only' } }); return }
      if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
      const parsed = await readJsonObject(req, res, 65536)
      if (!parsed.ok) return
      const payload = parsed.payload || {}
      const text = typeof payload.text === 'string' ? payload.text.trim() : ''
      if (!text) { writeJson(res, 400, { ok: false, error: { code: 'empty', message: 'text is required' } }); return }
      if (text.length > 4000) { writeJson(res, 413, { ok: false, error: { code: 'too-long', message: 'text must be 4000 characters or fewer' } }); return }
      const cfg = live() || {}
      const controller = new AbortController()
      const onClose = () => { if (!res.writableEnded) { try { controller.abort() } catch { /* ignore */ void 0 } } }
      if (typeof res.on === 'function') res.on('close', onClose)
      let result
      try {
        result = await synthesizeTts({ text, cfg, resolveKey, statsTracker, signal: controller.signal })
      } finally {
        if (typeof res.off === 'function') res.off('close', onClose)
      }
      if (!result.ok) {
        const status = result.code === 'localOnly' ? 403 : (result.code === 'budget' ? 402 : (result.code === 'empty' ? 400 : 502))
        writeJson(res, status, {
          ok: false,
          error: { code: result.code || 'tts', message: result.error || 'TTS failed' },
          ...(Array.isArray(result.skipped) && result.skipped.length ? { skipped: result.skipped } : {}),
        })
        return
      }
      if (result.browserSpeech) {
        writeJson(res, 200, {
          ok: true, provider: result.provider, browserSpeech: true, text: result.text,
          mimeType: result.mimeType || 'text/plain', voice: result.voice || cfg.ttsVoice || 'alloy',
          ...(result.redacted ? { redacted: true } : {}),
        })
        return
      }
      const audio = Buffer.isBuffer(result.audio) ? result.audio : Buffer.from(result.audio || [])
      res.writeHead(200, {
        'Content-Type': result.mimeType || 'audio/mpeg',
        'Content-Length': String(audio.length),
        'Cache-Control': 'no-store',
        'X-Dsh-Voice-Provider': String(result.provider || 'tts'),
      })
      res.end(audio)
    },
  }), 'dsh-voice: tts route')
}
