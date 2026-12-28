// Adaptive provider routing and circuit breaker FSM (#479).
// Pure module: no network, no cordis, deterministic time injection.
import { providerKind } from './provider-kinds.js'

export const CIRCUIT_STATES = Object.freeze({ CLOSED: 'CLOSED', OPEN: 'OPEN', HALF_OPEN: 'HALF_OPEN' })
export const DEFAULT_BACKOFF_MS = [30000, 60000, 300000]

export function classifyProviderFailure(info = {}) {
  const status = Number(info.status)
  const code = String(info.code || '').toUpperCase()
  const text = String(info.reason || info.message || '').toLowerCase()
  if (
    status === 401 || status === 403 ||
    code === 'AUTH' || code === 'PROVIDER_AUTH' ||
    /no\s+\S*(?:key|token)\b|missing\s+\S*(?:key|token)\b|invalid\s+\S*(?:key|token)\b|unauthorized|forbidden|api[ _-]?key/.test(text)
  ) return 'config'
  if (
    status === 429 || (status >= 500 && status < 600) ||
    code === 'RATE' || code === 'TIMEOUT' || code === 'SERVER' || code === 'QUOTA' ||
    /429|\b5\d\d\b|timeout|timed out|rate limit|quota|econn|enotfound|network|socket|temporar|empty transcript/.test(text)
  ) return 'transient'
  if (info.retryable === true) return 'transient'
  return 'other'
}

export function createCircuitBreaker({ failureThreshold = 3, backoffMs = DEFAULT_BACKOFF_MS, now = () => Date.now() } = {}) {
  const thresholds = Array.isArray(backoffMs) && backoffMs.length ? backoffMs : DEFAULT_BACKOFF_MS
  const entries = new Map()
  const current = (key) => entries.get(key) || { state: CIRCUIT_STATES.CLOSED, failures: 0, openCount: 0, openUntil: 0, configLocked: false, probeInFlight: false }
  const save = (key, entry) => { entries.set(key, entry) }

  function allow(key) {
    const entry = entries.get(key)
    if (!entry) return true
    if (entry.state === CIRCUIT_STATES.CLOSED) return true
    if (entry.state === CIRCUIT_STATES.HALF_OPEN) {
      if (entry.probeInFlight) return false
      entry.probeInFlight = true
      save(key, entry)
      return true
    }
    if (entry.configLocked) return false
    if (now() < entry.openUntil) return false
    entry.state = CIRCUIT_STATES.HALF_OPEN
    entry.probeInFlight = true
    save(key, entry)
    return true
  }

  function filter(order) {
    const list = Array.isArray(order) ? order : []
    const allowed = list.filter((key) => allow(key))
    // If every provider is OPEN, try the original order instead of failing fast.
    return allowed.length ? allowed : list.slice()
  }

  function releaseProbes(keys = null) {
    const list = Array.isArray(keys) ? keys : Array.from(entries.keys())
    for (const key of list) {
      const entry = entries.get(key)
      if (entry && entry.state === CIRCUIT_STATES.HALF_OPEN && entry.probeInFlight) {
        entry.probeInFlight = false
        save(key, entry)
      }
    }
  }

  function record(key, ok, info = {}) {
    if (!key) return
    const entry = current(key)
    if (ok) {
      save(key, { state: CIRCUIT_STATES.CLOSED, failures: 0, openCount: 0, openUntil: 0, configLocked: false, probeInFlight: false })
      return
    }
    const kind = classifyProviderFailure(info)
    if (kind === 'config') {
      save(key, { ...entry, state: CIRCUIT_STATES.OPEN, failures: entry.failures + 1, openUntil: Number.MAX_SAFE_INTEGER, configLocked: true, probeInFlight: false })
      return
    }
    if (kind === 'other' && info.retryable === false) {
      if (entry.probeInFlight) save(key, { ...entry, probeInFlight: false })
      return
    }
    const failures = entry.failures + 1
    if (entry.state === CIRCUIT_STATES.HALF_OPEN || failures >= failureThreshold) {
      const openCount = Math.max(1, entry.openCount + 1)
      const wait = thresholds[Math.min(openCount - 1, thresholds.length - 1)]
      save(key, {
        state: CIRCUIT_STATES.OPEN, failures, openCount,
        openUntil: now() + wait, configLocked: false, probeInFlight: false,
      })
    } else {
      save(key, { ...entry, state: CIRCUIT_STATES.CLOSED, failures, probeInFlight: false })
    }
  }

  function reset(keys = null) {
    if (keys == null) { entries.clear(); return [] }
    const list = Array.isArray(keys) ? keys : [keys]
    const removed = []
    for (const key of list) {
      if (entries.delete(key)) removed.push(key)
    }
    return removed
  }

  function snapshot(at = now()) {
    const out = {}
    for (const [key, entry] of entries.entries()) {
      out[key] = {
        state: entry.state,
        failures: entry.failures,
        cooldownUntil: entry.state === CIRCUIT_STATES.OPEN && !entry.configLocked ? entry.openUntil : 0,
        configLocked: Boolean(entry.configLocked),
      }
    }
    return out
  }

  return { allow, filter, record, reset, snapshot, releaseProbes, current }
}

export function orderByLatency(chain, stats = {}, customKeys = []) {
  const providerOf = (entry) => (typeof entry === 'string' ? entry : (entry && entry.provider))
  const groups = []
  const byKind = new Map()
  for (const entry of (Array.isArray(chain) ? chain : [])) {
    const key = providerOf(entry)
    if (!key) continue
    const kind = providerKind(key, customKeys)
    if (!byKind.has(kind)) { byKind.set(kind, groups.length); groups.push([]) }
    groups[byKind.get(kind)].push(entry)
  }
  return groups.flatMap((group) => group
    .map((entry, index) => ({
      entry,
      index,
      avg: Number(stats && stats[providerOf(entry)] && stats[providerOf(entry)].avgTookMs) || Number.POSITIVE_INFINITY,
    }))
    .sort((a, b) => (a.avg - b.avg) || (a.index - b.index))
    .map((item) => item.entry))
}

export function enforceLocalOnly(order, customKeys = []) {
  return (Array.isArray(order) ? order : []).filter((entry) => {
    const key = typeof entry === 'string' ? entry : (entry && entry.provider)
    if (!key) return false
    const kind = providerKind(key, customKeys)
    return kind === 'local' || kind === 'browser'
  })
}
