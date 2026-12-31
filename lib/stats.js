// dsh-voice — pure helpers for provider metrics and context vocabulary.
// No cordis and no network — unit-tested.
import fs from 'node:fs'
import path from 'node:path'
import { redactionSummary } from './redact.js'
import { resolveDshHome } from './kit/dsh-home.js'
import { evaluateBudget } from './guard.js'

let cachedVersion = null
const emptyProductivityCounts = () => ({
  totalWords: 0,
  totalSessions: 0,
  totalAudioSec: 0,
  fillersRemovedCount: 0,
})
function sanitizeProductivityCounts(raw) {
  const src = raw && typeof raw === 'object' ? raw : {}
  return {
    totalWords: Math.max(0, Math.floor(Number(src.totalWords) || 0)),
    totalSessions: Math.max(0, Math.floor(Number(src.totalSessions) || 0)),
    totalAudioSec: Math.max(0, Math.round((Number(src.totalAudioSec) || 0) * 1000) / 1000),
    fillersRemovedCount: Math.max(0, Math.floor(Number(src.fillersRemovedCount) || 0)),
  }
}
export function computeProductivityMetrics(counts = {}, typingWpmBaseline = 40) {
  const safe = sanitizeProductivityCounts(counts)
  const baseRaw = Number(typingWpmBaseline)
  const baseline = Number.isFinite(baseRaw) && baseRaw > 0 ? Math.min(10000, baseRaw) : 40
  const avgWpm = safe.totalAudioSec > 0 ? Math.round((safe.totalWords * 60 / safe.totalAudioSec) * 10) / 10 : 0
  const saved = Math.max(0, safe.totalWords / baseline - safe.totalAudioSec / 60)
  return {
    ...safe,
    avgWpm,
    estimatedTimeSavedMin: Math.round(saved * 10) / 10,
  }
}
function mergeProductivityCounts(target, source) {
  const add = sanitizeProductivityCounts(source)
  target.totalWords += add.totalWords
  target.totalSessions += add.totalSessions
  target.totalAudioSec = Math.round((target.totalAudioSec + add.totalAudioSec) * 1000) / 1000
  target.fillersRemovedCount += add.fillersRemovedCount
  return target
}
function readPackageVersion() {
  if (cachedVersion) return cachedVersion
  try {
    const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
    cachedVersion = String(pkg.version || '0.9.59')
  } catch {
    // package.json is unreadable in this runtime: fall back to the packaged default version.
    cachedVersion = '0.9.59'
  }
  return cachedVersion
}

