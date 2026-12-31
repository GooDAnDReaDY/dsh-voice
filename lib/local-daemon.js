// lib/local-daemon.js — Local background process daemon management for whisper and sensevoice
import { isAutoLang } from './provider-http.js'
import { shellQuote, shellCommandPrefix } from './shell-quote.js'
import { ProcessSupervisor, DAEMON_STATES } from './supervisor.js'
export { ProcessSupervisor, DAEMON_STATES }
import { buildSensevoiceArgs } from './sensevoice-installer.js'

function portFromUrl(value, fallback) {
  try {
    const parsed = new URL(String(value || ''))
    if (parsed.port) return parsed.port
  } catch { /* not a URL */ void 0 }
  return String(fallback)
}

// DSH runs command strings through PowerShell on win32 (#26): a statement starting
// with a quoted path is parsed in expression mode, so invoke executables with &.
export function buildWhisperServerCommand(cfg, whisperPort = portFromUrl(cfg?.whisperUrl, 8001), safeLang = 'auto', platform = process.platform) {
  const prefix = shellCommandPrefix(platform)
  return `${prefix}${shellQuote(cfg.whisperBin, platform)} -m ${shellQuote(cfg.whisperModel, platform)}`
    + ` --host 127.0.0.1 --port ${whisperPort} -t 8 -p 1 -l ${shellQuote(safeLang, platform)}`
}

export function buildSensevoiceServerCommand(cfg, port = portFromUrl(cfg?.sensevoiceUrl, 6006), platform = process.platform) {
  const prefix = shellCommandPrefix(platform)
  return `${prefix}${shellQuote(cfg.sensevoiceBin || 'sherpa-onnx-offline-http-server', platform)}${buildSensevoiceArgs(cfg, port, platform)}`
}

function extractChildDetail(child, ctx) {
  let detail = ''
  if (!child) return detail
  if (typeof child.readOutput === 'function') {
    try {
      const out = child.readOutput()
      if (out && out.stderr) detail = String(out.stderr).trim()
      else if (out && out.stdout) detail = String(out.stdout).trim()
    } catch (err) {
      if (ctx?.logger?.debug) ctx.logger.debug('[dsh-voice:local-daemon] error reading child.readOutput:', err?.message || err)
    }
  } else if (typeof child.read === 'function') {
    try {
      const out = child.read()
      if (out && out.stderr) detail = String(out.stderr).trim()
    } catch (err) {
      if (ctx?.logger?.debug) ctx.logger.debug('[dsh-voice:local-daemon] error reading child.read:', err?.message || err)
    }
  }
  return detail
}

/**
 * Stop a daemon child: SIGTERM now, SIGKILL if it is still alive after the grace period (#409).
 * @param {any} child
 * @param {number} escalateMs
 */
export function killChild(child, escalateMs = 2000) {
  if (!child || typeof child.kill !== 'function') return
  try { child.kill() } catch { /* ignore */ void 0 }
  const timer = setTimeout(() => {
    const status = child.status
    const exited = (child.exitCode !== null && child.exitCode !== undefined) ||
      status === 'exited' || status === 'completed' || status === 'failed' || status === 'killed'
    if (exited) return
    try { child.kill('SIGKILL') } catch { /* ignore */ void 0 }
  }, escalateMs)
  if (timer && typeof timer.unref === 'function') timer.unref()
}

