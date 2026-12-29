// Watch-folder batch transcription (Voice Inbox, #496).
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { resolveDshHome } from './kit/dsh-home.js'
import { isPathUnderRoots, validateAudioContent } from './audio-guard.js'
import { applySpeakerNames, formatMarkdownTranscript, formatSrt, transcriptToPlainText, normalizeSegments } from './transcript-export.js'

export const INBOX_STATE_FILE = 'inbox-state.json'
export const INBOX_FORMATS = ['markdown', 'srt', 'plain']
const OUTPUT_EXT = { markdown: 'md', srt: 'srt', plain: 'txt' }

export function resolveInboxStateFile(env = process.env) {
  return path.join(resolveDshHome(env), 'state', 'dsh-voice', INBOX_STATE_FILE)
}

export function normalizeInboxFormat(value) {
  return INBOX_FORMATS.includes(value) ? value : 'markdown'
}

export function inboxOutputName(fileName, format = 'markdown') {
  const fmt = normalizeInboxFormat(format)
  const raw = String(fileName || '')
  const base = path.basename(raw, path.extname(raw))
  const safe = base.replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^\.+/, '') || 'audio'
  return safe + '.transcript.' + OUTPUT_EXT[fmt]
}

export function loadInboxState(file) {
  try {
    if (!file || !fs.existsSync(file)) return { processed: {} }
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (!parsed || typeof parsed !== 'object' || !parsed.processed || typeof parsed.processed !== 'object') return { processed: {} }
    const processed = {}
    for (const [rawName, entry] of Object.entries(parsed.processed)) {
      if (!entry || typeof entry !== 'object') continue
      const size = Number(entry.size)
      const mtimeMs = Number(entry.mtimeMs)
      if (!Number.isFinite(size) || !Number.isFinite(mtimeMs)) continue
      processed[path.basename(String(rawName))] = {
        size, mtimeMs,
        output: typeof entry.output === 'string' ? entry.output : '',
        at: Number(entry.at) || 0,
      }
    }
    return { processed }
  } catch { /* malformed state is treated as empty */ return { processed: {} } }
}

export function saveInboxState(file, state) {
  if (!file) return false
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    const tmp = file + '.' + process.pid + '.tmp'
    fs.writeFileSync(tmp, JSON.stringify({ processed: (state && state.processed) || {} }), { encoding: 'utf8', mode: 0o600 })
    try { fs.chmodSync(tmp, 0o600) } catch { /* best effort */ void 0 }
    fs.renameSync(tmp, file)
    return true
  } catch { /* disk write errors are surfaced by the caller */ return false }
}

export function buildInboxTranscript(out, format, diarize = false) {
  const fmt = normalizeInboxFormat(format)
  const raw = Array.isArray(out && out.segments) && out.segments.length
    ? out.segments
    : (String((out && out.text) || '').trim() ? [{ speaker: '', startMs: 0, endMs: 0, text: String(out.text) }] : [])
  const segments = raw.length ? applySpeakerNames(normalizeSegments(raw), null) : []
  if (fmt === 'srt') return formatSrt(segments)
  if (fmt === 'markdown') return formatMarkdownTranscript(segments)
  return transcriptToPlainText(segments)
}

