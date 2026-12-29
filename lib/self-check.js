// Aggregated server self-check for one-click diagnostics (#500).
import { execFile } from 'node:child_process'
import { promises as fsp } from 'node:fs'
import path from 'node:path'
import { resolveDshHome } from './kit/dsh-home.js'
import { catalogStatus } from './model-catalog.js'
import { defaultProviderRegistry } from './providers.js'
import { providerKind, isCloudKind } from './provider-kinds.js'
import { evaluateBudget } from './guard.js'

function execFileSafe(file, args, timeoutMs) {
  return new Promise((resolve) => {
    try {
      execFile(file, args, { timeout: timeoutMs, maxBuffer: 8192, windowsHide: true }, (err, stdout) => {
        if (err) {
          resolve({ ok: false, code: String(err.code || 'exec'), timedOut: err.killed === true || err.signal === 'SIGTERM' })
          return
        }
        resolve({ ok: true, stdout: String(stdout || '') })
      })
    } catch (err) {
      resolve({ ok: false, code: String((err && err.code) || 'exec'), timedOut: false })
    }
  })
}

export function withTimeout(fn, ms, fallback) {
  return new Promise((resolve) => {
    let settled = false
    let timer = null
    const finish = (value) => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      resolve(value)
    }
    timer = setTimeout(() => finish(fallback), ms)
    Promise.resolve().then(fn).then((value) => finish(value), () => finish(fallback))
  })
}

function safeReason(reason) {
  const r = String(reason || '').trim().toLowerCase()
  if (!r) return 'provider is not ready'
  if (r.includes('no ') || r.includes('missing')) return 'missing configuration or API key'
  if (r.includes('unauthor') || r.includes('invalid') || r.includes('forbidden') || r.includes('401') || r.includes('403')) return 'invalid credentials'
  return 'provider is not ready'
}

