// Correction learner: learns likely term replacements from the user's edits (#455, #477).
// Everything stays local in $DSH_HOME/state/dsh-voice/learning.json (default ~/.dsh).

import fs from 'node:fs'
import path from 'node:path'
import { resolveDshHome } from './kit/dsh-home.js'
import { redactText } from './redact.js'

export const LEARN_THRESHOLD = 3
export const MAX_LEARNED_PAIRS = 500
const MAX_PAIRS_PER_OBSERVATION = 10
const MAX_WORD_LENGTH = 48
const MAX_TERM_LENGTH = 96
const RESERVED = new Set(['__proto__', 'constructor', 'prototype'])
const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'to', 'of', 'in', 'on', 'at', 'for', 'with', 'is', 'are',
  'was', 'were', 'be', 'been', 'being', 'it', 'this', 'that', 'these', 'those', 'i', 'you', 'he',
  'she', 'we', 'they', 'me', 'him', 'her', 'us', 'them', 'my', 'your', 'his', 'our', 'their', 'do',
  'does', 'did', 'not', 'no', 'yes', 'as', 'by', 'from', 'so', 'if', 'then', 'than', 'very', 'just',
  'only', 'also', 'into', 'about', 'would', 'could', 'should', 'have', 'has', 'had', 'will', 'can',
])

export function normalizeWord(value) {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/^[^\p{L}\p{N}_]+/u, '')
    .replace(/[^\p{L}\p{N}_]+$/u, '')
}

export function tokenizeWords(text) {
  return String(text || '').split(/\s+/).map((t) => t.trim()).filter(Boolean)
}

function wordsOf(term) {
  return String(term || '').split(/\s+/).map(normalizeWord).filter(Boolean)
}

function isLearnablePair(from, to) {
  const f = String(from || '').trim().replace(/\s+/g, ' ')
  const t = String(to || '').trim().replace(/\s+/g, ' ')
  if (!f || !t) return false
  if (f.length > MAX_TERM_LENGTH || t.length > MAX_TERM_LENGTH) return false
  const fw = wordsOf(f)
  const tw = wordsOf(t)
  if (!fw.length || !tw.length || fw.length > 3 || tw.length > 3) return false
  if (fw.some((w) => w.length < 2 || w.length > MAX_WORD_LENGTH)) return false
  if (tw.some((w) => w.length < 2 || w.length > MAX_WORD_LENGTH)) return false
  if (RESERVED.has(f.toLowerCase()) || RESERVED.has(t.toLowerCase())) return false
  if (fw.some((w) => RESERVED.has(w.toLowerCase())) || tw.some((w) => RESERVED.has(w.toLowerCase()))) return false
  if (f.toLowerCase() === t.toLowerCase()) return false
  if (STOP_WORDS.has(f.toLowerCase()) || STOP_WORDS.has(t.toLowerCase())) return false
  if (/^\d+$/.test(f) || /^\d+$/.test(t)) return false
  if (redactText(f).total > 0 || redactText(t).total > 0) return false
  return true
}

/**
 * Extract 1–3 word replacement phrases between the inserted text and its edited version.
 * Pure insertions/deletions and longer rewrites are ignored; secrets/PII are rejected.
 * @param {string} before
 * @param {string} after
 * @returns {Array<{from: string, to: string}>}
 */
export function extractCorrections(before, after) {
  const a = tokenizeWords(before)
  const b = tokenizeWords(after)
  if (!a.length || !b.length) return []
  const norm = (t) => normalizeWord(t).toLowerCase()
  const na = a.map(norm)
  const nb = b.map(norm)
  const n = na.length
  const m = nb.length
  if (n > 400 || m > 400) return []
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      dp[i][j] = na[i] === nb[j] && na[i] !== ''
        ? dp[i + 1][j + 1] + 1
        : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }
  const pairs = []
  const seen = new Set()
  let rem = []
  let add = []
  const flush = () => {
    if (rem.length > 0 && add.length > 0 && rem.length <= 3 && add.length <= 3) {
      const fromWords = rem.map((i) => normalizeWord(a[i])).filter(Boolean)
      const toWords = add.map((j) => normalizeWord(b[j])).filter(Boolean)
      const from = fromWords.join(' ')
      const to = toWords.join(' ')
      if (from || to) {
        const key = `${from.toLowerCase()}\u0000${to.toLowerCase()}`
        if (!seen.has(key) && isLearnablePair(from, to)) {
          seen.add(key)
          pairs.push({ from, to })
        }
      }
    }
    rem = []
    add = []
  }
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (na[i] === nb[j]) {
      flush()
      i += 1
      j += 1
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rem.push(i)
      i += 1
    } else {
      add.push(j)
      j += 1
    }
  }
  while (i < n) { rem.push(i); i += 1 }
  while (j < m) { add.push(j); j += 1 }
  flush()
  return pairs.slice(0, MAX_PAIRS_PER_OBSERVATION)
}