export async function spawnAndAwaitDaemon({
  name,
  command,
  aliveFn,
  supervisor,
  previousChild = null,
  ctx = null,
  getDisposed = () => false,
  onError = () => {},
}) {
  if (previousChild) killChild(previousChild)

  supervisor.transition(DAEMON_STATES.STARTING, `spawning ${name}`)

  const specOpts = { command, onExpiry: 'none', timeoutMs: 60000, stdoutMaxBytes: 4 * 1024 * 1024 }
  const spec = typeof ctx?.shell?.resolve === 'function' ? ctx.shell.resolve(specOpts) : specOpts

  let child = null
  if (typeof ctx.shell?.execute === 'function') {
    child = await ctx.shell.execute(spec)
  } else if (typeof ctx.shell?.start === 'function') {
    child = await ctx.shell.start(spec)
  }

  if (getDisposed()) {
    killChild(child)
    return { ok: false, child: null, error: null }
  }

  const recordError = (msg) => {
    if (typeof onError === 'function') onError(msg)
  }

  if (child && typeof child.on === 'function') {
    child.on('error', (err) => {
      recordError(err?.message || String(err))
    })
    child.on('exit', (code) => {
      if (code !== 0 && code !== null) {
        recordError(`${name} process exited with code ${code}`)
      }
    })
  }

  if (child && child.done && typeof child.done.then === 'function') {
    child.done.then(async (res) => {
      let code = res && res.code
      let detail = extractChildDetail(child, ctx)
      if (typeof child.result === 'function') {
        try {
          const r = await child.result()
          if (r) {
            if (r.exitCode !== undefined && r.exitCode !== null) code = r.exitCode
            if (r.stderr && !detail) detail = String(r.stderr).trim()
          }
        } catch (err) {
          // result() threw: keep the message as failure detail.
          const msg = err && err.message ? err.message : String(err)
          if (msg && !detail) detail = msg.trim()
        }
      } else if (child.result && typeof child.result === 'object') {
        code = child.result.exitCode ?? code
        if (child.result.stderr && !detail) detail = String(child.result.stderr).trim()
      }
      if (child.status === 'killed') {
        recordError(detail ? `${name} process was killed: ${detail}` : `${name} process was killed`)
      } else if (child.status === 'completed') {
        code = code ?? child.exitCode ?? 0
        if (code !== 0 && code !== null && code !== undefined) {
          recordError(`${name} process exited with code ${code}${detail ? `: ${detail}` : ''}`)
        }
      } else if (code !== 0 && code !== null && code !== undefined) {
        recordError(`${name} process exited with code ${code}${detail ? `: ${detail}` : ''}`)
      }
    }).catch((err) => {
      recordError(err?.message || String(err))
    })
  }

  // Wait for it to become healthy (up to 30s).
  for (let i = 0; i < 60; i++) {
    if (getDisposed()) {
      killChild(child)
      return { ok: false, child, error: null }
    }
    await new Promise((r) => setTimeout(r, 500))
    if (getDisposed()) {
      killChild(child)
      return { ok: false, child, error: null }
    }
    if (await aliveFn()) {
      supervisor.attachHandle(child)
      supervisor.transition(DAEMON_STATES.RUNNING, 'healthcheck passed')
      return { ok: true, child, error: null }
    }
    if (child) {
      let detail = extractChildDetail(child, ctx)
      let code = child.exitCode
      const isTerminal = (child.status && child.status !== 'running') || (code !== null && code !== undefined)
      if (isTerminal) {
        if (typeof child.result === 'function') {
          try {
            const r = await child.result()
            if (r) {
              if (r.exitCode !== undefined && r.exitCode !== null) code = r.exitCode
              if (r.stderr && !detail) detail = String(r.stderr).trim()
            }
          } catch (err) {
            // result() threw: keep the message as failure detail.
            const msg = err && err.message ? err.message : String(err)
            if (msg && !detail) detail = msg.trim()
          }
        } else if (child.result && typeof child.result === 'object') {
          code = child.result.exitCode ?? code
          if (child.result.stderr && !detail) detail = String(child.result.stderr).trim()
        }
        let errMsg = ''
        if (child.status === 'killed') {
          errMsg = detail ? `${name} process was killed: ${detail}` : `${name} process was killed`
        } else if (child.status === 'completed') {
          code = code ?? 0
          errMsg = `${name} process exited prematurely with code ${code}${detail ? `: ${detail}` : ''}`
        } else if (child.status === 'exited' || child.status === 'failed') {
          errMsg = `${name} process exited prematurely with status ${child.status}${detail ? `: ${detail}` : ''}`
        } else if (child.exitCode !== null && child.exitCode !== undefined) {
          errMsg = `${name} process exited prematurely with code ${child.exitCode}${detail ? `: ${detail}` : ''}`
        }
        recordError(errMsg)
        supervisor.transition(DAEMON_STATES.CRASHED, errMsg || `${name} process exited prematurely`)
        return { ok: false, child, error: errMsg }
      }
    }
  }

  const timeoutErr = `${name} process started but failed health check`
  recordError(timeoutErr)
  supervisor.transition(DAEMON_STATES.DEGRADED, timeoutErr)
  return { ok: false, child, error: timeoutErr }
}

