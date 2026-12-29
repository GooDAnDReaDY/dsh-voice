// Manual local daemon sleep/wake routes (#493).
import { writeJson, writeMethodNotAllowed, isTrustedCaller, readJsonObject } from './http-util.js'

export function registerDaemonRoutes(ctx, { live, daemons } = {}) {
  const stateSnapshot = () => ({
    whisper: typeof daemons.getWhisperState === 'function' ? daemons.getWhisperState() : 'STOPPED',
    sensevoice: typeof daemons.getSensevoiceState === 'function' ? daemons.getSensevoiceState() : 'STOPPED',
    idleTimeoutMin: Number((live() || {}).daemonIdleTimeoutMin) || 0,
  })

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact', path: '/dsh-voice/daemon/sleep',
    handler: async (req, res) => {
      if (req.method !== 'POST') { writeMethodNotAllowed(res, 'POST', { ok: false, error: { code: 'method', message: 'POST only' } }); return }
      if (!isTrustedCaller(req, { loopbackOnly: true })) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
      const parsed = await readJsonObject(req, res, 2048)
      if (!parsed.ok) return
      const target = String((parsed.payload && parsed.payload.daemon) || 'all').toLowerCase()
      const results = {}
      if (target === 'all' || target === 'whisper') results.whisper = typeof daemons.sleepWhisper === 'function' ? await daemons.sleepWhisper() : false
      if (target === 'all' || target === 'sensevoice') results.sensevoice = typeof daemons.sleepSensevoice === 'function' ? await daemons.sleepSensevoice() : false
      if (!Object.keys(results).length) { writeJson(res, 400, { ok: false, error: { code: 'daemon', message: 'daemon must be whisper, sensevoice, or all' } }); return }
      writeJson(res, 200, { ok: true, results, states: stateSnapshot() })
    },
  }), 'dsh-voice: daemon sleep route')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact', path: '/dsh-voice/daemon/wake',
    handler: async (req, res) => {
      if (req.method !== 'POST') { writeMethodNotAllowed(res, 'POST', { ok: false, error: { code: 'method', message: 'POST only' } }); return }
      if (!isTrustedCaller(req, { loopbackOnly: true })) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
      const parsed = await readJsonObject(req, res, 2048)
      if (!parsed.ok) return
      const target = String((parsed.payload && parsed.payload.daemon) || 'all').toLowerCase()
      if (!['all', 'whisper', 'sensevoice'].includes(target)) { writeJson(res, 400, { ok: false, error: { code: 'daemon', message: 'daemon must be whisper, sensevoice, or all' } }); return }
      const results = {}
      if (target === 'all' || target === 'whisper') {
        results.whisper = typeof daemons.wakeWhisper === 'function'
          ? await daemons.wakeWhisper()
          : (typeof daemons.startWhisper === 'function' ? await daemons.startWhisper() : false)
      }
      if (target === 'all' || target === 'sensevoice') {
        results.sensevoice = typeof daemons.wakeSensevoice === 'function'
          ? await daemons.wakeSensevoice()
          : (typeof daemons.startSensevoice === 'function' ? await daemons.startSensevoice() : false)
      }
      writeJson(res, 200, { ok: true, results, states: stateSnapshot() })
    },
  }), 'dsh-voice: daemon wake route')
}
