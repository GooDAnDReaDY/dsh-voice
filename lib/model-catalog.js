// Local ASR model catalog with pinned SHA-256 checksums.
import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, existsSync, readdirSync, statSync, unlinkSync, renameSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import path from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'

const HF_WHISPER = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main'

export const MODEL_CATALOG = [
  {
    id: 'sensevoice',
    label: 'SenseVoice-Small (sherpa-onnx)',
    kind: 'sensevoice',
    dir: 'sensevoice',
    archive: 'sensevoice.tar.bz2',
    url: 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17.tar.bz2',
    mirrorUrl: 'https://huggingface.co/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17/resolve/main/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17.tar.bz2',
    sha256: 'f6b2a72ebcb1ac7a764d4cfccd886e6bcb2a95c4657c2199d0ba95ed4b9ea71a',
    expectedBytes: 163000000,
    configKey: 'sensevoiceModel',
  },
  {
    id: 'whisper-turbo',
    label: 'Whisper Large-v3-Turbo (sherpa-onnx)',
    kind: 'whisper-turbo',
    dir: 'whisper-turbo',
    archive: 'whisper-turbo.tar.bz2',
    url: 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-whisper-turbo.tar.bz2',
    mirrorUrl: 'https://huggingface.co/csukuangfj/sherpa-onnx-whisper-turbo/resolve/main/sherpa-onnx-whisper-turbo.tar.bz2',
    sha256: 'b11acbbcd660b44a8e0df33724feb5aaa709cf65668f2823d59f656312544f22',
    expectedBytes: 800000000,
    configKey: 'sensevoiceModel',
  },
  {
    id: 'diarization-segmentation',
    label: 'sherpa-onnx pyannote segmentation 3.0 (diarization)',
    kind: 'diarization',
    dir: 'diarization-segmentation',
    archive: 'sherpa-onnx-pyannote-segmentation-3-0.tar.bz2',
    url: 'https://github.com/k2-fsa/sherpa-onnx/releases/download/speaker-segmentation-models/sherpa-onnx-pyannote-segmentation-3-0.tar.bz2',
    mirrorUrl: 'https://github.com/k2-fsa/sherpa-onnx/releases/download/speaker-segmentation-models/sherpa-onnx-pyannote-segmentation-3-0.tar.bz2',
    sha256: '24615ee884c897d9d2ba09bb4d30da6bb1b15e685065962db5b02e76e4996488',
    expectedBytes: 6958444,
    configKey: '',
  },
  {
    id: 'diarization-embedding',
    label: '3D-Speaker CAM++ speaker embedding (diarization)',
    kind: 'diarization',
    dir: 'diarization-embedding',
    file: '3dspeaker_speech_campplus_sv_zh-cn_16k-common.onnx',
    url: 'https://github.com/k2-fsa/sherpa-onnx/releases/download/speaker-recongition-models/3dspeaker_speech_campplus_sv_zh-cn_16k-common.onnx',
    mirrorUrl: 'https://github.com/k2-fsa/sherpa-onnx/releases/download/speaker-recongition-models/3dspeaker_speech_campplus_sv_zh-cn_16k-common.onnx',
    sha256: 'e6af4d4c444f3dab01d991bb9b7d5af98eb979e329f6c8880a19d5553561ed25',
    expectedBytes: 28281139,
    configKey: '',
  },
  {
    id: 'whisper-tiny',
    label: 'whisper.cpp tiny (77 MB)',
    kind: 'whisper.cpp',
    dir: 'whisper.cpp',
    file: 'ggml-tiny.bin',
    url: `${HF_WHISPER}/ggml-tiny.bin`,
    mirrorUrl: `${HF_WHISPER}/ggml-tiny.bin`,
    sha256: 'be07e048e1e599ad46341c8d2a135645097a538221678b7acdd1b1919c6e1b21',
    expectedBytes: 77691713,
    configKey: 'whisperModel',
  },
  {
    id: 'whisper-base',
    label: 'whisper.cpp base (148 MB)',
    kind: 'whisper.cpp',
    dir: 'whisper.cpp',
    file: 'ggml-base.bin',
    url: `${HF_WHISPER}/ggml-base.bin`,
    mirrorUrl: `${HF_WHISPER}/ggml-base.bin`,
    sha256: '60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe',
    expectedBytes: 147951465,
    configKey: 'whisperModel',
  },
  {
    id: 'whisper-small',
    label: 'whisper.cpp small (488 MB)',
    kind: 'whisper.cpp',
    dir: 'whisper.cpp',
    file: 'ggml-small.bin',
    url: `${HF_WHISPER}/ggml-small.bin`,
    mirrorUrl: `${HF_WHISPER}/ggml-small.bin`,
    sha256: '1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b',
    expectedBytes: 487601967,
    configKey: 'whisperModel',
  },
  {
    id: 'silero-vad-v5',
    label: 'Silero VAD v5 (ONNX)',
    kind: 'vad',
    dir: 'vad',
    file: 'silero_vad.onnx',
    url: 'https://github.com/snakers4/silero-vad/raw/v5.1.2/src/silero_vad/data/silero_vad.onnx',
    mirrorUrl: 'https://cdn.jsdelivr.net/gh/snakers4/silero-vad@v5.1.2/src/silero_vad/data/silero_vad.onnx',
    sha256: '2623a2953f6ff3d2c1e61740c6cdb7168133479b267dfef114a4a3cc5bdd788f',
    expectedBytes: 2327524,
    configKey: '',
    modelVersion: '5.1.2',
  },
  {
    id: 'rnnoise-wasm',
    label: 'RNNoise WASM (noise suppression)',
    kind: 'rnnoise',
    dir: 'rnnoise',
    file: 'rnnoise.wasm',
    url: 'https://cdn.jsdelivr.net/npm/simple-rnnoise-wasm@1.1.0/dist/rnnoise.wasm',
    mirrorUrl: 'https://unpkg.com/simple-rnnoise-wasm@1.1.0/dist/rnnoise.wasm',
    sha256: 'd35096e542660d140c5fca130c3789ee48baef124d186e69f536efcaf6c1cf94',
    expectedBytes: 125565,
    configKey: '',
    modelVersion: '1.1.0',
  },
  {
    id: 'onnxruntime-web-mjs',
    label: 'onnxruntime-web 1.20.1 runtime (ort.min.mjs)',
    kind: 'vad-runtime',
    dir: 'vad-runtime',
    file: 'ort.min.mjs',
    url: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort.min.mjs',
    mirrorUrl: 'https://unpkg.com/onnxruntime-web@1.20.1/dist/ort.min.mjs',
    sha256: '7eb964c1adb20e5c316733013659d2d0ef6b84d62f8a3cd77c0020ebf3b3c50e',
    expectedBytes: 446164,
    configKey: '',
    modelVersion: '1.20.1',
  },
  {
    id: 'onnxruntime-web-wasm-mjs',
    label: 'onnxruntime-web 1.20.1 WASM glue (ort-wasm-simd-threaded.mjs)',
    kind: 'vad-runtime',
    dir: 'vad-runtime',
    file: 'ort-wasm-simd-threaded.mjs',
    url: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort-wasm-simd-threaded.mjs',
    mirrorUrl: 'https://unpkg.com/onnxruntime-web@1.20.1/dist/ort-wasm-simd-threaded.mjs',
    sha256: '745eb7c0ce6f18a6aa521971b2877babc7ffb27eecb58ab3bc6e5ef4692672e8',
    expectedBytes: 24618,
    configKey: '',
    modelVersion: '1.20.1',
  },
  {
    id: 'onnxruntime-web-wasm',
    label: 'onnxruntime-web 1.20.1 WASM (ort-wasm-simd-threaded.wasm)',
    kind: 'vad-runtime',
    dir: 'vad-runtime',
    file: 'ort-wasm-simd-threaded.wasm',
    url: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort-wasm-simd-threaded.wasm',
    mirrorUrl: 'https://unpkg.com/onnxruntime-web@1.20.1/dist/ort-wasm-simd-threaded.wasm',
    sha256: '207d02be4591c156b0a98f024f3d58005b5b04c92274d759fb390338c63559ea',
    expectedBytes: 11246032,
    configKey: '',
    modelVersion: '1.20.1',
  },
]

