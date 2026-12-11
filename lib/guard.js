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

  return { record, isOpen, filter, snapshot }
}

export function filterByBudget(order, { budgetUsd = 0, spentUsd = 0, customKeys = [] } = {}) {
  const budget = Number(budgetUsd) || 0
  if (budget <= 0) return Array.isArray(order) ? order : []
  if ((Number(spentUsd) || 0) < budget) return Array.isArray(order) ? order : []
  return (Array.isArray(order) ? order : []).filter((key) => {
    const kind = providerKind(key, customKeys)
    return kind === 'local' || kind === 'browser'
  })
}
