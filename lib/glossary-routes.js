// Per-project glossary endpoint used by the client for context-aware STT.
import { writeJson, readJsonObject, writeMethodNotAllowed, isTrustedCaller } from './http-util.js'

export function registerGlossaryRoutes(ctx, { store }) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/dsh-voice/glossary',
    handler: async (req, res) => {
      if (req.method !== 'GET' && req.method !== 'POST') {
        writeMethodNotAllowed(res, 'GET, POST', { ok: false, error: { code: 'method', message: 'GET or POST only' } })
        return
      }
      if (!isTrustedCaller(req)) {
        writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } })
        return
      }

      if (req.method === 'GET') {
        const url = new URL(req.url || '/', 'http://127.0.0.1')
        const key = url.searchParams.get('key') || ''
        writeJson(res, 200, { ok: true, key, words: store.get(key) })
        return
      }

      const parsed = await readJsonObject(req, res, 64 * 1024)
      if (!parsed.ok) return
      const payload = parsed.payload
      const key = String(payload.key || '').slice(0, 120)
      if (!key) {
        writeJson(res, 400, { ok: false, error: { code: 'key', message: 'key is required' } })
        return
      }
      const words = store.merge(key, Array.isArray(payload.words) ? payload.words : [])
      writeJson(res, 200, { ok: true, key, words })
    },
  }), 'dsh-voice: glossary route')
}