export function createSelfCheck({
  live,
  daemons = null,
  statsTracker = null,
  resolveKey = async () => '',
  registry = defaultProviderRegistry,
  catalogStatusImpl = catalogStatus,
  execFileImpl = null,
  fsImpl = fsp,
  stateDir = null,
  env = process.env,
  now = () => Date.now(),
  ffmpegTimeoutMs = 1500,
  overallTimeoutMs = 5000,
} = {}) {
  async function runSelfCheck() {
    const started = now()
    const cfg = live() || {}
    const checks = []
    let cancelled = false
    const push = (id, status, title, detail, actionHint) => {
      if (cancelled) return
      checks.push({ id, status, title, detail, ...(actionHint ? { actionHint } : {}) })
    }
    const customKeys = (Array.isArray(cfg.customProviders) ? cfg.customProviders : [])
      .map((c) => String((c && c.key) || '').trim()).filter(Boolean)
    const exec = execFileImpl || ((file, args) => execFileSafe(file, args, ffmpegTimeoutMs))

    const work = (async () => {
      const ffmpegBin = String(cfg.ffmpegBin || 'ffmpeg')
      const ff = await withTimeout(
        () => exec(ffmpegBin, ['-version']),
        ffmpegTimeoutMs + 200,
        { ok: false, timedOut: true },
      )
      const ffOk = Boolean(ff && ff.ok === true)
      push(
        'ffmpeg',
        ffOk ? 'ok' : 'fail',
        'ffmpeg',
        ffOk ? 'ffmpeg is available' : (ff && ff.timedOut ? 'ffmpeg check timed out' : (ff && ff.code === 'ENOENT' ? 'ffmpeg not found' : 'ffmpeg is not executable')),
        ffOk ? undefined : 'Install ffmpeg or set ffmpegBin',
      )
      if (cancelled) return checks

      const whisperAlive = daemons && typeof daemons.whisperAlive === 'function'
        ? await withTimeout(() => daemons.whisperAlive(), 1200, false) : false
      const sensevoiceAlive = daemons && typeof daemons.sensevoiceAlive === 'function'
        ? await withTimeout(() => daemons.sensevoiceAlive(), 1200, false) : false
      const whisperState = daemons && typeof daemons.getWhisperState === 'function'
        ? daemons.getWhisperState() : (whisperAlive ? 'RUNNING' : 'STOPPED')
      const sensevoiceState = daemons && typeof daemons.getSensevoiceState === 'function'
        ? daemons.getSensevoiceState() : (sensevoiceAlive ? 'RUNNING' : 'STOPPED')
      const daemonsOk = Boolean(whisperAlive || sensevoiceAlive || whisperState === 'SLEEPING' || sensevoiceState === 'SLEEPING')
      push(
        'local-daemons',
        daemonsOk ? 'ok' : 'warn',
        'Local daemons',
        'whisper: ' + String(whisperState || 'STOPPED') + ', sensevoice: ' + String(sensevoiceState || 'STOPPED'),
        daemonsOk ? undefined : 'Start whisper/SenseVoice in Model Manager or keep autostart enabled',
      )
      if (cancelled) return checks

      let modelCount = 0
      try {
        const cat = catalogStatusImpl(cfg)
        const asrKinds = new Set(['whisper.cpp', 'sensevoice', 'whisper-turbo'])
        modelCount = (cat.items || []).filter((item) => item && item.installed && asrKinds.has(item.kind)).length
      } catch { /* catalog unreadable is reported below */ void 0 }
      push(
        'local-models',
        modelCount > 0 ? 'ok' : 'warn',
        'Local models',
        'Installed local ASR models: ' + modelCount,
        modelCount > 0 ? undefined : 'Open Model Manager and install a local model',
      )

      const chainEntries = [
        ...(Array.isArray(cfg.dictation && cfg.dictation.chain) ? cfg.dictation.chain : []),
        ...(Array.isArray(cfg.message && cfg.message.chain) ? cfg.message.chain : []),
      ]
      const activeKeys = Array.from(new Set(chainEntries
        .map((entry) => (typeof entry === 'string' ? entry : (entry && entry.provider)))
        .filter((key) => Boolean(key))))
      let health = {}
      if (activeKeys.length && registry && typeof registry.checkHealth === 'function') {
        health = await withTimeout(() => registry.checkHealth({ resolveKey, cfg }, { keys: activeKeys }), 1800, {})
      }
      if (cancelled) return checks
      for (const key of activeKeys) {
        const custom = (Array.isArray(cfg.customProviders) ? cfg.customProviders : [])
          .find((c) => c && String(c.key || '').trim() === key)
        if (custom && !registry.has(key)) {
          const configured = Boolean(String(custom.baseURL || '').trim() && String(custom.model || '').trim())
          const hasKey = custom.keyEnv ? Boolean(await resolveKey(custom.keyEnv)) : true
          const ok = configured && hasKey
          push('provider-' + key, ok ? 'ok' : 'fail', 'Provider: ' + key, ok ? 'custom provider is configured' : (configured ? 'missing configuration or API key' : 'missing custom provider URL or model'), ok ? undefined : 'Complete custom provider settings in Configure')
          continue
        }
        const h = health && health[key]
        const ok = Boolean(h && h.ok)
        push(
          'provider-' + key,
          ok ? 'ok' : 'fail',
          'Provider: ' + key,
          ok ? 'configured and ready' : safeReason(h && (h.reason || (!h.configured ? 'missing configuration' : 'provider is not ready'))),
          ok ? undefined : 'Set the provider API key or config in Configure',
        )
      }
      if (activeKeys.length === 0) {
        push('providers', 'warn', 'Active chains', 'No providers configured in dictation or message chains', 'Add a provider in Configure')
      }

      if (cfg.localOnly === true) {
        const cloudKeys = activeKeys.filter((key) => isCloudKind(providerKind(key, customKeys)))
        push(
          'local-only',
          cloudKeys.length ? 'warn' : 'ok',
          'localOnly consistency',
          cloudKeys.length ? 'localOnly is enabled but active chains include cloud providers: ' + cloudKeys.join(', ') : 'localOnly chains contain local providers only',
          cloudKeys.length ? 'Use local-whisper/sensevoice in both chains or disable localOnly' : undefined,
        )
      }

      let budget = null
      if (statsTracker && typeof statsTracker.getBudgetStatus === 'function') {
        budget = statsTracker.getBudgetStatus(cfg)
      } else {
        budget = evaluateBudget({
          dailyUsed: statsTracker && typeof statsTracker.getTodayCostUsd === 'function' ? statsTracker.getTodayCostUsd() : 0,
          dailyLimit: cfg.dailyBudgetUsd,
          monthlyUsed: statsTracker && typeof statsTracker.getMonthlyCostUsd === 'function' ? statsTracker.getMonthlyCostUsd() : 0,
          monthlyLimit: cfg.monthlyBudgetUsd,
          warnPercent: cfg.budgetWarnPercent,
          mode: cfg.budgetFallbackMode || 'block',
        })
      }
      const budgetExceeded = Boolean(budget && budget.exceeded)
      const budgetWarn = Boolean(budget && budget.warnTriggered)
      push(
        'budget',
        budgetExceeded ? 'warn' : 'ok',
        'Daily budget',
        budgetExceeded
          ? 'Budget exceeded ($' + Number(budget.dailyUsed || 0).toFixed(4) + ' / $' + Number(budget.dailyLimit || 0).toFixed(2) + ')'
          : (budgetWarn ? 'Budget warning threshold reached' : 'Within budget'),
        budgetExceeded ? 'Raise dailyBudgetUsd, use local providers, or change budgetFallbackMode' : undefined,
      )

      if (cancelled) return checks
      const targetDir = stateDir || path.join(resolveDshHome(env), 'state', 'dsh-voice')
      let stateOk = false
      try {
        await fsImpl.mkdir(targetDir, { recursive: true })
        const tmp = path.join(targetDir, '.selfcheck-' + process.pid + '-' + Math.random().toString(36).slice(2, 8))
        await fsImpl.writeFile(tmp, 'ok', { encoding: 'utf8', mode: 0o600 })
        await fsImpl.unlink(tmp)
        stateOk = true
      } catch { /* state storage failure is reported */ void 0 }
      push(
        'state-dir',
        stateOk ? 'ok' : 'fail',
        'State directory',
        stateOk ? 'State storage is writable' : 'State storage is not writable',
        stateOk ? undefined : 'Check permissions of DSH_HOME/state/dsh-voice',
      )
      return checks
    })()

    const completed = await withTimeout(() => work, overallTimeoutMs, null)
    if (!completed) {
      push('timeout', 'fail', 'Self-check', 'Self-check timed out', 'Retry; check slow ffmpeg, daemons or provider checks')
      cancelled = true
    }
    const finalChecks = completed ? completed.slice() : checks.slice()
    return {
      ok: finalChecks.every((c) => c.status === 'ok'),
      tookMs: Math.max(0, now() - started),
      checks: finalChecks,
    }
  }

  return { runSelfCheck }
}
