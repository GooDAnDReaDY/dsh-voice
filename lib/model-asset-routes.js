// Read-only model asset routes for Silero VAD, ONNX Runtime and RNNoise (#478, #490).
import { createReadStream, existsSync, statSync } from 'node:fs'
import { writeJson, writeMethodNotAllowed, isTrustedCaller } from './http-util.js'
import { getCatalogEntry, modelFilePath } from './model-catalog.js'

const VAD_RUNTIME_ROUTES = {
  'ort.min.mjs': { id: 'onnxruntime-web-mjs', contentType: 'text/javascript; charset=utf-8' },
  'ort-wasm-simd-threaded.mjs': { id: 'onnxruntime-web-wasm-mjs', contentType: 'text/javascript; charset=utf-8' },
  'ort-wasm-simd-threaded.wasm': { id: 'onnxruntime-web-wasm', contentType: 'application/wasm' },
}

export function modelAssetExists(id) {
  const entry = getCatalogEntry(id)
  if (!entry) return false
  const file = modelFilePath(entry)
  return Boolean(file && existsSync(file))
}

export function getVadAssetStatus() {
  return {
    localModelInstalled: modelAssetExists('silero-vad-v5'),
    localRuntimeInstalled: Object.values(VAD_RUNTIME_ROUTES).every((route) => modelAssetExists(route.id)),
  }
}

function serveModelAsset(res, id, contentType) {
  const entry = getCatalogEntry(id)
  const file = entry ? modelFilePath(entry) : ''
  if (!file || !existsSync(file)) {
    writeJson(res, 404, { ok: false, error: { code: 'model-missing', message: 'model file is not installed' } })
    return
  }
  let size = 0
  try { size = statSync(file).size } catch { /* file vanished between exists and stat */ void 0 }
  if (typeof res.writeHead === 'function') {
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': String(size),
      'Cache-Control': 'private, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
    })
  }
  const stream = createReadStream(file)
  stream.on('error', () => { try { if (typeof res.destroy === 'function') res.destroy() } catch { /* already closed */ void 0 } })
  stream.pipe(res)
}

export function registerModelAssetRoutes(ctx, deps = {}) {
  const live = typeof deps.live === 'function' ? deps.live : () => ({})
  const registerAsset = (path, id, contentType, label) => {
    ctx.effect(() => ctx.webServer.register({
      kind: 'exact',
      path,
      handler: async (req, res) => {
        if (req.method !== 'GET') { writeMethodNotAllowed(res, 'GET', { ok: false, error: { code: 'method', message: 'GET only' } }); return }
        if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
        serveModelAsset(res, id, contentType)
      },
    }), label)
  }
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/dsh-voice/vad/status',
    handler: async (req, res) => {
      if (req.method !== 'GET') { writeMethodNotAllowed(res, 'GET', { ok: false, error: { code: 'method', message: 'GET only' } }); return }
      if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: 'forbidden' }); return }
      const { localModelInstalled, localRuntimeInstalled } = getVadAssetStatus()
      writeJson(res, 200, {
        ok: true, engine: 'client-selectable', defaultEngine: 'silero-onnx', fallback: 'heuristic-rms-zcr',
        availableEngines: ['silero-onnx', 'heuristic', 'amplitude'], sampleRate: 16000, frameSamples: 512,
        modelUrl: String(live().vadModelUrl || ''), localModelInstalled, modelVersion: '5.1.2',
        recommendedEngine: localModelInstalled ? 'silero-onnx' : 'heuristic',
        localModelUrl: '/dsh-voice/vad/model', localRuntimeInstalled,
      })
    },
  }), 'dsh-voice: /dsh-voice/vad/status route')
  registerAsset('/dsh-voice/vad/model', 'silero-vad-v5', 'application/octet-stream', 'dsh-voice: /dsh-voice/vad/model route')
  for (const [name, route] of Object.entries(VAD_RUNTIME_ROUTES)) {
    registerAsset('/dsh-voice/vad/runtime/' + name, route.id, route.contentType, 'dsh-voice: /dsh-voice/vad/runtime/' + name + ' route')
  }
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/dsh-voice/rnnoise/status',
    handler: async (req, res) => {
      if (req.method !== 'GET') { writeMethodNotAllowed(res, 'GET', { ok: false, error: { code: 'method', message: 'GET only' } }); return }
      if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
      const entry = getCatalogEntry('rnnoise-wasm')
      writeJson(res, 200, {
        ok: true,
        installed: modelAssetExists('rnnoise-wasm'),
        wasmUrl: '/dsh-voice/rnnoise/wasm',
        version: entry && entry.modelVersion ? entry.modelVersion : '',
        sha256: entry ? entry.sha256 : '',
      })
    },
  }), 'dsh-voice: /dsh-voice/rnnoise/status route')
  registerAsset('/dsh-voice/rnnoise/wasm', 'rnnoise-wasm', 'application/wasm', 'dsh-voice: /dsh-voice/rnnoise/wasm route')
}