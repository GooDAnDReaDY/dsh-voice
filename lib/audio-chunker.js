// Long-audio chunking with ffmpeg silencedetect and timestamp re-offsetting (#480).
import { spawn } from 'node:child_process'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { toWav16k } from './wav.js'
import { isVideoMime } from './audio-guard.js'

const DEFAULT_CHUNK_SEC = 600
const MAX_AUDIO_SEC = 7200
const LARGE_BYTES = 20 * 1024 * 1024
const SILENCE_WINDOW_SEC = 15

export function wavDurationSec(buffer) {
  try {
    if (!Buffer.isBuffer(buffer) || buffer.length < 44) return 0
    if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') return 0
    let offset = 12
    let byteRate = 0
    let dataSize = 0
    while (offset + 8 <= buffer.length) {
      const id = buffer.toString('ascii', offset, offset + 4)
      const size = buffer.readUInt32LE(offset + 4)
      if (id === 'fmt ' && offset + 20 <= buffer.length) byteRate = buffer.readUInt32LE(offset + 16)
      if (id === 'data') { dataSize = Math.min(size, buffer.length - offset - 8); break }
      offset += 8 + size + (size % 2)
      if (size <= 0) break
    }
    if (byteRate > 0 && dataSize > 0) return dataSize / byteRate
  } catch { /* malformed wav header */ void 0 }
  return 0
}

export function parseFfmpegInfo(stderr) {
  const text = String(stderr || '')
  let durationSec = 0
  const dur = text.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/)
  if (dur) durationSec = Number(dur[1]) * 3600 + Number(dur[2]) * 60 + Number(dur[3])
  const silences = []
  const starts = [...text.matchAll(/silence_start:\s*([\d.]+)/g)].map((m) => Number(m[1]))
  const ends = [...text.matchAll(/silence_end:\s*([\d.]+)/g)].map((m) => Number(m[1]))
  for (let i = 0; i < starts.length; i += 1) {
    const end = Number.isFinite(ends[i]) ? ends[i] : (durationSec > starts[i] ? durationSec : starts[i])
    if (Number.isFinite(starts[i]) && end >= starts[i]) silences.push({ start: starts[i], end })
  }
  return { durationSec, silences }
}

export function planChunkBoundaries(durationSec, { chunkDurationSec = DEFAULT_CHUNK_SEC, windowSec = SILENCE_WINDOW_SEC, silences = [] } = {}) {
  const duration = Math.max(0, Number(durationSec) || 0)
  const chunk = Math.max(10, Number(chunkDurationSec) || DEFAULT_CHUNK_SEC)
  const window = Math.max(1, Number(windowSec) || SILENCE_WINDOW_SEC)
  if (duration <= 0) return []
  const plan = []
  let start = 0
  let guard = 0
  while (start < duration && guard < 256) {
    guard += 1
    const target = Math.min(duration, start + chunk)
    if (target >= duration - 0.1) {
      plan.push({ startSec: start, endSec: duration, offsetMs: Math.round(start * 1000), durationMs: Math.round((duration - start) * 1000) })
      break
    }
    let cut = target
    let bestDist = Infinity
    for (const sil of silences || []) {
      const mid = (Number(sil.start) + Number(sil.end)) / 2
      if (!Number.isFinite(mid) || mid <= start + 1 || mid >= duration - 0.5) continue
      if (Math.abs(mid - target) <= window && Math.abs(mid - target) < bestDist) {
        bestDist = Math.abs(mid - target)
        cut = mid
      }
    }
    cut = Math.min(duration, Math.max(start + 1, cut))
    plan.push({ startSec: start, endSec: cut, offsetMs: Math.round(start * 1000), durationMs: Math.round((cut - start) * 1000) })
    start = cut
  }
  return plan
}