export function createVoiceInbox({ live, transcribe, stateFile = resolveInboxStateFile(), fsImpl = fsp, now = () => Date.now() } = {}) {
  const state = loadInboxState(stateFile)
  let scanning = false
  let current = null
  let lastResult = { at: 0, processed: [], skipped: [], errors: [] }

  async function scanOnce() {
    const cfg = live() || {}
    const empty = { processed: [], skipped: [], errors: [] }
    if (cfg.inboxEnabled !== true) return { ok: false, error: 'inbox is disabled', ...empty }
    if (scanning) return { ok: true, busy: true, ...empty }
    const dir = String(cfg.inboxDir || '').trim()
    if (!dir) return { ok: false, error: 'inboxDir is empty', ...empty }
    scanning = true
    const processed = []
    const skipped = []
    const errors = []
    try {
      let realRoot
      try { realRoot = await fsImpl.realpath(dir) } catch { return { ok: false, error: 'inboxDir does not exist', processed, skipped, errors } }
      const rootStat = await fsImpl.stat(realRoot).catch(() => null)
      if (!rootStat || !rootStat.isDirectory()) return { ok: false, error: 'inboxDir is not a directory', processed, skipped, errors }
      const entries = (await fsImpl.readdir(realRoot, { withFileTypes: true }))
        .filter((e) => e && typeof e.name === 'string' && !e.name.startsWith('.'))
        .sort((a, b) => a.name.localeCompare(b.name))
      const maxBytes = Number(cfg.maxFileBytes) || 25 * 1024 * 1024
      const format = normalizeInboxFormat(cfg.inboxOutputFormat)
      const diarize = cfg.inboxDiarize === true
      for (const entry of entries) {
        const name = String(entry.name)
        if (entry.isDirectory()) { skipped.push({ name, reason: 'directory' }); continue }
        if (entry.isSymbolicLink()) { skipped.push({ name, reason: 'symlink' }); continue }
        if (typeof entry.isFile === 'function' && !entry.isFile()) { skipped.push({ name, reason: 'not-file' }); continue }
        const filePath = path.join(realRoot, name)
        let real; try { real = await fsImpl.realpath(filePath) } catch { skipped.push({ name, reason: 'unreadable' }); continue }
        if (!isPathUnderRoots(real, [realRoot])) { skipped.push({ name, reason: 'symlink-escape' }); continue }
        let info; try { info = await fsImpl.stat(real) } catch { skipped.push({ name, reason: 'unreadable' }); continue }
        if (info.size > maxBytes) { skipped.push({ name, reason: 'too-large' }); continue }
        if (info.size < 44) { skipped.push({ name, reason: 'too-small' }); continue }
        const mtimeMs = Math.round(Number(info.mtimeMs) || 0)
        const prev = state.processed[name]
        if (prev && prev.size === info.size && prev.mtimeMs === mtimeMs) { skipped.push({ name, reason: 'already-processed' }); continue }
        let bytes; try { bytes = await fsImpl.readFile(real) } catch { skipped.push({ name, reason: 'unreadable' }); continue }
        let mime; try { mime = validateAudioContent(bytes, { allowVideoExtraction: false }) } catch { skipped.push({ name, reason: 'not-audio' }); continue }
        const outputName = inboxOutputName(name, format)
        current = name
        try {
          const out = await transcribe({ ...(cfg.message || {}), polish: false }, bytes, mime, undefined, [], { diarize })
          if (!out || !String(out.text || '').trim()) throw new Error('empty transcript')
          const outPath = path.join(realRoot, outputName)
          const tmpOut = path.join(realRoot, '.' + outputName + '.' + process.pid + '.tmp')
          try {
            await fsImpl.writeFile(tmpOut, buildInboxTranscript(out, format, diarize), { encoding: 'utf8', flag: 'wx' })
            await fsImpl.rename(tmpOut, outPath)
          } catch (writeErr) {
            try { await fsImpl.unlink(tmpOut) } catch { /* ignore */ void 0 }
            throw writeErr
          }
          state.processed[name] = { size: info.size, mtimeMs, output: outputName, at: now() }
          saveInboxState(stateFile, state)
          processed.push(name)
        } catch (err) { errors.push({ name, message: String(err && err.message ? err.message : err).slice(0, 200) }) } finally { current = null }
      }
      lastResult = { at: now(), processed: processed.slice(), skipped: skipped.slice(), errors: errors.slice() }
      return { ok: true, processed, skipped, errors }
    } finally { scanning = false }
  }

  function getStatus() {
    const cfg = live() || {}
    const dir = String(cfg.inboxDir || '').trim()
    const recent = Object.entries(state.processed).map(([name, entry]) => ({ name, output: entry.output, at: entry.at }))
      .sort((a, b) => (b.at - a.at) || a.name.localeCompare(b.name)).slice(0, 10)
    return {
      enabled: cfg.inboxEnabled === true,
      dirName: dir ? path.basename(dir.replace(/[\\/]+$/, '')) : '',
      outputFormat: normalizeInboxFormat(cfg.inboxOutputFormat),
      diarize: cfg.inboxDiarize === true,
      pollSec: Math.max(10, Math.min(3600, Number(cfg.inboxPollSec) || 30)),
      busy: scanning,
      current,
      processedCount: Object.keys(state.processed).length,
      recent,
      last: lastResult,
    }
  }
  return { scanOnce, getStatus, stateFile }
}
