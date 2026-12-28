// Provider circuit breaker and daily budget filtering for STT chains.
import { providerKind } from './provider-kinds.js'

export function createProviderGuard({ failureThreshold = 3, cooldownMs = 60000, now = () => Date.now() } = {}) {
  const state = new Map()

  function isOpen(key) {
    const entry = state.get(key)
    if (!entry) return false
    if (entry.openUntil && entry.openUntil <= now()) {
      entry.openUntil = 0
      entry.failures = 0
      return false
    }
    return entry.openUntil > now()
  }

  function record(key, ok) {
    if (!key) return
    const entry = state.get(key) || { failures: 0, openUntil: 0 }
    if (ok) {
      entry.failures = 0
      entry.openUntil = 0
    } else {
      entry.failures += 1
      if (entry.failures >= failureThreshold) entry.openUntil = now() + cooldownMs
    }
    state.set(key, entry)
  }

  function filter(order) {
    return (Array.isArray(order) ? order : []).filter((key) => !isOpen(key))
  }

  function snapshot() {
    const out = {}
    for (const [key, entry] of state.entries()) {
      out[key] = { failures: entry.failures, openUntil: entry.openUntil, open: entry.openUntil > now() }
    }
    return out
  }

  function reset(keys = null) {
    if (keys == null) { state.clear(); return [] }
    const list = Array.isArray(keys) ? keys : [keys]
    const removed = []
    for (const key of list) {
      if (state.delete(key)) removed.push(key)
    }
    return removed
  }

  return { record, isOpen, filter, snapshot, reset }
}

export function evaluateBudget({
  dailyUsed = 0, dailyLimit = 0, monthlyUsed = 0, monthlyLimit = 0,
  warnPercent = 80, mode = 'block', now = new Date(),
} = {}) {
  const daily = Math.max(0, Number(dailyUsed) || 0)
  const dailyLim = Math.max(0, Number(dailyLimit) || 0)
  const monthly = Math.max(0, Number(monthlyUsed) || 0)
  const monthlyLim = Math.max(0, Number(monthlyLimit) || 0)
  const pct = Math.min(99, Math.max(50, Number(warnPercent) || 80))
  const day = now instanceof Date ? now : new Date(now)
  const daysInMonth = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 0)).getUTCDate() || 1
  const dayOfMonth = Math.max(1, day.getUTCDate())
  const dailyExceeded = dailyLim > 0 && daily >= dailyLim
  const monthlyExceeded = monthlyLim > 0 && monthly >= monthlyLim
  const exceeded = dailyExceeded || monthlyExceeded
  const warnTriggered = (dailyLim > 0 && daily >= (dailyLim * pct) / 100)
    || (monthlyLim > 0 && monthly >= (monthlyLim * pct) / 100)
  const projectedMonthlyUsd = monthly > 0
    ? Math.round((monthly / dayOfMonth) * daysInMonth * 1e6) / 1e6
    : 0
  return {
    dailyUsed: Math.round(daily * 1e6) / 1e6,
    dailyLimit: dailyLim,
    monthlyUsed: Math.round(monthly * 1e6) / 1e6,
    monthlyLimit: monthlyLim,
    projectedMonthlyUsd,
    warnTriggered,
    exceeded,
    downgradedToLocal: Boolean(exceeded && mode === 'local-only'),
    mode: ['block', 'local-only', 'warn'].includes(mode) ? mode : 'block',
    warnPercent: pct,
  }
}

export function filterByBudget(order, {
  budgetUsd = 0, spentUsd = 0, monthlyBudgetUsd = 0, monthlySpentUsd = 0,
  mode = 'block', customKeys = [],
} = {}) {
  const list = Array.isArray(order) ? order : []
  const evaluation = evaluateBudget({
    dailyUsed: spentUsd, dailyLimit: budgetUsd,
    monthlyUsed: monthlySpentUsd, monthlyLimit: monthlyBudgetUsd,
    mode,
  })
  if (!evaluation.exceeded || evaluation.mode === 'warn') return list
  return list.filter((key) => {
    const kind = providerKind(key, customKeys)
    return kind === 'local' || kind === 'browser'
  })
}
