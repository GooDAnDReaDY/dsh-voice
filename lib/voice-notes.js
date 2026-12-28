// Local voice-note/draft history storage and read-only search (#492).
import fs from 'node:fs'
import path from 'node:path'
import { resolveDshHome } from './kit/dsh-home.js'
import { redactText } from './redact.js'

export const MAX_VOICE_NOTES = 500
const MAX_STORED_CHARS = 8000
const MAX_SNIPPET_CHARS = 240
const MAX_OUTPUT_CHARS = 4000
const MODES = ['verbatim', 'clean', 'task', 'note', 'bug']
const MODE_SET = new Set(MODES)

function stateDir() {
  return path.join(resolveDshHome(process.env), 'state', 'dsh-voice')
}

function defaultFiles() {
  const dir = stateDir()
  return [path.join(dir, 'voice-notes.json'), path.join(dir, 'drafts.json')]
}

function normalizeMode(value, fallback = 'clean') {
  const mode = String(value || '').trim().toLowerCase()
  return MODE_SET.has(mode) ? mode : fallback
}

function normalizeTimestamp(value, fallback = Date.now()) {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  const parsed = Date.parse(String(value || ''))
  return Number.isFinite(parsed) ? parsed : fallback
}

function sanitizeStoredEntry(raw, fallbackNow = Date.now()) {
  if (!raw || typeof raw !== 'object') return null
  const text = String(raw.text || raw.content || raw.markdown || raw.body || raw.transcript || '').trim()
  if (!text) return null
  return {
    text: text.slice(0, MAX_STORED_CHARS),
    mode: normalizeMode(raw.mode || raw.subMode || raw.kind, 'clean'),
    at: new Date(normalizeTimestamp(raw.at || raw.timestamp || raw.createdAt || raw.date, fallbackNow)).toISOString(),
    ...(raw.kind ? { kind: String(raw.kind).slice(0, 32) } : {}),
  }
}

function readEntriesFromFile(file, now) {
  try {
    if (!fs.existsSync(file)) return []
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
    let list = []
    if (Array.isArray(parsed)) list = parsed
    else if (parsed && Array.isArray(parsed.notes)) list = parsed.notes
    else if (parsed && Array.isArray(parsed.drafts)) list = parsed.drafts
    else if (parsed && typeof parsed === 'object') list = Object.values(parsed)
    return list.map((item) => sanitizeStoredEntry(item, now)).filter(Boolean)
  } catch {
    return []
  }
}

export function appendVoiceNote(entry, { file } = {}) {
  const clean = sanitizeStoredEntry(entry)
  if (!clean) return false
  const target = file || path.join(stateDir(), 'voice-notes.json')
  try {
    const dir = path.dirname(target)
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
    const existing = readEntriesFromFile(target, Date.now())
    existing.push(clean)
    const kept = existing.slice(-MAX_VOICE_NOTES)
    const tmp = `${target}.${process.pid}.tmp`
    fs.writeFileSync(tmp, JSON.stringify({ version: 1, notes: kept }), { encoding: 'utf8', mode: 0o600 })
    fs.renameSync(tmp, target)
    return true
  } catch {
    return false
  }
}

function makeSnippet(text, tokens) {
  const limit = MAX_SNIPPET_CHARS
  if (text.length <= limit) return { snippet: text, truncated: false }
  const lower = text.toLowerCase()
  let index = -1
  for (const token of tokens) {
    const found = lower.indexOf(token)
    if (found >= 0 && (index < 0 || found < index)) index = found
  }
  const start = Math.max(0, (index >= 0 ? index - 70 : 0))
  const slice = text.slice(start, start + limit)
  return {
    snippet: (start > 0 ? '…' : '') + slice + (start + limit < text.length ? '…' : ''),
    truncated: true,
  }
}

export function searchVoiceNotes({ query = '', sinceDays = 14, mode = '', limit = 5, files, now = Date.now(), redact = redactText } = {}) {
  const days = Math.max(1, Math.min(90, Math.floor(Number(sinceDays) || 14)))
  const maxResults = Math.max(1, Math.min(20, Math.floor(Number(limit) || 5)))
  const filterMode = String(mode || '').trim().toLowerCase()
  const tokens = String(query || '').toLowerCase().split(/\s+/).map((t) => t.trim()).filter(Boolean).slice(0, 12)
  const cutoff = now - days * 24 * 60 * 60 * 1000
  const sourceFiles = Array.isArray(files) ? files : defaultFiles()
  const seen = new Set()
  const candidates = []
  for (const file of sourceFiles) {
    for (const entry of readEntriesFromFile(file, now)) {
      const atMs = Date.parse(entry.at)
      if (!Number.isFinite(atMs) || atMs < cutoff || atMs > now + 60 * 1000) continue
      if (filterMode && MODE_SET.has(filterMode) && entry.mode !== filterMode) continue
      const lower = entry.text.toLowerCase()
      if (tokens.length > 0 && !tokens.every((token) => lower.includes(token))) continue
      let relevance = 0
      for (const token of tokens) relevance += lower.split(token).length - 1
      const key = `${entry.at}\u0000${entry.mode}\u0000${entry.text.slice(0, 80)}`
      if (seen.has(key)) continue
      seen.add(key)
      const snip = makeSnippet(entry.text, tokens)
      const redacted = redact(snip.snippet)
      const safeText = redacted && typeof redacted.text === 'string' ? redacted.text : String(snip.snippet || '')
      candidates.push({
        atMs,
        date: new Date(atMs).toISOString(),
        mode: entry.mode,
        relevance: tokens.length ? relevance : 1,
        snippet: safeText,
        truncated: snip.truncated,
      })
    }
  }
  candidates.sort((a, b) => (b.relevance - a.relevance) || (b.atMs - a.atMs))
  const selected = []
  let used = 0
  let outputTruncated = false
  for (const candidate of candidates) {
    if (selected.length >= maxResults) break
    const size = candidate.snippet.length
    if (used + size > MAX_OUTPUT_CHARS) {
      const room = MAX_OUTPUT_CHARS - used
      if (room > 40) {
        selected.push({ ...candidate, snippet: `${candidate.snippet.slice(0, room - 1)}…`, truncated: true })
      }
      outputTruncated = true
      break
    }
    used += size
    selected.push(candidate)
  }
  return {
    notes: selected.map(({ atMs, ...rest }) => rest),
    total: candidates.length,
    truncated: outputTruncated || candidates.length > selected.length,
    sinceDays: days,
    limit: maxResults,
  }
}
