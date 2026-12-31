// Trusted productivity statistics reset route (#508).
import { writeJson, writeMethodNotAllowed, isTrustedCaller } from './http-util.js'

export function registerProductivityRoutes(ctx, { live, statsTracker } = {}) {
  return ctx.effect(() => ctx.webServer.register({
    kind: 'exact', path: '/dsh-voice/productivity/reset',
    handler: async (req, res) => {
      if (req.method !== 'POST') {
        writeMethodNotAllowed(res, 'POST', { ok: false, error: { code: 'method', message: 'POST only' } })
        return
      }
      if (!isTrustedCaller(req)) {
        writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } })
        return
      }
      if (!statsTracker || typeof statsTracker.resetProductivity !== 'function') {
        writeJson(res, 503, { ok: false, error: { code: 'unavailable', message: 'productivity stats unavailable' } })
        return
      }
      statsTracker.resetProductivity()
      const cfg = live() || {}
      const productivity = typeof statsTracker.getProductivity === 'function' ? statsTracker.getProductivity(cfg) : null
      writeJson(res, 200, { ok: true, productivity })
    },
  }), 'dsh-voice: productivity reset route')
}
