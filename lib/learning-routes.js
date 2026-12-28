// Correction learner route (#455): observe edits, list suggestions, accept/dismiss.
import { writeJson, readJsonObject, writeMethodNotAllowed, isTrustedCaller } from './http-util.js'
import { extractCorrections } from './correction-learner.js'

const MAX_DICTIONARY_ENTRIES = 500

/**
 * @param {object} ctx cordis context with webServer
 * @param {{ store: ReturnType<import('./correction-learner.js').createLearningStore>, live: Function, updateConfig?: Function, getRevision?: Function }} deps
 */
export function registerLearningRoutes(ctx, { store, live, updateConfig, getRevision }) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/dsh-voice/learning',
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
        writeJson(res, 200, { ok: true, suggestions: store.suggestions(), threshold: store.threshold })
        return
      }

      const parsed = await readJsonObject(req, res, 64 * 1024)
      if (!parsed.ok) return
      const payload = parsed.payload
      const action = String(payload.action || 'observe')

      if (action === 'observe') {
        let corrections = Array.isArray(payload.corrections) ? payload.corrections : null
        if (!corrections && typeof payload.before === 'string' && typeof payload.after === 'string') {
          corrections = extractCorrections(payload.before, payload.after)
        }
        if (!corrections) {
          writeJson(res, 400, { ok: false, error: { code: 'body', message: 'corrections[] or before/after strings are required' } })
          return
        }
        const result = store.observe(corrections)
        writeJson(res, 200, { ok: true, ...result, suggestions: store.suggestions() })
        return
      }

      if (action === 'accept') {
        const from = String(payload.from || '').trim()
        const to = String(payload.to || '').trim()
        if (!from) {
          writeJson(res, 400, { ok: false, error: { code: 'body', message: 'from is required' } })
          return
        }
        // Validate and update the dictionary before removing the learned pair so a
        // failed/capped update never silently drops the suggestion (#469).
        const pending = typeof store.lookup === 'function' ? store.lookup(from, to) : null
        if (!pending) {
          writeJson(res, 404, { ok: false, error: { code: 'not-found', message: 'no matching suggestion' } })
          return
        }
        const cfg = live() || {}
        const current = Array.isArray(cfg.jargonDictionary) ? cfg.jargonDictionary : []
        const exists = current.some((entry) => entry && String(entry.from || '').toLowerCase() === pending.from.toLowerCase()
          && String(entry.to || '').toLowerCase() === pending.to.toLowerCase())
        let addedToDictionary = false
        if (!exists) {
          if (typeof updateConfig !== 'function') {
            writeJson(res, 503, { ok: false, error: { code: 'unavailable', message: 'settings service is not available' } })
            return
          }
          if (current.length >= MAX_DICTIONARY_ENTRIES) {
            writeJson(res, 409, { ok: false, error: { code: 'dictionary-full', message: `jargonDictionary limit is ${MAX_DICTIONARY_ENTRIES}` } })
            return
          }
          try {
            await updateConfig({ jargonDictionary: [...current, { from: pending.from, to: pending.to }] })
          } catch (err) {
            writeJson(res, 500, { ok: false, error: { code: 'config', message: String(err && err.message ? err.message : err) } })
            return
          }
          addedToDictionary = true
        }
        const accepted = store.accept(pending.from, pending.to)
        if (!accepted) {
          writeJson(res, 404, { ok: false, error: { code: 'not-found', message: 'no matching suggestion' } })
          return
        }
        let revision
        if (typeof getRevision === 'function') {
          try { revision = getRevision() } catch { /* revision is best-effort metadata */ void 0 }
        }
        writeJson(res, 200, {
          ok: true, accepted, addedToDictionary,
          ...(typeof revision === 'number' ? { revision } : {}),
        })
        return
      }

      if (action === 'dismiss') {
        const dismissed = store.dismiss(String(payload.from || '').trim(), String(payload.to || '').trim())
        writeJson(res, 200, { ok: true, dismissed })
        return
      }

      if (action === 'clear') {
        store.clear()
        writeJson(res, 200, { ok: true })
        return
      }

      if (action === 'dismiss_all') {
        const dismissed = typeof store.dismissAll === 'function' ? store.dismissAll() : 0
        writeJson(res, 200, { ok: true, dismissed, suggestions: store.suggestions() })
        return
      }

      if (action === 'reset_ignored') {
        const reset = typeof store.resetIgnored === 'function' ? store.resetIgnored() : 0
        writeJson(res, 200, { ok: true, reset, suggestions: store.suggestions() })
        return
      }

      if (action === 'export') {
        const cfg = live() || {}
        writeJson(res, 200, {
          ok: true,
          dictionary: Array.isArray(cfg.jargonDictionary) ? cfg.jargonDictionary : [],
          learned: typeof store.all === 'function' ? store.all() : [],
          suggestions: store.suggestions(),
        })
        return
      }

      if (action === 'accept_all') {
        const suggestions = store.suggestions()
        if (suggestions.length === 0) {
          writeJson(res, 200, { ok: true, accepted: [], addedToDictionary: false })
          return
        }
        const cfg = live() || {}
        const current = Array.isArray(cfg.jargonDictionary) ? cfg.jargonDictionary : []
        const seen = new Set(current.map((e) => `${String(e && e.from || '').toLowerCase()}\u0000${String(e && e.to || '').toLowerCase()}`))
        const pending = []
        for (const item of suggestions) {
          const key = `${item.from.toLowerCase()}\u0000${item.to.toLowerCase()}`
          if (!seen.has(key)) { seen.add(key); pending.push(item) }
        }
        if (pending.length > 0) {
          if (current.length + pending.length > MAX_DICTIONARY_ENTRIES) {
            writeJson(res, 409, { ok: false, error: { code: 'dictionary-full', message: `jargonDictionary limit is ${MAX_DICTIONARY_ENTRIES}` } })
            return
          }
          if (typeof updateConfig !== 'function') {
            writeJson(res, 503, { ok: false, error: { code: 'unavailable', message: 'settings service is not available' } })
            return
          }
          try {
            await updateConfig({ jargonDictionary: [...current, ...pending.map((item) => ({ from: item.from, to: item.to }))] })
          } catch (err) {
            writeJson(res, 500, { ok: false, error: { code: 'config', message: String(err && err.message ? err.message : err) } })
            return
          }
        }
        const accepted = []
        for (const item of suggestions) {
          const removed = store.accept(item.from, item.to)
          if (removed) accepted.push(removed)
        }
        let revision
        if (typeof getRevision === 'function') {
          try { revision = getRevision() } catch { /* best-effort metadata */ void 0 }
        }
        writeJson(res, 200, {
          ok: true,
          accepted,
          addedToDictionary: pending.length > 0,
          ...(typeof revision === 'number' ? { revision } : {}),
        })
        return
      }

      writeJson(res, 400, { ok: false, error: { code: 'action', message: `unknown action: ${action}` } })
    },
  }), 'dsh-voice: learning route')
}
