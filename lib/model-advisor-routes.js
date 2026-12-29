// GET /dsh-voice/models with hardware summary and per-model recommendations (#489).
import { writeJson, writeMethodNotAllowed, isTrustedCaller } from './http-util.js'
import { catalogStatus } from './model-catalog.js'
import { defaultHardwareAdvisor, hardwareSummary } from './hardware-advisor.js'

export function registerModelAdvisorRoutes(ctx, { live, advisor = defaultHardwareAdvisor } = {}) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact', path: '/dsh-voice/models',
    handler: async (req, res) => {
      if (req.method !== 'GET') { writeMethodNotAllowed(res, 'GET', { ok: false, error: { code: 'method', message: 'GET only' } }); return }
      if (!isTrustedCaller(req, { loopbackOnly: true })) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
      const hw = await advisor.collectHardwareInfo()
      const status = catalogStatus(live() || {})
      const items = status.items.map((item) => ({ ...item, recommendation: advisor.recommendModel(hw, item) }))
      writeJson(res, 200, { ok: true, hardwareSummary: hardwareSummary(hw), diskUsage: status.diskUsage, modelsRoot: status.modelsRoot, items })
    },
  }), 'dsh-voice: models advisor route')
}
