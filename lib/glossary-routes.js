// Per-project glossary endpoint used by the client for context-aware STT.
import { writeJson, readJsonObject, writeMethodNotAllowed, isTrustedCaller } from './http-util.js'
import { extractProjectTerms } from './project-glossary.js'

export function registerGlossaryRoutes(ctx, { store, live }) {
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

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/dsh-voice/glossary/project',
    handler: async (req, res) => {
      if (req.method !== 'GET' && req.method !== 'POST') {
        writeMethodNotAllowed(res, 'GET, POST', { ok: false, error: { code: 'method', message: 'GET or POST only' } })
        return
      }
      if (!isTrustedCaller(req)) {
        writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } })
        return
      }
      const cfg = typeof live === 'function' ? (live() || {}) : {}
      if (cfg.projectGlossary === false) {
        writeJson(res, 200, { ok: true, disabled: true, terms: [], count: 0, profile: null, cached: false })
        return
      }
      const maxTerms = Number(cfg.maxProjectTerms) || 80
      if (req.method === 'GET') {
        const url = new URL(req.url || '/', 'http://127.0.0.1')
        const workspace = url.searchParams.get('workspace') || ''
        if (!workspace) {
          writeJson(res, 400, { ok: false, error: { code: 'workspace', message: 'workspace is required' } })
          return
        }
        try {
          const result = extractProjectTerms(workspace, {
            maxTerms,
            force: url.searchParams.get('refresh') === '1',
          })
          const profile = typeof store.getProfile === 'function' ? store.getProfile(result.workspace) : null
          writeJson(res, 200, { ok: true, ...result, profile })
        } catch {
          writeJson(res, 400, { ok: false, error: { code: 'workspace', message: 'invalid workspace path' } })
        }
        return
      }
      const parsed = await readJsonObject(req, res, 64 * 1024)
      if (!parsed.ok) return
      const workspace = String(parsed.payload.workspace || '').trim()
      if (!workspace) {
        writeJson(res, 400, { ok: false, error: { code: 'workspace', message: 'workspace is required' } })
        return
      }
      try {
        const result = extractProjectTerms(workspace, { maxTerms, force: true })
        let profile = typeof store.getProfile === 'function' ? store.getProfile(result.workspace) : null
        if (parsed.payload.profile !== undefined) {
          profile = typeof store.setProfile === 'function' ? store.setProfile(result.workspace, parsed.payload.profile) : null
          if (!profile) {
            writeJson(res, 400, { ok: false, error: { code: 'profile', message: 'invalid project profile' } })
            return
          }
        }
        writeJson(res, 200, { ok: true, ...result, profile })
      } catch {
        writeJson(res, 400, { ok: false, error: { code: 'workspace', message: 'invalid workspace path' } })
      }
    },
  }), 'dsh-voice: project glossary route')
}