function runProcess(bin, args, { signal, timeoutMs = 120000, input = null } = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(new Error('audio chunking aborted before start')); return }
    const proc = spawn(bin, args, { windowsHide: true })
    const out = []
    const err = []
    let done = false
    let timer = null
    const finish = (fn, value) => {
      if (done) return
      done = true
      if (timer) clearTimeout(timer)
      if (signal) signal.removeEventListener('abort', onAbort)
      fn(value)
    }
    const onAbort = () => {
      try { proc.kill('SIGKILL') } catch { /* already exited */ void 0 }
      finish(reject, new Error('audio chunking aborted'))
    }
    if (signal) signal.addEventListener('abort', onAbort, { once: true })
    if (timeoutMs > 0) {
      timer = setTimeout(() => {
        try { proc.kill('SIGKILL') } catch { /* already exited */ void 0 }
        finish(reject, new Error(`ffmpeg timed out after ${timeoutMs}ms`))
      }, timeoutMs)
    }
    proc.stdout.on('data', (c) => out.push(c))
    proc.stderr.on('data', (c) => { if (err.length < 100) err.push(c) })
    proc.on('error', (e) => finish(reject, new Error(`ffmpeg unavailable: ${e.message}`)))
    proc.on('close', (code) => finish(resolve, { code, stdout: Buffer.concat(out), stderr: Buffer.concat(err).toString('utf8') }))
    if (input != null) {
      proc.stdin.on('error', () => { /* ffmpeg closed stdin early */ })
      proc.stdin.end(Buffer.from(input))
    } else {
      proc.stdin.end()
    }
  })
}

export async function splitAudioBySilence(bytes, mime, {
  ffmpegBin = 'ffmpeg',
  chunkDurationSec = DEFAULT_CHUNK_SEC,
  maxAudioDurationSec = MAX_AUDIO_SEC,
  windowSec = SILENCE_WINDOW_SEC,
  signal = null,
  timeoutMs = 120000,
} = {}) {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'dsh-voice-chunks-'))
  const inputPath = path.join(tempDir, 'input.audio')
  try {
    await writeFile(inputPath, Buffer.from(bytes), { mode: 0o600 })
    let durationSec = wavDurationSec(Buffer.from(bytes))
    let silences = []
    try {
      const probe = await runProcess(ffmpegBin, [
        '-hide_banner', '-i', inputPath, '-af', 'silencedetect=noise=-35dB:d=0.4', '-f', 'null', '-',
      ], { signal, timeoutMs })
      const info = parseFfmpegInfo(probe.stderr)
      if (info.durationSec > 0) durationSec = info.durationSec
      silences = info.silences
    } catch (err) {
      if (signal?.aborted) throw err
      if (!durationSec) throw err
    }
    const maxSec = Math.max(1, Number(maxAudioDurationSec) || MAX_AUDIO_SEC)
    const effectiveDuration = Math.min(durationSec || 0, maxSec)
    if (effectiveDuration <= 0) throw new Error('audio duration unavailable')
    const plan = planChunkBoundaries(effectiveDuration, { chunkDurationSec, windowSec, silences })
    const chunks = []
    for (const part of plan) {
      if (signal?.aborted) throw new Error('audio chunking aborted')
      const duration = Math.max(0.05, part.endSec - part.startSec)
      const res = await runProcess(ffmpegBin, [
        '-hide_banner', '-loglevel', 'error',
        '-ss', String(part.startSec), '-t', String(duration), '-i', inputPath,
        '-vn', '-ac', '1', '-ar', '16000', '-f', 'wav', 'pipe:1',
      ], { signal, timeoutMs })
      if (res.code !== 0 || res.stdout.length < 64) throw new Error(`ffmpeg chunk ${chunks.length + 1} failed: ${res.stderr.slice(0, 160)}`)
      const actualDuration = wavDurationSec(res.stdout)
      chunks.push({
        bytes: res.stdout,
        mime: 'audio/wav',
        offsetMs: part.offsetMs,
        durationMs: Math.round((actualDuration > 0 ? actualDuration : duration) * 1000),
        index: chunks.length,
      })
    }
    return { chunks, durationSec: effectiveDuration, cleaned: true }
  } finally {
    await rm(tempDir, { recursive: true, force: true })
  }
}

export function shouldChunkAudio(bytes, mime, cfg = {}) {
  const chunkSec = Number(cfg.chunkDurationSec) || DEFAULT_CHUNK_SEC
  if (chunkSec <= 0) return false
  if (isVideoMime(mime)) return true
  if (bytes && bytes.length > LARGE_BYTES) return true
  const maxSec = Math.max(1, Number(cfg.maxAudioDurationSec) || MAX_AUDIO_SEC)
  if (mime === 'audio/wav') {
    const dur = wavDurationSec(Buffer.from(bytes || []))
    if (dur > chunkSec || dur > maxSec) return true
  }
  return false
}