export function createLocalDaemons({ live, ctx, now = () => Date.now(), idleCheckIntervalMs = 15000 } = {}) {
  let child = null
  let whisperError = null
  let startingWhisper = false
  let disposed = false
  const whisperSupervisor = new ProcessSupervisor({ name: 'whisper', healthcheck: () => whisperAlive(), heartbeatMs: 30000 })
  const sensevoiceSupervisor = new ProcessSupervisor({ name: 'sensevoice', healthcheck: () => sensevoiceAlive(), heartbeatMs: 30000 })
  const activeRequests = { whisper: 0, sensevoice: 0 }
  const lastActivityAt = { whisper: now(), sensevoice: now() }
  const daemonLocks = { whisper: Promise.resolve(), sensevoice: Promise.resolve() }
  let idleTimer = null
  const daemonName = (key) => (key === 'local-whisper' || key === 'whisper') ? 'whisper' : (key === 'sensevoice' ? 'sensevoice' : '')
  function withDaemonLock(name, fn) {
    const next = daemonLocks[name].then(fn, fn)
    daemonLocks[name] = next.catch(() => null)
    return next
  }
  function touchLocal(key) { const n = daemonName(key); if (n) lastActivityAt[n] = now() }
  function acquireLocal(key) { const n = daemonName(key); if (!n) return; activeRequests[n] += 1; lastActivityAt[n] = now() }
  function releaseLocal(key) { const n = daemonName(key); if (!n) return; activeRequests[n] = Math.max(0, activeRequests[n] - 1); lastActivityAt[n] = now() }
  function requestedIdleMin() {
    const v = Number((live() || {}).daemonIdleTimeoutMin || 0)
    return Number.isFinite(v) && v >= 5 ? Math.min(240, Math.round(v)) : 0
  }
  async function stopChildProcess(childToStop) {
    if (!childToStop) return
    killChild(childToStop)
    if (typeof childToStop.result === 'function') {
      await Promise.race([Promise.resolve(childToStop.result()).catch(() => null), new Promise((r) => setTimeout(r, 3000))])
    }
  }
  async function sleepOne(name, reason = 'manual-sleep') {
    return withDaemonLock(name, async () => {
      const supervisor = name === 'whisper' ? whisperSupervisor : sensevoiceSupervisor
      if (activeRequests[name] > 0) return false
      if (supervisor.state !== DAEMON_STATES.RUNNING && supervisor.state !== DAEMON_STATES.DEGRADED) return false
      if (activeRequests[name] > 0) return false
      const childToStop = name === 'whisper' ? child : sensevoiceChild
      if (!childToStop) return false
      supervisor.transition(DAEMON_STATES.SLEEPING, reason)
      if (name === 'whisper') { child = null; whisperError = null } else { sensevoiceChild = null; sensevoiceError = null }
      lastActivityAt[name] = now()
      await stopChildProcess(childToStop)
      return true
    })
  }
  async function checkIdleSleep() {
    const mins = requestedIdleMin()
    if (!mins) return []
    const ttlMs = mins * 60000
    const t = now()
    const slept = []
    for (const name of ['whisper', 'sensevoice']) {
      const supervisor = name === 'whisper' ? whisperSupervisor : sensevoiceSupervisor
      if (activeRequests[name] > 0) continue
      if (supervisor.state !== DAEMON_STATES.RUNNING && supervisor.state !== DAEMON_STATES.DEGRADED) continue
      if (t - lastActivityAt[name] < ttlMs) continue
      if (await sleepOne(name, 'idle-sleep')) slept.push(name)
    }
    return slept
  }
  if (ctx && typeof ctx.on === 'function') {
    try { ctx.on('dispose', () => dispose()) } catch { /* ignore */ void 0 }
  }

  async function whisperAlive() {
    const rawUrl = String(live().whisperUrl || '').trim()
    const base = rawUrl.includes('/inference') ? rawUrl.split('/inference')[0] : rawUrl.replace(/\/+$/, '')
    if (!base) return false
    try {
      const res = await fetch(base + '/', { signal: AbortSignal.timeout(2000) })
      return res.ok
    } catch {
      /* server unreachable: not alive */
      return false
    }
  }

  function startWhisper() { return withDaemonLock('whisper', () => startWhisperUnlocked()) }
  async function startWhisperUnlocked() {
    if (startingWhisper || disposed) return false
    startingWhisper = true
    try {
      const cfg = live()
      const wasSleeping = whisperSupervisor.state === DAEMON_STATES.SLEEPING
      if (!cfg.autoStart && !wasSleeping) return false
      if (!cfg.whisperModel) return false
      if (await whisperAlive()) {
        whisperError = null
        whisperSupervisor.transition(DAEMON_STATES.RUNNING, 'already alive')
        lastActivityAt.whisper = now()
        return true
      }
      const rawLang = cfg?.dictation?.language
      const safeLang = isAutoLang(rawLang) ? 'auto' : String(rawLang || '').replace(/[^a-zA-Z0-9_-]/g, '') || 'auto'
      const whisperPort = Math.max(1, Math.min(65535, Math.floor(Number(portFromUrl(cfg.whisperUrl, 8001))) || 8001))
      // Platform-aware quoting: POSIX sh and Windows PowerShell have different quote rules (#405, #26).
      const command = buildWhisperServerCommand(cfg, whisperPort, safeLang)

      const res = await spawnAndAwaitDaemon({
        name: 'whisper server',
        command,
        aliveFn: whisperAlive,
        supervisor: whisperSupervisor,
        previousChild: child,
        ctx,
        getDisposed: () => disposed,
        onError: (err) => { whisperError = err },
      })
      child = res.child
      if (disposed) {
        killChild(child)
        child = null
        return false
      }
      if (res.ok) {
        whisperError = null
        lastActivityAt.whisper = now()
        return true
      }
      return false
    } catch (err) {
      whisperError = String(err && err.message ? err.message : err)
      whisperSupervisor.transition(DAEMON_STATES.CRASHED, whisperError)
      return false
    } finally {
      startingWhisper = false
    }
  }

  let sensevoiceChild = null
  let sensevoiceError = null
  let startingSensevoice = false

  async function sensevoiceAlive() {
    const cfg = live()
    const base = String(cfg.sensevoiceUrl || '').replace(/\/api\/.*$/, '').replace(/\/v1\/.*$/, '').replace(/\/+$/, '')
    if (!base) return false
    try {
      const res = await fetch(base + '/', { signal: AbortSignal.timeout(2000) })
      return res.ok || res.status === 404
    } catch {
      /* server unreachable: not alive */
      return false
    }
  }

  function startSensevoice() { return withDaemonLock('sensevoice', () => startSensevoiceUnlocked()) }
  async function startSensevoiceUnlocked() {
    if (startingSensevoice || disposed) return false
    startingSensevoice = true
    try {
      const cfg = live()
      const wasSleeping = sensevoiceSupervisor.state === DAEMON_STATES.SLEEPING
      if (!cfg.sensevoiceAutostart && !wasSleeping) return false
      if (!cfg.sensevoiceModel) return false
      if (await sensevoiceAlive()) {
        sensevoiceError = null
        sensevoiceSupervisor.transition(DAEMON_STATES.RUNNING, 'already alive')
        lastActivityAt.sensevoice = now()
        return true
      }
      // buildSensevoiceArgs returns only flags; the executable must come first (#404).
      const command = buildSensevoiceServerCommand(cfg, portFromUrl(cfg.sensevoiceUrl, 6006))
      const res = await spawnAndAwaitDaemon({
        name: 'sensevoice',
        command,
        aliveFn: sensevoiceAlive,
        supervisor: sensevoiceSupervisor,
        previousChild: sensevoiceChild,
        ctx,
        getDisposed: () => disposed,
        onError: (err) => { sensevoiceError = err },
      })
      sensevoiceChild = res.child
      if (disposed) {
        killChild(sensevoiceChild)
        sensevoiceChild = null
        return false
      }
      if (res.ok) {
        sensevoiceError = null
        lastActivityAt.sensevoice = now()
        return true
      }
      return false
    } catch (err) {
      sensevoiceError = String(err && err.message ? err.message : err)
      sensevoiceSupervisor.transition(DAEMON_STATES.CRASHED, sensevoiceError)
      return false
    } finally {
      startingSensevoice = false
    }
  }

  async function ensureWhisper() {
    touchLocal('whisper')
    if (await whisperAlive()) {
      if (whisperSupervisor.state === DAEMON_STATES.SLEEPING) whisperSupervisor.transition(DAEMON_STATES.RUNNING, 'already alive')
      return true
    }
    return startWhisper()
  }

  async function ensureSensevoice() {
    touchLocal('sensevoice')
    if (await sensevoiceAlive()) {
      if (sensevoiceSupervisor.state === DAEMON_STATES.SLEEPING) sensevoiceSupervisor.transition(DAEMON_STATES.RUNNING, 'already alive')
      return true
    }
    return startSensevoice()
  }

  async function sleepWhisper() { return sleepOne('whisper', 'manual-sleep') }
  async function sleepSensevoice() { return sleepOne('sensevoice', 'manual-sleep') }

  function triggerAutostart() {
    startWhisper().catch((err) => {
      ctx.logger?.debug?.('whisper autostart failed: %s', err?.message || err)
    })
    startSensevoice().catch((err) => {
      ctx.logger?.debug?.('sensevoice autostart failed: %s', err?.message || err)
    })
  }

  function dispose() {
    disposed = true
    if (idleTimer) {
      clearInterval(idleTimer)
      idleTimer = null
    }
    whisperSupervisor.dispose()
    sensevoiceSupervisor.dispose()
    if (child) {
      killChild(child)
      child = null
    }
    if (sensevoiceChild) {
      killChild(sensevoiceChild)
      sensevoiceChild = null
    }
  }

  idleTimer = setInterval(() => {
    if (!disposed) checkIdleSleep().catch(() => null)
  }, idleCheckIntervalMs)
  if (idleTimer && typeof idleTimer.unref === 'function') idleTimer.unref()

  return {
    whisperAlive,
    startWhisper,
    ensureWhisper,
    wakeWhisper: ensureWhisper,
    sleepWhisper,
    acquireLocal,
    releaseLocal,
    touchLocal,
    checkIdleSleep,
    getWhisperLastActivityAt: () => lastActivityAt.whisper,
    getWhisperActiveRequests: () => activeRequests.whisper,
    getWhisperError: () => whisperError,
    getWhisperState: () => whisperSupervisor.state,
    whisperSupervisor,
    sensevoiceAlive,
    startSensevoice,
    ensureSensevoice,
    wakeSensevoice: ensureSensevoice,
    sleepSensevoice,
    getSensevoiceLastActivityAt: () => lastActivityAt.sensevoice,
    getSensevoiceActiveRequests: () => activeRequests.sensevoice,
    getSensevoiceError: () => sensevoiceError,
    getSensevoiceState: () => sensevoiceSupervisor.state,
    sensevoiceSupervisor,
    triggerAutostart,
    dispose,
  }
}
