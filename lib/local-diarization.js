// Optional local/offline speaker diarization (#485).
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { getCatalogEntry, modelDir, modelFilePath } from './model-catalog.js'
import { toWav16k } from './wav.js'
import { sanitizeSpeakerId } from './transcript-export.js'

export const DIARIZATION_HINT = 'Local diarization model is not installed. Install diarization-segmentation and diarization-embedding in Model Manager.'

export function localDiarizationModelPaths() {
  const segEntry = getCatalogEntry('diarization-segmentation')
  const embEntry = getCatalogEntry('diarization-embedding')
  if (!segEntry || !embEntry) return null
  const segDir = modelDir(segEntry)
  let segModel = ''
  for (const candidate of [
    path.join(segDir, 'sherpa-onnx-pyannote-segmentation-3-0', 'model.int8.onnx'),
    path.join(segDir, 'sherpa-onnx-pyannote-segmentation-3-0', 'model.onnx'),
    path.join(segDir, 'model.int8.onnx'),
    path.join(segDir, 'model.onnx'),
  ]) {
    if (existsSync(candidate)) { segModel = candidate; break }
  }
  const embModel = modelFilePath(embEntry)
  return { segmentation: segModel, embedding: embModel }
}

export function hasLocalDiarizationModels() {
  const paths = localDiarizationModelPaths()
  return Boolean(paths && paths.segmentation && paths.embedding && existsSync(paths.segmentation) && existsSync(paths.embedding))
}

export function parseDiarizationOutput(text) {
  const turns = []
  for (const line of String(text || '').split(/\r?\n/)) {
    const m = line.match(/^\s*([\d.]+)\s+(?:--|->|-)\s+([\d.]+)\s+(.+?)\s*$/)
    if (!m) continue
    const startMs = Math.max(0, Math.round(Number(m[1]) * 1000))
    const endMs = Math.max(startMs, Math.round(Number(m[2]) * 1000))
    const speaker = sanitizeSpeakerId(m[3], 40)
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || !speaker) continue
    turns.push({ speaker, startMs, endMs })
  }
  turns.sort((a, b) => a.startMs - b.startMs)
  return turns
}

export function alignDiarizationSegments(sttSegments, turns) {
  const list = Array.isArray(sttSegments) ? sttSegments : []
  const sortedTurns = (Array.isArray(turns) ? turns : [])
    .map((t) => ({ speaker: sanitizeSpeakerId(t.speaker, 40), startMs: Math.max(0, Number(t.startMs) || 0), endMs: Math.max(Number(t.startMs) || 0, Number(t.endMs) || 0) }))
    .filter((t) => t.speaker && t.endMs > t.startMs)
    .sort((a, b) => a.startMs - b.startMs)
  if (!list.length || !sortedTurns.length) return []
  const valid = list.filter((s) => s && typeof s.text === 'string' && s.text.trim())
  if (valid.length === 1 && (valid[0].endMs || 0) <= (valid[0].startMs || 0)) {
    const words = valid[0].text.trim().split(/\s+/)
    const totalMs = sortedTurns.reduce((sum, t) => sum + (t.endMs - t.startMs), 0) || 1
    const out = []
    let cursor = 0
    for (const turn of sortedTurns) {
      const share = Math.max(1, Math.round(words.length * ((turn.endMs - turn.startMs) / totalMs)))
      const part = words.slice(cursor, cursor + share).join(' ')
      cursor += share
      if (part) out.push({ speaker: turn.speaker, startMs: turn.startMs, endMs: turn.endMs, text: part })
      if (cursor >= words.length) break
    }
    if (cursor < words.length && out.length) out[out.length - 1].text += ' ' + words.slice(cursor).join(' ')
    return out
  }
  return valid.map((seg) => {
    const startMs = Math.max(0, Number(seg.startMs) || 0)
    const endMs = Math.max(startMs, Number(seg.endMs) || startMs)
    let best = null
    let bestOverlap = 0
    for (const turn of sortedTurns) {
      const overlap = Math.max(0, Math.min(endMs, turn.endMs) - Math.max(startMs, turn.startMs))
      if (overlap > bestOverlap) { best = turn; bestOverlap = overlap }
    }
    if (!best) {
      best = sortedTurns.reduce((a, b) => (Math.abs(b.startMs - startMs) < Math.abs(a.startMs - startMs) ? b : a), sortedTurns[0])
    }
    return { speaker: best.speaker, startMs, endMs, text: seg.text }
  })
}