const MODEL_RESOURCE_META = {
  sensevoice: { ramMb: 900, gpuBenefit: false },
  'whisper-turbo': { ramMb: 6144, gpuBenefit: true },
  'diarization-segmentation': { ramMb: 700, gpuBenefit: false },
  'diarization-embedding': { ramMb: 600, gpuBenefit: false },
  'whisper-tiny': { ramMb: 450, gpuBenefit: true },
  'whisper-base': { ramMb: 700, gpuBenefit: true },
  'whisper-small': { ramMb: 1400, gpuBenefit: true },
  'silero-vad-v5': { ramMb: 64, gpuBenefit: false },
  'rnnoise-wasm': { ramMb: 16, gpuBenefit: false },
  'onnxruntime-web-mjs': { ramMb: 64, gpuBenefit: false },
  'onnxruntime-web-wasm-mjs': { ramMb: 16, gpuBenefit: false },
  'onnxruntime-web-wasm': { ramMb: 64, gpuBenefit: false },
}
for (const entry of MODEL_CATALOG) {
  const meta = MODEL_RESOURCE_META[entry.id]
  if (!meta) continue
  entry.ramMb = meta.ramMb
  entry.gpuBenefit = meta.gpuBenefit
  entry.diskMb = Math.max(1, Math.ceil((Number(entry.expectedBytes) || 0) / 1024 / 1024))
}