function emptyState() {
  return { version: 1, pairs: [] }
}

function sanitizePair(raw) {
  if (!raw || typeof raw !== 'object') return null
  const from = normalizeWord(raw.from)
  const to = normalizeWord(raw.to)
  if (!isLearnablePair(from, to)) return null
  const count = Math.max(0, Math.floor(Number(raw.count) || 0))
  return { from, to, count, dismissed: Boolean(raw.dismissed) }
}

export function createLearningStore({ file, threshold = LEARN_THRESHOLD, getThreshold } = {}) {
  const stateRoot = resolveDshHome(process.env)
  const target = file || path.join(stateRoot, 'state', 'dsh-voice', 'learning.json')
  const minCount = Math.max(1, Math.min(10, Math.floor(Number(threshold) || LEARN_THRESHOLD)))
  let state = emptyState()
  try {
    if (fs.existsSync(target)) {
      const parsed = JSON.parse(fs.readFileSync(target, 'utf8'))
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.pairs)) {
        const pairs = []
        const seen = new Set()
        for (const raw of parsed.pairs.slice(0, MAX_LEARNED_PAIRS)) {
          const clean = sanitizePair(raw)
          if (!clean) continue
          const key = keyOf(clean.from, clean.to)
          if (seen.has(key)) continue
          seen.add(key)
          pairs.push(clean)
        }
        state = { version: 1, pairs }
      }
    }
  } catch (err) {
    console.warn('[dsh-voice:learning] failed to load learning state:', err?.message || err)
  }

  function currentThreshold() {
    if (typeof getThreshold === 'function') {
      try {
        const value = Math.floor(Number(getThreshold()))
        if (Number.isFinite(value) && value >= 1 && value <= 10) return value
      } catch { /* dynamic threshold fallback */ void 0 }
    }
    return minCount
  }

  function keyOf(from, to) {
    return `${String(from).toLowerCase()}\u0000${String(to).toLowerCase()}`
  }

  function save() {
    try {
      const dir = path.dirname(target)
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
      const tmp = `${target}.${process.pid}.tmp`
      fs.writeFileSync(tmp, JSON.stringify(state), { encoding: 'utf8', mode: 0o600 })
      fs.renameSync(tmp, target)
    } catch (err) {
      console.warn('[dsh-voice:learning] failed to persist learning state:', err?.message || err)
    }
  }

  function observe(corrections) {
    if (!Array.isArray(corrections)) return { added: 0, updated: 0 }
    let added = 0
    let updated = 0
    for (const raw of corrections.slice(0, MAX_PAIRS_PER_OBSERVATION)) {
      const clean = sanitizePair({ ...raw, count: 1 })
      if (!clean) continue
      const key = keyOf(clean.from, clean.to)
      const existing = state.pairs.find((p) => keyOf(p.from, p.to) === key)
      if (existing) {
        if (existing.dismissed) continue
        existing.count += 1
        updated += 1
      } else if (state.pairs.length < MAX_LEARNED_PAIRS) {
        state.pairs.push({ from: clean.from, to: clean.to, count: 1, dismissed: false })
        added += 1
      }
    }
    if (added || updated) save()
    return { added, updated }
  }

  function suggestions() {
    const min = currentThreshold()
    return state.pairs
      .filter((p) => !p.dismissed && p.count >= min)
      .map((p) => ({ from: p.from, to: p.to, count: p.count }))
  }

  function all() {
    return state.pairs.map((p) => ({ from: p.from, to: p.to, count: p.count, dismissed: p.dismissed }))
  }

  function find(from, to) {
    const fromNorm = String(from || '').toLowerCase()
    const toNorm = String(to || '').toLowerCase()
    return state.pairs.find((p) => p.from.toLowerCase() === fromNorm
      && (!toNorm || p.to.toLowerCase() === toNorm))
  }

  function lookup(from, to) {
    const entry = find(from, to)
    return entry ? { from: entry.from, to: entry.to, count: entry.count } : null
  }

  function accept(from, to) {
    const entry = find(from, to)
    if (!entry) return null
    state.pairs = state.pairs.filter((p) => p !== entry)
    save()
    return { from: entry.from, to: entry.to, count: entry.count }
  }

  function dismiss(from, to) {
    const entry = find(from, to)
    if (!entry) return false
    entry.dismissed = true
    save()
    return true
  }

  function dismissAll() {
    let count = 0
    for (const entry of state.pairs) {
      if (!entry.dismissed) { entry.dismissed = true; count += 1 }
    }
    if (count) save()
    return count
  }

  function resetIgnored() {
    let count = 0
    for (const entry of state.pairs) {
      if (entry.dismissed) { entry.dismissed = false; count += 1 }
    }
    if (count) save()
    return count
  }

  function clear() {
    state = emptyState()
    save()
  }

  return {
    observe, suggestions, lookup, accept, dismiss, clear, all, dismissAll, resetIgnored,
    get threshold() { return currentThreshold() },
  }
}