export function runLocalDiarization(wavBytes, { binary = 'sherpa-onnx-offline-speaker-diarization', signal = null, timeoutMs = 300000 } = {}) {
  return new Promise((resolve) => {
    if (!hasLocalDiarizationModels()) { resolve({ ok: false, reason: 'model-missing', hint: DIARIZATION_HINT }); return }
    const paths = localDiarizationModelPaths()
    const work = mkdtemp(path.join(os.tmpdir(), 'dsh-voice-diar-')).then(async (dir) => {
      const file = path.join(dir, 'audio.wav')
      await writeFile(file, Buffer.from(wavBytes), { mode: 0o600 })
      return { dir, file }
    }).catch(() => null)
    if (signal?.aborted) { resolve({ ok: false, reason: 'aborted', hint: 'local diarization aborted' }); return }
    work.then((w) => {
      if (!w) { resolve({ ok: false, reason: 'temp-failed', hint: 'local diarization temp file failed' }); return }
      const cleanup = () => rm(w.dir, { recursive: true, force: true }).catch(() => 0)
      const args = [
        `--segmentation-model=${paths.segmentation}`,
        `--embedding-model=${paths.embedding}`,
        `--threshold=0.5`,
        w.file,
      ]
      const proc = spawn(binary, args, { windowsHide: true })
      const out = []
      const err = []
      let settled = false
      const finish = (value) => {
        if (settled) return
        settled = true
        if (timer) clearTimeout(timer)
        if (signal) signal.removeEventListener('abort', onAbort)
        cleanup().then(() => resolve(value))
      }
      const onAbort = () => {
        try { proc.kill('SIGKILL') } catch { /* already exited */ void 0 }
        finish({ ok: false, reason: 'aborted', hint: 'local diarization aborted' })
      }
      if (signal) signal.addEventListener('abort', onAbort, { once: true })
      const timer = setTimeout(() => {
        try { proc.kill('SIGKILL') } catch { /* already exited */ void 0 }
        finish({ ok: false, reason: 'timeout', hint: 'local diarization timed out' })
      }, Math.max(1000, Number(timeoutMs) || 300000))
      proc.stdout.on('data', (c) => out.push(c))
      proc.stderr.on('data', (c) => err.push(c))
      proc.on('error', () => finish({ ok: false, reason: 'unavailable', hint: 'local diarization binary is not available' }))
      proc.on('close', (code) => {
        const turns = parseDiarizationOutput(Buffer.concat(out).toString('utf8') + '\n' + Buffer.concat(err).toString('utf8'))
        if (code !== 0 || !turns.length) finish({ ok: false, reason: 'failed', hint: 'local diarization produced no speaker turns' })
        else finish({ ok: true, turns })
      })
    }).catch(() => resolve({ ok: false, reason: 'temp-failed', hint: 'local diarization temp file failed' }))
  })
}

export async function attachLocalDiarization({ bytes, mime, text, cfg = {}, signal = null }) {
  if (!hasLocalDiarizationModels()) return { diarized: false, hint: DIARIZATION_HINT }
  let wavBytes = Buffer.from(bytes)
  if (mime !== 'audio/wav') {
    try {
      wavBytes = await toWav16k(wavBytes, cfg.ffmpegBin || 'ffmpeg', signal, { maxDurationSec: Number(cfg.maxAudioDurationSec) || 7200 })
    } catch {
      return { diarized: false, hint: 'local diarization could not decode audio' }
    }
  }
  const run = await runLocalDiarization(wavBytes, { binary: cfg.localDiarizationBin || 'sherpa-onnx-offline-speaker-diarization', signal })
  if (!run.ok) return { diarized: false, hint: run.hint }
  const segments = alignDiarizationSegments([{ speaker: '', startMs: 0, endMs: 0, text: String(text || '') }], run.turns)
  return segments.length ? { diarized: true, segments } : { diarized: false, hint: DIARIZATION_HINT }
}