export async function transcribeMedia({ transcribe, modeCfg, bytes, mime, cfg = {}, signal = null, contextWords, options = {} }) {
  let audioBytes = bytes
  let audioMime = mime
  let videoExtracted = false
  if (isVideoMime(mime)) {
    if (cfg.allowVideoExtraction === false) {
      const err = new Error('video extraction is disabled')
      err.code = 'VIDEO_EXTRACTION_DISABLED'
      throw err
    }
    audioBytes = await toWav16k(bytes, cfg.ffmpegBin || 'ffmpeg', signal, {
      maxDurationSec: Number(cfg.maxAudioDurationSec) || MAX_AUDIO_SEC,
      normalize: cfg.audioNormalize !== false,
    })
    audioMime = 'audio/wav'
    videoExtracted = true
  }
  if (!shouldChunkAudio(audioBytes, audioMime, cfg)) {
    const res = await transcribe(modeCfg, audioBytes, audioMime, signal, contextWords, options)
    return { ...res, chunksCount: res.chunksCount || 1, ...(videoExtracted ? { videoExtracted: true } : {}) }
  }
  const split = await splitAudioBySilence(audioBytes, audioMime, {
    ffmpegBin: cfg.ffmpegBin || 'ffmpeg',
    chunkDurationSec: Number(cfg.chunkDurationSec) || DEFAULT_CHUNK_SEC,
    maxAudioDurationSec: Number(cfg.maxAudioDurationSec) || MAX_AUDIO_SEC,
    signal,
  })
  const results = []
  for (const chunk of split.chunks) {
    if (signal?.aborted) throw new Error('transcription aborted')
    results.push(await transcribe(modeCfg, chunk.bytes, chunk.mime, signal, contextWords, options))
  }
  return mergeChunkedResults(results, split.chunks, videoExtracted)
}

export function mergeChunkedResults(results, chunks, videoExtracted = false) {
  const texts = []
  const segments = []
  const words = []
  let provider = ''
  let tookMs = 0
  let diarized = false
  let diarizationHint = ''
  let last = null
  let haveResult = false
  let allTranslated = true
  for (let idx = 0; idx < results.length; idx += 1) {
    const res = results[idx]
    const chunk = chunks[idx] || { offsetMs: 0, durationMs: 0 }
    last = res
    if (res) {
      haveResult = true
      if (res.translated !== true) allTranslated = false
    }
    if (res && Array.isArray(res.words)) {
      const offsetSec = (Number(chunk.offsetMs) || 0) / 1000
      for (const w of res.words) {
        if (!w || typeof w !== 'object') continue
        const copy = { ...w }
        if (typeof copy.start === 'number') copy.start = Math.round((copy.start + offsetSec) * 1000) / 1000
        if (typeof copy.end === 'number') copy.end = Math.round((copy.end + offsetSec) * 1000) / 1000
        words.push(copy)
      }
    }
    if (res && res.text) texts.push(String(res.text).trim())
    provider = (res && res.provider) || provider
    tookMs += Number(res && res.tookMs) || 0
    if (res && res.diarized) diarized = true
    if (res && res.diarizationHint) diarizationHint = res.diarizationHint
    if (res && Array.isArray(res.segments)) {
      for (const seg of res.segments) {
        if (!seg || typeof seg !== 'object') continue
        segments.push({
          ...seg,
          startMs: Math.max(0, Math.round(Number(seg.startMs) || 0) + (Number(chunk.offsetMs) || 0)),
          endMs: Math.max(0, Math.round(Number(seg.endMs) || 0) + (Number(chunk.offsetMs) || 0)),
        })
      }
    }
  }
  const merged = {
    ...(last || {}),
    text: texts.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim(),
    provider: provider || (last && last.provider) || '',
    tookMs,
    ...(segments.length ? { segments } : {}),
    diarized,
    ...(diarizationHint ? { diarizationHint } : {}),
    chunksCount: chunks.length,
    chunks: chunks.map((c) => ({ offsetMs: c.offsetMs, durationMs: c.durationMs })),
    ...(videoExtracted ? { videoExtracted: true } : {}),
  }
  if (words.length) merged.words = words
  else delete merged.words
  if (haveResult && allTranslated) {
    merged.translated = true
    if (last && last.translateTo) merged.translateTo = last.translateTo
  } else {
    delete merged.translated
    delete merged.translateTo
  }
  return merged
}
