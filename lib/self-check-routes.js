// Trusted POST /dsh-voice/self-check route (#500).
import { writeJson, writeMethodNotAllowed, isTrustedCaller } from './http-util.js'
import { createSelfCheck } from './self-check.js'

export function registerSelfCheckRoutes(ctx, { live, daemons, statsTracker, resolveKey, selfCheck = null } = {}) {
  const checker = selfCheck || createSelfCheck({ live, daemons, statsTracker, resolveKey })
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact', path: '/dsh-voice/self-check',
    handler: async (req, res) => {
      if (req.method !== 'POST') { writeMethodNotAllowed(res, 'POST', { ok: false, error: { code: 'method', message: 'POST only' } }); return }
      if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
      try {
        const result = await checker.runSelfCheck()
        writeJson(res, 200, { ok: true, report: result, checks: result.checks })
      } catch (err) {
        writeJson(res, 500, { ok: false, error: { code: 'self-check', message: 'self-check failed' } })
      }
    },
  }), 'dsh-voice: self-check route')
}