export function getCatalogEntry(id) {
  return MODEL_CATALOG.find((entry) => entry.id === id) || null
}

export function modelsRoot() {
  const home = String(process.env.DSH_HOME || '').trim()
  if (home) return path.join(home, 'models')
  return path.join(homedir(), '.dsh', 'models')
}

export function modelDir(entry) {
  return path.join(modelsRoot(), entry.dir)
}

export function modelFilePath(entry) {
  return path.join(modelDir(entry), entry.file || entry.archive)
}

export function verifyFileSha256(filePath, expectedSha256) {
  if (!expectedSha256) return Promise.resolve(false)
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256')
    const stream = createReadStream(filePath)
    stream.on('data', (chunk) => hash.update(chunk))
    stream.on('end', () => {
      const digest = hash.digest('hex').toLowerCase()
      if (digest === String(expectedSha256).toLowerCase()) resolve(true)
      else reject(new Error(`SHA-256 verification failed: expected ${expectedSha256}, got ${digest}`))
    })
    stream.on('error', reject)
  })
}

export function directoryBytes(dir) {
  if (!dir || !existsSync(dir)) return 0
  let total = 0
  try {
    for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue
      const parent = entry.parentPath || entry.path || dir
      try { total += statSync(path.join(parent, entry.name)).size } catch { /* vanished */ void 0 }
    }
  } catch { /* unreadable directory */ void 0 }
  return total
}

// Whether an archive-based model was already extracted into its directory (#408).
// After install the archive is deleted, so existsSync(archive) is always false.
export function hasExtractedModel(entry) {
  if (!entry || !entry.archive) return false
  const dir = modelDir(entry)
  if (!existsSync(dir)) return false
  try {
    const names = []
    for (const item of readdirSync(dir, { recursive: true, withFileTypes: true })) {
      if (item.isFile()) names.push(item.name.toLowerCase())
    }
    if (entry.kind === 'sensevoice') {
      return names.some((n) => n === 'model.int8.onnx' || n === 'model.onnx')
    }
    if (entry.kind === 'whisper-turbo') {
      const encoder = names.some((n) => n.includes('encoder') && n.endsWith('.onnx'))
      const decoder = names.some((n) => n.includes('decoder') && n.endsWith('.onnx'))
      return encoder && decoder
    }
    if (entry.kind === 'diarization') {
      return names.some((n) => n === 'model.int8.onnx' || n === 'model.onnx')
    }
  } catch { /* unreadable directory */ void 0 }
  return false
}