export function createStatsTracker(options = {}) {
  const stats = new Map()
  const diagnostics = []
  const redactions = []
  const costTotals = new Map()
  const dailyCost = new Map()
  let costTotalUsd = 0
  const MAX_DIAGNOSTICS = options.maxDiagnostics || 50
  const MAX_REDACTIONS = options.maxRedactions || 200
  const defaultVersion = options.version || readPackageVersion()
  const stateDir = path.join(resolveDshHome(process.env), 'state', 'dsh-voice')
  const defaultPersistenceFile = path.join(stateDir, 'diagnostics.jsonl')
  const persistenceFile = options.persistenceFile !== undefined
    ? options.persistenceFile
    : (options.persist === true ? defaultPersistenceFile : null)
  const redactionFile = options.redactionFile !== undefined
    ? options.redactionFile
    : (options.persist === true ? path.join(stateDir, 'redactions.jsonl') : null)
  const budgetFile = options.budgetFile !== undefined
    ? options.budgetFile
    : (options.persist === true ? path.join(stateDir, 'budget.json') : null)
  const productivityFile = options.productivityFile !== undefined
    ? options.productivityFile
    : (options.persist === true ? path.join(stateDir, 'productivity.json') : null)
  const monthlyCost = new Map()
  const productivityDays = new Map()
  let productivityTotals = emptyProductivityCounts()
  let productivityEnabled = options.productivityEnabled !== false
  const nowFn = typeof options.now === 'function' ? options.now : () => Date.now()

  if (persistenceFile) {
    try {
      if (fs.existsSync(persistenceFile)) {
        const raw = fs.readFileSync(persistenceFile, 'utf8')
        const lines = raw.split('\n').filter(Boolean)
        for (const line of lines.slice(-MAX_DIAGNOSTICS)) {
          try {
            const entry = JSON.parse(line)
            if (entry && entry.id) {
              diagnostics.push(entry)
              if (entry.success && Number(entry.costUsd) > 0) {
                const day = new Date(entry.timestamp || Date.now()).toISOString().slice(0, 10)
                dailyCost.set(day, (dailyCost.get(day) || 0) + Number(entry.costUsd))
              }
            }
          } catch { /* ignore malformed lines */ void 0 }
        }
      }
    } catch { /* ignore filesystem read error */ void 0 }
  }

  if (redactionFile) {
    try {
      if (fs.existsSync(redactionFile)) {
        const raw = fs.readFileSync(redactionFile, 'utf8')
        for (const line of raw.split('\n').filter(Boolean).slice(-MAX_REDACTIONS)) {
          try {
            const entry = JSON.parse(line)
            if (entry && entry.id) redactions.push(entry)
          } catch { /* ignore malformed lines */ void 0 }
        }
      }
    } catch { /* ignore filesystem read error */ void 0 }
  }

  if (budgetFile) {
    try {
      if (fs.existsSync(budgetFile)) {
        const parsed = JSON.parse(fs.readFileSync(budgetFile, 'utf8'))
        if (parsed && parsed.days && typeof parsed.days === 'object') {
          dailyCost.clear()
          for (const [day, usd] of Object.entries(parsed.days)) {
            if (Number.isFinite(Number(usd)) && Number(usd) > 0) dailyCost.set(day, Number(usd))
          }
        }
        if (parsed && parsed.months && typeof parsed.months === 'object') {
          for (const [month, usd] of Object.entries(parsed.months)) {
            if (Number.isFinite(Number(usd)) && Number(usd) > 0) monthlyCost.set(month, Number(usd))
          }
        }
      }
    } catch { /* ignore malformed budget file */ void 0 }
  }

  function persistBudget() {
    if (!budgetFile) return
    try {
      const dir = path.dirname(budgetFile)
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
      const payload = {
        days: Object.fromEntries(dailyCost.entries()),
        months: Object.fromEntries(monthlyCost.entries()),
      }
      const tmp = `${budgetFile}.${process.pid}.tmp`
      fs.writeFileSync(tmp, JSON.stringify(payload), { encoding: 'utf8', mode: 0o600 })
      try { fs.chmodSync(tmp, 0o600) } catch { /* best effort */ void 0 }
      fs.renameSync(tmp, budgetFile)
    } catch { /* ignore filesystem write error */ void 0 }
  }

  const KNOWN_MODES = new Set(['dictation', 'message', 'command'])
  const KNOWN_SUBMODES = new Set(['clean', 'verbatim', 'task', 'note', 'bug', 'command'])

  function recordDiagnostic(entry = {}) {
    const costUsd = Number(entry.costUsd) || 0
    const mode = KNOWN_MODES.has(entry.mode) ? entry.mode : 'dictation'
    const subMode = KNOWN_SUBMODES.has(entry.subMode) ? entry.subMode : 'clean'
    const chainList = Array.isArray(entry.chainAttempts) ? entry.chainAttempts : []
    const timestamp = Number.isFinite(Number(entry.timestamp)) && Number(entry.timestamp) > 0 ? Number(entry.timestamp) : nowFn()
    const fillersRemoved = Math.max(0, Math.floor(Number(entry.fillersRemoved) || 0))
    const item = {
      id: Math.random().toString(36).slice(2, 10),
      timestamp,
      mode,
      subMode,
      mimeType: String(entry.mimeType || 'audio/webm').slice(0, 100),
      audioBytes: Number(entry.audioBytes) || 0,
      audioMs: Number(entry.audioMs) || 0,
      provider: entry.provider || 'unknown',
      providerKind: entry.providerKind || 'unknown',
      model: entry.model ? String(entry.model).slice(0, 80) : '',
      success: !!entry.success,
      stream: entry.stream === true,
      totalTookMs: Number(entry.totalTookMs) || 0,
      costUsd,
      costPriced: entry.costPriced !== false,
      breakdown: {
        vadMs: Number(entry.vadMs) || 0,
        sttMs: Number(entry.sttMs) || 0,
        polishMs: Number(entry.polishMs) || 0,
      },
      chainAttempts: chainList.slice(0, 10).map((a) => ({
        provider: a.provider || 'unknown',
        ok: !!a.ok,
        tookMs: Number(a.tookMs) || 0,
        reason: a.reason ? String(a.reason).slice(0, 150) : undefined,
      })),
      chainAttemptsTotal: chainList.length > 10 ? chainList.length : undefined,
      error: entry.error ? String(entry.error).slice(0, 200) : undefined,
      chunksCount: Math.max(1, Math.floor(Number(entry.chunksCount) || 1)),
      wordCount: typeof entry.wordCount === 'number' ? entry.wordCount : undefined,
      fillersRemoved: fillersRemoved || undefined,
      clipping: entry.clipping !== undefined ? !!entry.clipping : undefined,
      lowVolume: entry.lowVolume !== undefined ? !!entry.lowVolume : undefined,
      redaction: entry.redaction ? redactionSummary(entry.redaction) : undefined,
    }
    diagnostics.push(item)
    if (diagnostics.length > MAX_DIAGNOSTICS) {
      diagnostics.shift()
    }
    if (item.success && productivityEnabled && entry.productivityEnabled !== false
        && entry.source !== 'tts' && entry.source !== 'benchmark'
        && (typeof entry.wordCount === 'number' || Number(entry.audioMs) > 0)) {
      const words = Math.max(0, Math.floor(Number(entry.wordCount) || 0))
      const audioSec = Math.max(0, Number(entry.audioMs) || 0) / 1000
      const day = new Date(item.timestamp).toISOString().slice(0, 10)
      const bucket = productivityDays.get(day) || emptyProductivityCounts()
      const delta = { totalWords: words, totalSessions: 1, totalAudioSec: audioSec, fillersRemovedCount: fillersRemoved }
      mergeProductivityCounts(bucket, delta)
      productivityDays.set(day, bucket)
      mergeProductivityCounts(productivityTotals, delta)
      persistProductivity()
    }
    if (costUsd > 0) {
      // Failed attempts that reached a paid API are charged too (#411).
      costTotalUsd += costUsd
      const key = item.provider || 'unknown'
      const cur = costTotals.get(key) || { usd: 0, requests: 0 }
      cur.usd += costUsd
      cur.requests += 1
      costTotals.set(key, cur)
      const day = new Date(item.timestamp).toISOString().slice(0, 10)
      dailyCost.set(day, (dailyCost.get(day) || 0) + costUsd)
      const month = day.slice(0, 7)
      monthlyCost.set(month, (monthlyCost.get(month) || 0) + costUsd)
      persistBudget()
    }

    if (persistenceFile) {
      try {
        const dir = path.dirname(persistenceFile)
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true })
        }
        try {
          const stat = fs.statSync(persistenceFile)
          if (stat.size > 1024 * 1024) {
            const dump = diagnostics.map((d) => JSON.stringify(d)).join('\n') + '\n'
            fs.writeFileSync(persistenceFile, dump, 'utf8')
            return item
          }
        } catch { /* file may not exist yet */ void 0 }
        fs.appendFileSync(persistenceFile, JSON.stringify(item) + '\n', 'utf8')
      } catch { /* ignore filesystem write error */ void 0 }
    }

    return item
  }

  function recordRedaction(entry = {}) {
    const counts = redactionSummary(entry.counts)
    const total = Number(entry.total) || counts.secret + counts.email + counts.card
    const item = {
      id: Math.random().toString(36).slice(2, 10),
      timestamp: Date.now(),
      type: 'redaction',
      provider: entry.provider || 'polish',
      destination: entry.destination || 'cloud',
      counts,
      total,
    }
    redactions.push(item)
    if (redactions.length > MAX_REDACTIONS) redactions.shift()
    if (redactionFile) {
      try {
        const dir = path.dirname(redactionFile)
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
        try {
          if (fs.statSync(redactionFile).size > 1024 * 1024) {
            const dump = redactions.map((d) => JSON.stringify(d)).join('\n') + '\n'
            fs.writeFileSync(redactionFile, dump, 'utf8')
            return item
          }
        } catch { /* file may not exist yet */ void 0 }
        fs.appendFileSync(redactionFile, JSON.stringify(item) + '\n', 'utf8')
      } catch { /* ignore filesystem write error */ void 0 }
    }
    return item
  }

  function getDiagnostics() {
    return diagnostics.slice()
  }

  function getRedactions(limit = 50) {
    return redactions.slice(-Math.max(1, Number(limit) || 50))
  }

  function getRedactionStats() {
    const totals = { secret: 0, email: 0, card: 0, total: 0, events: redactions.length, lastAt: 0 }
    for (const item of redactions) {
      totals.secret += Number(item.counts && item.counts.secret) || 0
      totals.email += Number(item.counts && item.counts.email) || 0
      totals.card += Number(item.counts && item.counts.card) || 0
      totals.total += Number(item.total) || 0
      totals.lastAt = Math.max(totals.lastAt, Number(item.timestamp) || 0)
    }
    return totals
  }

  function getCostSummary() {
    let recentUsd = 0
    let priced = 0
    let unpriced = 0
    for (const item of diagnostics) {
      if (typeof item.costUsd === 'number' && item.costUsd > 0) {
        recentUsd += item.costUsd
        priced += 1
      } else if (item.success) {
        unpriced += 1
      }
    }
    const byProvider = {}
    for (const [key, value] of costTotals.entries()) {
      byProvider[key] = { usd: Math.round(value.usd * 1e6) / 1e6, requests: value.requests }
    }
    return {
      totalUsd: Math.round(costTotalUsd * 1e6) / 1e6,
      todayUsd: getTodayCostUsd(),
      recentUsd: Math.round(recentUsd * 1e6) / 1e6,
      pricedRequests: priced,
      unpricedRequests: unpriced,
      byProvider,
    }
  }

  function getTodayCostUsd(now = Date.now()) {
    const day = new Date(now).toISOString().slice(0, 10)
    return Math.round((dailyCost.get(day) || 0) * 1e6) / 1e6
  }

  function getMonthlyCostUsd(now = Date.now()) {
    const month = new Date(now).toISOString().slice(0, 7)
    return Math.round((monthlyCost.get(month) || 0) * 1e6) / 1e6
  }

  if (productivityFile) {
    try {
      if (fs.existsSync(productivityFile)) {
        const parsed = JSON.parse(fs.readFileSync(productivityFile, 'utf8'))
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const hasTotals = parsed.totals && typeof parsed.totals === 'object'
          productivityTotals = sanitizeProductivityCounts(hasTotals ? parsed.totals : parsed)
          if (parsed.days && typeof parsed.days === 'object' && !Array.isArray(parsed.days)) {
            for (const [day, value] of Object.entries(parsed.days)) {
              if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue
              const counts = sanitizeProductivityCounts(value)
              productivityDays.set(day, counts)
              if (!hasTotals) mergeProductivityCounts(productivityTotals, counts)
            }
          }
        }
      }
      pruneOldProductivityDays()
    } catch { /* ignore malformed productivity file */ void 0 }
  }

  function pruneOldProductivityDays() {
    const cutoff = new Date(nowFn() - 31 * 86400000).toISOString().slice(0, 10)
    for (const day of Array.from(productivityDays.keys())) {
      if (day < cutoff) productivityDays.delete(day)
    }
  }

  function persistProductivity() {
    if (!productivityFile) return
    pruneOldProductivityDays()
    try {
      const dir = path.dirname(productivityFile)
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
      const payload = {
        totals: sanitizeProductivityCounts(productivityTotals),
        days: Object.fromEntries(Array.from(productivityDays.entries()).map(([day, counts]) => [day, sanitizeProductivityCounts(counts)])),
      }
      const tmp = `${productivityFile}.${process.pid}.tmp`
      fs.writeFileSync(tmp, JSON.stringify(payload), { encoding: 'utf8', mode: 0o600 })
      try { fs.chmodSync(tmp, 0o600) } catch { /* best effort */ void 0 }
      fs.renameSync(tmp, productivityFile)
    } catch { /* ignore filesystem write error */ void 0 }
  }

  function getBudgetStatus(cfg = {}, now = Date.now()) {
    const safeCfg = cfg && typeof cfg === 'object' ? cfg : {}
    return evaluateBudget({
      dailyUsed: getTodayCostUsd(now),
      dailyLimit: Number(safeCfg.dailyBudgetUsd) || 0,
      monthlyUsed: getMonthlyCostUsd(now),
      monthlyLimit: Number(safeCfg.monthlyBudgetUsd) || 0,
      warnPercent: safeCfg.budgetWarnPercent !== undefined ? Number(safeCfg.budgetWarnPercent) : 80,
      mode: safeCfg.budgetFallbackMode || 'block',
      now: new Date(now),
    })
  }

  function getFailoverTimeline(limit = 20) {
    const out = []
    for (const item of diagnostics.slice(-25)) {
      const attempts = item.chainAttempts || []
      for (let i = 0; i < attempts.length; i += 1) {
        const attempt = attempts[i]
        if (attempt.ok) continue
        const next = attempts.slice(i + 1).find((a) => a.provider)
        out.push({
          at: item.timestamp,
          mode: item.mode,
          provider: attempt.provider,
          nextProvider: next ? next.provider : null,
          reason: attempt.reason || 'failed',
          tookMs: attempt.tookMs || 0,
        })
      }
    }
    return out.slice(-Math.max(1, Number(limit) || 20))
  }

  function getProductivity(cfg = {}, now = Date.now()) {
    const safeCfg = cfg && typeof cfg === 'object' ? cfg : {}
    const baseline = Number.isFinite(Number(safeCfg.typingWpmBaseline)) && Number(safeCfg.typingWpmBaseline) > 0
      ? Math.min(10000, Number(safeCfg.typingWpmBaseline)) : 40
    const ts = typeof now === 'number' ? now : (Date.parse(now) || Date.now())
    const dayKey = (offset) => new Date(ts - offset * 86400000).toISOString().slice(0, 10)
    const todayKey = dayKey(0)
    const today = computeProductivityMetrics(productivityDays.get(todayKey) || emptyProductivityCounts(), baseline)
    const weekCounts = emptyProductivityCounts()
    for (let i = 0; i < 7; i += 1) mergeProductivityCounts(weekCounts, productivityDays.get(dayKey(i)) || {})
    const last7Days = computeProductivityMetrics(weekCounts, baseline)
    const allTime = computeProductivityMetrics(productivityTotals, baseline)
    return {
      enabled: productivityEnabled && safeCfg.productivityStatsEnabled !== false,
      typingWpmBaseline: baseline,
      today,
      last7Days,
      allTime,
      total: allTime,
      totalWords: allTime.totalWords,
      totalSessions: allTime.totalSessions,
      totalAudioSec: allTime.totalAudioSec,
      avgWpm: allTime.avgWpm,
      fillersRemovedCount: allTime.fillersRemovedCount,
      estimatedTimeSavedMin: allTime.estimatedTimeSavedMin,
    }
  }

  function setProductivityEnabled(enabled) {
    productivityEnabled = enabled !== false
    return productivityEnabled
  }

  function resetProductivity() {
    productivityTotals = emptyProductivityCounts()
    productivityDays.clear()
    if (productivityFile) {
      try { if (fs.existsSync(productivityFile)) fs.unlinkSync(productivityFile) } catch { /* ignore */ void 0 }
    }
  }

  function exportAnonymizedReport(appInfo = {}) {
    return {
      exportedAt: new Date().toISOString(),
      app: {
        name: '@goodandready/dsh-voice',
        version: appInfo.version || defaultVersion,
        environment: appInfo.environment || 'production',
      },
      summary: get(),
      costSummary: getCostSummary(),
      failoverTimeline: getFailoverTimeline(25),
      redactionStats: getRedactionStats(),
      productivity: getProductivity(appInfo.cfg || {}),
      recentDiagnostics: getDiagnostics(),
    }
  }

  function record(key, res = {}) {
    if (!key) return
    const cur = stats.get(key) || {
      attempts: 0,
      successes: 0,
      failures: 0,
      totalTookMs: 0,
      avgTookMs: 0,
      lastTookMs: 0,
      lastError: '',
      lastSuccessAt: 0,
      lastErrorAt: 0,
      totalCostUsd: 0,
      lastCostUsd: 0,
      lastModel: '',
      lastProviderKind: '',
    }
    cur.attempts += 1
    cur.lastTookMs = res.tookMs || 0
    if (res.model) cur.lastModel = String(res.model).slice(0, 80)
    if (res.providerKind) cur.lastProviderKind = res.providerKind
    if (res.costUsd) {
      cur.lastCostUsd = Number(res.costUsd) || 0
      cur.totalCostUsd += cur.lastCostUsd
    }
    if (res.ok) {
      cur.successes += 1
      cur.totalTookMs += res.tookMs || 0
      cur.avgTookMs = Math.round(cur.totalTookMs / cur.successes)
      cur.lastSuccessAt = Date.now()
    } else {
      cur.failures += 1
      cur.lastError = String(res.reason || 'unknown').slice(0, 150)
      cur.lastErrorAt = Date.now()
    }
    stats.set(key, cur)
  }

  function get() {
    const out = {}
    for (const [k, v] of stats.entries()) {
      out[k] = {
        attempts: v.attempts,
        successes: v.successes,
        failures: v.failures,
        avgTookMs: v.avgTookMs || v.lastTookMs || 0,
        lastTookMs: v.lastTookMs || 0,
        lastError: v.lastError,
        lastSuccessAt: v.lastSuccessAt,
        lastErrorAt: v.lastErrorAt,
        totalCostUsd: Math.round((v.totalCostUsd || 0) * 1e6) / 1e6,
        lastCostUsd: v.lastCostUsd || 0,
        lastModel: v.lastModel || '',
        lastProviderKind: v.lastProviderKind || '',
      }
    }
    return out
  }

  function clear() {
    stats.clear()
    diagnostics.length = 0
    redactions.length = 0
    costTotals.clear()
    dailyCost.clear()
    monthlyCost.clear()
    costTotalUsd = 0
    productivityTotals = emptyProductivityCounts()
    productivityDays.clear()
    for (const file of [persistenceFile, redactionFile, budgetFile, productivityFile]) {
      if (!file) continue
      try {
        if (fs.existsSync(file)) fs.unlinkSync(file)
      } catch { /* ignore */ void 0 }
    }
  }

  return {
    record,
    get,
    clear,
    recordDiagnostic,
    recordRedaction,
    getDiagnostics,
    getRedactions,
    getRedactionStats,
    getCostSummary,
    getTodayCostUsd,
    getMonthlyCostUsd,
    getBudgetStatus,
    getProductivity,
    resetProductivity,
    setProductivityEnabled,
    getFailoverTimeline,
    exportAnonymizedReport,
  }
}

export function mergeContextVocabulary(baseVocab = [], contextWords = [], maxWords = 50) {
  const vocab = Array.isArray(baseVocab) ? [...baseVocab] : []
  if (!Array.isArray(contextWords) || contextWords.length === 0) return vocab
  const seen = new Set(vocab.map((w) => String(w).toLowerCase()))
  for (const word of contextWords) {
    const clean = String(word || '').trim()
    if (clean && clean.length >= 2 && !seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase())
      vocab.push(clean)
      if (vocab.length >= maxWords) break
    }
  }
  return vocab
}
