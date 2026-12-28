// Convert arbitrary audio to 16 kHz mono WAV.
//
// Local whisper.cpp accepts WAV only: browser webm/opus gets "Invalid
// request". Cloud providers accept webm as-is, so conversion is only needed
// for the local leg of the chain.

import { spawn } from 'node:child_process'

/**
 * @param bytes {Buffer|Uint8Array} source audio in any container
 * @param ffmpegBin {string} ffmpeg binary path
 * @returns {Promise<Buffer>} 16 kHz mono WAV
 */
export function toWav16k(bytes, ffmpegBin = 'ffmpeg', signal = null, options = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('ffmpeg conversion aborted before start'))
      return
    }
    const args = [
      '-hide_banner', '-loglevel', 'error',
      '-i', 'pipe:0',
      '-vn', '-ar', '16000', '-ac', '1',
    ]
    if (Number(options.maxDurationSec) > 0) args.push('-t', String(Math.max(1, Number(options.maxDurationSec))))
    if (options.normalize) args.push('-af', 'loudnorm=I=-16:TP=-1.5:LRA=11')
    args.push('-f', 'wav', 'pipe:1')
    const proc = spawn(ffmpegBin, args, {
      windowsHide: true,
    })
    const out = []
    const err = []
    let done = false

    const timeout = setTimeout(() => {
      cleanup()
      try { proc.kill('SIGKILL') } catch { /* process already exited */ void 0 }
      reject(new Error('ffmpeg conversion timed out after 30s'))
    }, Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : 30000)

    const onAbort = () => {
      cleanup()
      try { proc.kill('SIGKILL') } catch { /* process already exited */ void 0 }
      reject(new Error('ffmpeg conversion aborted'))
    }

    if (signal) signal.addEventListener('abort', onAbort, { once: true })

    function cleanup() {
      if (done) return
      done = true
      clearTimeout(timeout)
      if (signal) signal.removeEventListener('abort', onAbort)
    }

    proc.stdout.on('data', (c) => out.push(c))
    proc.stderr.on('data', (c) => err.push(c))
    proc.on('error', (e) => {
      cleanup()
      reject(new Error(`ffmpeg unavailable: ${e.message}`))
    })
    proc.on('close', (code) => {
      cleanup()
      if (code !== 0) {
        const detail = Buffer.concat(err).toString('utf8')
        if (/does not contain any stream|matches no streams|Output file #0 does not contain any stream|Stream map .* matches no streams/i.test(detail)) {
          const e = new Error('NO_AUDIO_STREAM: no audio stream in input')
          e.code = 'NO_AUDIO_STREAM'
          reject(e)
          return
        }
        reject(new Error(`ffmpeg exit ${code}: ${detail.slice(0, 200)}`))
        return
      }
      const wav = Buffer.concat(out)
      if (wav.length < 64) { reject(new Error('ffmpeg produced empty output')); return }
      resolve(wav)
    })
    proc.stdin.on('error', () => { /* ffmpeg closed stdin early — the exit code tells the story */ })
    proc.stdin.end(Buffer.from(bytes))
  })
}

/**
 * Convert arbitrary audio to raw PCM16 mono at the requested sample rate.
 * Used by the OpenAI Realtime adapter, which requires PCM16 chunks (#488).
 */
export function toPcm16(bytes, ffmpegBin = 'ffmpeg', signal = null, options = {}) {
  const rate = Math.max(8000, Math.min(48000, Math.floor(Number(options.rate) || 24000)))
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(new Error('ffmpeg pcm conversion aborted before start')); return }
    const args = [
      '-hide_banner', '-loglevel', 'error',
      '-i', 'pipe:0',
      '-vn', '-ar', String(rate), '-ac', '1', '-f', 's16le', 'pipe:1',
    ]
    const proc = spawn(ffmpegBin, args, { windowsHide: true })
    const out = []
    const err = []
    let done = false
    const timeout = setTimeout(() => {
      cleanup(); try { proc.kill('SIGKILL') } catch { /* already exited */ void 0 }
      reject(new Error('ffmpeg pcm conversion timed out'))
    }, Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : 30000)
    const onAbort = () => {
      cleanup(); try { proc.kill('SIGKILL') } catch { /* already exited */ void 0 }
      reject(new Error('ffmpeg pcm conversion aborted'))
    }
    function cleanup() {
      if (done) return
      done = true
      clearTimeout(timeout)
      if (signal) signal.removeEventListener('abort', onAbort)
    }
    if (signal) signal.addEventListener('abort', onAbort, { once: true })
    proc.stdout.on('data', (c) => out.push(c))
    proc.stderr.on('data', (c) => err.push(c))
    proc.on('error', (e) => { cleanup(); reject(new Error(`ffmpeg unavailable: ${e.message}`)) })
    proc.on('close', (code) => {
      cleanup()
      const pcm = Buffer.concat(out)
      if (code !== 0 || pcm.length < 2) {
        reject(new Error(`ffmpeg pcm conversion failed (${code}): ${Buffer.concat(err).toString('utf8').slice(0, 160)}`))
        return
      }
      resolve(pcm)
    })
    proc.stdin.on('error', () => { /* ffmpeg closed stdin early */ })
    proc.stdin.end(Buffer.from(bytes))
  })
}

/**
 * Generate a synthetic PCM 16-bit mono WAV buffer (silence).
 * Used for express hardware benchmarking and latency profiling without external files.
 * @param {number} durationSeconds
 * @param {number} sampleRate
 * @returns {Buffer}
 */
export function createSyntheticWav(durationSeconds = 1.0, sampleRate = 16000) {
  const numSamples = Math.max(1, Math.floor(durationSeconds * sampleRate))
  const dataSize = numSamples * 2
  const buf = Buffer.alloc(44 + dataSize)
  buf.write('RIFF', 0)
  buf.writeUInt32LE(36 + dataSize, 4)
  buf.write('WAVE', 8)
  buf.write('fmt ', 12)
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20) // PCM format
  buf.writeUInt16LE(1, 22) // Mono
  buf.writeUInt32LE(sampleRate, 24)
  buf.writeUInt32LE(sampleRate * 2, 28) // Byte rate
  buf.writeUInt16LE(2, 32) // Block align
  buf.writeUInt16LE(16, 34) // 16-bit
  buf.write('data', 36)
  buf.writeUInt32LE(dataSize, 40)
  return buf
}