export function catalogStatus(cfg = {}) {
  const items = MODEL_CATALOG.map((entry) => {
    const file = modelFilePath(entry)
    const installed = entry.archive ? hasExtractedModel(entry) : existsSync(file)
    const bytes = installed ? (entry.archive ? directoryBytes(modelDir(entry)) : statSync(file).size) : 0
    const assetKind = ['diarization', 'vad', 'vad-runtime', 'rnnoise'].includes(entry.kind)
    const configured = assetKind
      ? ''
      : (entry.configKey === 'sensevoiceModel'
        ? String(cfg.sensevoiceModel || '')
        : String(cfg.whisperModel || ''))
    const resolvedConfigured = configured ? path.resolve(configured) : ''
    const dirPrefix = path.resolve(modelDir(entry)) + path.sep
    const active = installed && (
      assetKind ||
      resolvedConfigured === path.resolve(file) ||
      (entry.archive && resolvedConfigured.startsWith(dirPrefix))
    )
    return {
      id: entry.id,
      label: entry.label,
      kind: entry.kind,
      installed,
      active,
      bytes,
      expectedBytes: entry.expectedBytes,
      sha256Pinned: Boolean(entry.sha256),
      version: 1,
      modelVersion: entry.modelVersion || '',
      ramMb: entry.ramMb || 0,
      diskMb: entry.diskMb || 0,
      gpuBenefit: entry.gpuBenefit === true,
    }
  })
  return { modelsRoot: '~/.dsh/models', diskUsage: directoryBytes(modelsRoot()), items }
}

/**
 * Resumable download into `<dest>.part`, verified by the caller.
 * Reuses a partial file with an HTTP Range request when the server supports it.
 */
export async function downloadResumable(url, destPath, options = {}) {
  const fetchImpl = options.fetchImpl || fetch
  const partPath = `${destPath}.part`
  const onProgress = typeof options.onProgress === 'function' ? options.onProgress : () => {}
  let start = 0
  if (existsSync(partPath)) {
    try { start = statSync(partPath).size } catch { /* unreadable partial file: restart from 0 */ start = 0 }
  }
  const maxBytes = Number(options.maxBytes) > 0 ? Number(options.maxBytes) : 0
  if (maxBytes > 0 && start > maxBytes) start = 0
  const headers = start > 0 ? { Range: `bytes=${start}-` } : {}
  const res = await fetchImpl(url, {
    headers,
    signal: AbortSignal.timeout(options.timeoutMs || 10 * 60_000),
  })
  if (!res.ok) throw new Error(`Download failed with HTTP ${res.status}`)
  if (!res.body) throw new Error('Download failed with an empty body')

  let offset = start
  if (start > 0 && res.status !== 206) {
    offset = 0
    try { unlinkSync(partPath) } catch { /* nothing to remove */ void 0 }
  }

  const totalBytes = Number(res.headers.get('content-length')) || 0
  let received = 0
  const progress = new Transform({
    transform(chunk, _enc, cb) {
      received += chunk.length
      const absolute = offset + received
      if (maxBytes > 0 && absolute > maxBytes) {
        cb(new Error(`Download exceeds expected size (${absolute} > ${maxBytes} bytes)`))
        return
      }
      const pct = totalBytes > 0 ? Math.min(95, Math.round((absolute / (offset + totalBytes)) * 90)) : 50
      onProgress(pct, `downloading (${Math.round(absolute / 1024 / 1024)} MB)`)
      cb(null, chunk)
    },
  })

  await mkdir(path.dirname(destPath), { recursive: true })
  await pipeline(
    Readable.fromWeb(res.body),
    progress,
    createWriteStream(partPath, { flags: offset > 0 ? 'a' : 'w' }),
  )
  renameSync(partPath, destPath)
  return { bytes: offset + received, resumedFrom: offset }
}
