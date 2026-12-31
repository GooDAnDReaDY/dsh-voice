// lib/sensevoice-installer.js — 1-Click installer for SenseVoice-Small & Whisper Large-v3-Turbo
// Downloads pre-quantized ONNX models and configures autostart on the host via sherpa-onnx.

import { bestEffort } from './best-effort.js'
import { shellQuote } from './shell-quote.js'
import { existsSync, readdirSync, unlinkSync } from 'node:fs'
import { mkdir, unlink } from 'node:fs/promises'
import { homedir } from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { writeJson, isTrustedCaller, readJsonObject, writeMethodNotAllowed } from './http-util.js'
import {
  getCatalogEntry,
  modelDir,
  modelFilePath,
  catalogStatus,
  downloadResumable,
  verifyFileSha256,
} from './model-catalog.js'
import { defaultHardwareAdvisor, hardwareSummary } from './hardware-advisor.js'

let installerState = {
  installing: false,
  progress: 0,
  step: 'idle',
  error: null,
  modelPath: '',
  modelType: 'sensevoice',
}

export function getDefaultModelDir(type = 'sensevoice') {
  const norm = String(type || '').toLowerCase()
  if (norm.includes('whisper') || norm.includes('turbo')) {
    return path.join(homedir(), '.dsh', 'models', 'whisper-turbo')
  }
  return path.join(homedir(), '.dsh', 'models', 'sensevoice')
}

export function findWhisperFiles(dir) {
  if (!dir || !existsSync(dir)) return null
  try {
    const entries = readdirSync(dir, { recursive: true, withFileTypes: true })
    let encoder = null
    let decoder = null
    let tokens = null
    for (const entry of entries) {
      if (!entry.isFile()) continue
      const name = entry.name.toLowerCase()
      const parent = entry.parentPath || (entry.path ? entry.path : dir)
      const fullPath = path.join(parent, entry.name)

      if (name.includes('encoder') && name.endsWith('.onnx')) {
        if (!encoder || name.includes('int8')) encoder = fullPath
      } else if (name.includes('decoder') && name.endsWith('.onnx')) {
        if (!decoder || name.includes('int8')) decoder = fullPath
      } else if (name.endsWith('tokens.txt') || (name.includes('tokens') && name.endsWith('.txt'))) {
        tokens = fullPath
      }
    }
    if (encoder && decoder) {
      return { encoder, decoder, tokens }
    }
  } catch { /* directory read failed */ void 0 }
  return null
}

export function findModelFile(dir) {
  if (!dir || !existsSync(dir)) return null
  try {
    const entries = readdirSync(dir, { recursive: true, withFileTypes: true })
    for (const entry of entries) {
      if (entry.isFile() && (entry.name === 'model.int8.onnx' || entry.name === 'model.onnx')) {
        const parent = entry.parentPath || (entry.path ? entry.path : dir)
        return path.join(parent, entry.name)
      }
    }
    const whisper = findWhisperFiles(dir)
    if (whisper) return whisper.encoder
  } catch { /* directory read failed */ void 0 }
  return null
}

export function redactModelPath(filePath) {
  if (!filePath) return ''
  const str = String(filePath).replace(/\\/g, '/')
  const idx = str.indexOf('.dsh/models/')
  if (idx !== -1) return '~/' + str.slice(idx)
  return path.basename(str)
}

/**
 * Strip absolute paths from a free-form message (#419): the home directory becomes
 * "~", every other absolute path token is reduced to its basename.
 * @param {unknown} text
 * @returns {string}
 */
export function redactTextPaths(text) {
  let out = String(text ?? '')
  const home = homedir()
  if (home) out = out.split(home).join('~')
  out = out.replace(/(^|[\s'"(=:,])((?:[A-Za-z]:)?[\\/][^\s'")\]|;,]*)/g, (match, lead, token) => {
    return lead + redactModelPath(token)
  })
  return out
}

export function findTokensFile(dir) {
  if (!dir || !existsSync(dir)) return null
  try {
    const entries = readdirSync(dir, { recursive: true, withFileTypes: true })
    for (const entry of entries) {
      if (entry.isFile() && (entry.name === 'tokens.txt' || entry.name === 'turbo-tokens.txt')) {
        const parent = entry.parentPath || (entry.path ? entry.path : dir)
        return path.join(parent, entry.name)
      }
    }
  } catch { /* directory read failed */ void 0 }
  return null
}

export async function getSensevoiceStatus(cfg, isAliveFn) {
  const customModel = cfg?.sensevoiceModel
  const customExists = Boolean(customModel && existsSync(customModel))
  const isWhisperCustom = customExists && (
    customModel.toLowerCase().includes('whisper') ||
    customModel.toLowerCase().includes('turbo') ||
    Boolean(findWhisperFiles(path.dirname(customModel)))
  )

  const svDir = getDefaultModelDir('sensevoice')
  const svFile = findModelFile(svDir)
  const turboDir = getDefaultModelDir('whisper-turbo')
  const turboFiles = findWhisperFiles(turboDir)

  let activeModelFile = null
  let activeTokensFile = null
  let activeModelType = 'sensevoice'

  if (customExists) {
    activeModelFile = customModel
    activeTokensFile = findTokensFile(path.dirname(customModel))
    activeModelType = isWhisperCustom ? 'whisper-turbo' : 'sensevoice'
  } else if (turboFiles) {
    activeModelFile = turboFiles.encoder
    activeTokensFile = turboFiles.tokens
    activeModelType = 'whisper-turbo'
  } else if (svFile) {
    activeModelFile = svFile
    activeTokensFile = findTokensFile(path.dirname(svFile))
    activeModelType = 'sensevoice'
  }

  const running = typeof isAliveFn === 'function' ? await isAliveFn() : false
  const installed = Boolean(activeModelFile && existsSync(activeModelFile))

  return {
    installed,
    running,
    modelType: activeModelType,
    modelPath: redactModelPath(activeModelFile),
    tokensPath: redactModelPath(activeTokensFile),
    path: installed ? `~/.dsh/models/${activeModelType}` : '',
    sensevoiceInstalled: Boolean(svFile),
    whisperTurboInstalled: Boolean(turboFiles),
    installing: installerState.installing,
    progress: installerState.progress,
    step: installerState.step,
    error: installerState.error,
  }
}

export function extractTarBz2(archivePath, targetDir, options = {}) {
  const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : 10 * 60_000
  return new Promise((resolve, reject) => {
    const child = spawn('tar', ['--no-same-owner', '-xjf', archivePath, '-C', targetDir], { windowsHide: true })
    let stderr = ''
    let settled = false
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      try { child.kill('SIGKILL') } catch { /* already exited */ void 0 }
      reject(new Error(`tar extraction timed out after ${timeoutMs} ms`))
    }, timeoutMs)
    if (timer && typeof timer.unref === 'function') timer.unref()
    const finish = (fn, arg) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      fn(arg)
    }
    child.stderr.on('data', (d) => {
      if (stderr.length < 2000) stderr += String(d).slice(0, 2000 - stderr.length)
    })
    child.on('close', (code) => {
      if (code === 0) finish(resolve)
      else finish(reject, new Error(`tar extraction failed with code ${code}: ${stderr}`))
    })
    child.on('error', (err) => finish(reject, err))
  })
}

function resolveInstalledFile(entry) {
  const dir = modelDir(entry)
  if (entry.kind === 'sensevoice') return findModelFile(dir)
  if (entry.kind === 'whisper-turbo') {
    const files = findWhisperFiles(dir)
    return files ? files.encoder : null
  }
  if (entry.kind === 'diarization') {
    const seg = findModelFile(dir)
    return seg || modelFilePath(entry)
  }
  return modelFilePath(entry)
}

export function removeCatalogModelFiles(id) {
  const entry = getCatalogEntry(id)
  if (!entry) throw new Error(`unknown model: ${id}`)
  const dir = modelDir(entry)
  if (!existsSync(dir)) return { ok: true, modelId: id, removed: 0 }
  let removed = 0
  const candidates = (entry.archive || entry.kind === 'whisper.cpp')
    ? (() => {
        const out = []
        try {
          for (const item of readdirSync(dir, { recursive: true, withFileTypes: true })) {
            if (!item.isFile()) continue
            const parent = item.parentPath || item.path || dir
            out.push(path.join(parent, item.name))
          }
        } catch { /* unreadable directory */ void 0 }
        return out
      })()
    : [modelFilePath(entry)]
  for (const file of candidates) {
    for (const candidate of [file, `${file}.part`]) {
      if (!existsSync(candidate)) continue
      try { unlinkSync(candidate); removed += 1 } catch { /* locked */ void 0 }
    }
  }
  return { ok: true, modelId: id, removed }
}

const ASSET_MODEL_KINDS = new Set(['diarization', 'vad', 'vad-runtime', 'rnnoise'])

export async function activateCatalogModel(id, cfg, updateConfig, start = {}) {
  const entry = getCatalogEntry(id)
  if (!entry) throw new Error(`unknown model: ${id}`)
  const file = resolveInstalledFile(entry)
  if (!file || !existsSync(file)) throw new Error(`model is not installed: ${id}`)
  if (ASSET_MODEL_KINDS.has(entry.kind)) return { ok: true, modelId: id, modelPath: redactModelPath(file), kind: entry.kind }
  const patch = entry.configKey === 'sensevoiceModel'
    ? { sensevoiceModel: file, sensevoiceAutostart: true }
    : { whisperModel: file, autoStart: true }
  if (typeof updateConfig === 'function') await updateConfig(patch)
  const starter = entry.kind === 'whisper.cpp' ? start.startWhisper : start.startSensevoice
  if (typeof starter === 'function') await starter()
  return {
    ok: true,
    modelId: id,
    modelPath: redactModelPath(file),
    config: entry.configKey === 'sensevoiceModel'
      ? { sensevoiceModel: redactModelPath(file), sensevoiceAutostart: true }
      : { whisperModel: redactModelPath(file), autoStart: true },
  }
}

export async function installCatalogModel(id, cfg, updateConfig, start = {}, onProgress) {
  const entry = getCatalogEntry(id)
  if (!entry) throw new Error(`unknown model: ${id}`)
  if (installerState.installing) throw new Error('ASR model installation is already in progress')

  installerState = {
    installing: true,
    progress: 5,
    step: 'preparing',
    error: null,
    modelPath: '',
    modelType: entry.kind,
  }
  const dir = modelDir(entry)
  const dest = modelFilePath(entry)
  const report = (pct, step) => {
    installerState.progress = pct
    installerState.step = step
    if (typeof onProgress === 'function') onProgress(pct, step)
  }
  // A stuck download/extract must not keep the installing latch forever (#417).
  const stallTimer = setTimeout(() => {
    if (installerState.installing) {
      installerState.installing = false
      installerState.step = 'failed'
      installerState.error = 'model installation timed out'
    }
  }, 30 * 60_000)
  if (stallTimer && typeof stallTimer.unref === 'function') stallTimer.unref()

  try {
    await mkdir(dir, { recursive: true })
    installerState.step = 'downloading'
    installerState.progress = 10
    const maxBytes = entry.expectedBytes ? Math.ceil(entry.expectedBytes * 1.05) : undefined
    try {
      await downloadResumable(entry.url, dest, { onProgress: report, maxBytes })
    } catch (primaryError) {
      if (!entry.mirrorUrl || entry.mirrorUrl === entry.url) throw primaryError
      installerState.step = 'downloading (mirror)'
      await downloadResumable(entry.mirrorUrl, dest, { onProgress: report, maxBytes })
    }

    if (entry.sha256) {
      installerState.step = 'verifying checksum'
      installerState.progress = 92
      try {
        await verifyFileSha256(dest, entry.sha256)
      } catch (hashErr) {
        await bestEffort('sensevoice-bad-archive-unlink', () => unlink(dest))
        throw hashErr
      }
    }

    let modelFile = dest
    if (entry.archive) {
      installerState.step = 'extracting'
      installerState.progress = 95
      await extractTarBz2(dest, dir)
      await bestEffort('sensevoice-archive-unlink', () => unlink(dest))
      modelFile = resolveInstalledFile(entry)
      if (!modelFile) throw new Error(`${id}: model files not found after extraction`)
    }

    installerState.modelPath = modelFile
    installerState.progress = 100
    installerState.step = 'ready'
    installerState.installing = false
    if (ASSET_MODEL_KINDS.has(entry.kind)) {
      return { ok: true, modelId: id, modelPath: redactModelPath(modelFile), kind: entry.kind }
    }

    const patch = entry.configKey === 'sensevoiceModel'
      ? { sensevoiceModel: modelFile, sensevoiceAutostart: true }
      : { whisperModel: modelFile, autoStart: true }
    if (typeof updateConfig === 'function') await updateConfig(patch)
    const starter = entry.kind === 'whisper.cpp' ? start.startWhisper : start.startSensevoice
    if (typeof starter === 'function') await starter()
    return { ok: true, modelId: id, modelPath: redactModelPath(modelFile) }
  } catch (err) {
    installerState.installing = false
    installerState.error = redactTextPaths(String(err?.message || err))
    installerState.step = 'failed'
    throw err
  } finally {
    clearTimeout(stallTimer)
  }
}

export function registerSensevoiceInstaller(ctx, { liveConfig, isAlive, updateConfig, startSensevoice, startWhisper, advisor = defaultHardwareAdvisor }) {
  if (!ctx.webServer || typeof ctx.webServer.register !== 'function') return

  return ctx.webServer.register({
    kind: 'exact',
    path: '/dsh-voice/sensevoice-installer',
    handler: async (req, res) => {
      if (!isTrustedCaller(req, { loopbackOnly: true })) {
        writeJson(res, 403, { ok: false, error: 'Forbidden: untrusted caller' })
        return
      }

      if (req.method === 'GET') {
        const cfg = liveConfig()
        const status = await getSensevoiceStatus(cfg, isAlive)
        const cat = catalogStatus(cfg)
        const hw = await advisor.collectHardwareInfo()
        const items = cat.items.map((item) => ({ ...item, recommendation: advisor.recommendModel(hw, item) }))
        writeJson(res, 200, { ...status, ...cat, items, hardwareSummary: hardwareSummary(hw) })
        return
      }

      if (req.method === 'POST') {
        const safeState = { ...installerState, modelPath: redactModelPath(installerState.modelPath) }
        if (installerState.installing) {
          writeJson(res, 409, { ok: false, error: 'Installation already in progress', state: safeState })
          return
        }

        const parsed = await readJsonObject(req, res, 16384)
        if (!parsed.ok) return
        const bodyObj = parsed.payload

        const action = String(bodyObj.action || 'install')
        const modelId = String(bodyObj.modelId || bodyObj.model || 'sensevoice')

        if (action === 'remove') {
          try {
            const out = removeCatalogModelFiles(modelId)
            writeJson(res, 200, { ok: true, ...out })
          } catch (err) {
            writeJson(res, 400, { ok: false, error: redactTextPaths(String(err?.message || err)) })
          }
          return
        }

        if (action === 'activate') {
          try {
            const out = await activateCatalogModel(modelId, liveConfig(), updateConfig, { startSensevoice, startWhisper })
            writeJson(res, 200, out)
          } catch (err) {
            writeJson(res, 400, { ok: false, error: redactTextPaths(String(err?.message || err)) })
          }
          return
        }

        if (action !== 'install') {
          writeJson(res, 400, { ok: false, error: `unknown action: ${String(action).slice(0, 64)}` })
          return
        }

        installCatalogModel(modelId, liveConfig(), updateConfig, { startSensevoice, startWhisper }).catch((err) => {
          ctx.logger?.warn?.(`ASR 1-click install error: ${String(err)}`)
        })

        writeJson(res, 202, { ok: true, message: 'ASR installation started', modelId, state: safeState })
        return
      }

      writeMethodNotAllowed(res, 'GET, POST', { ok: false, error: 'Method not allowed' })
    },
  })
}

export function resolveSensevoiceProvider(cfg) {
  let modelPath = String(cfg?.sensevoiceModel || '')
  const rawProv = String(cfg?.sensevoiceProvider || '').trim().toLowerCase()
  let normProv = rawProv === 'rknpu' ? 'rknn' : rawProv

  if (normProv === 'rknn') {
    const ext = path.extname(modelPath).toLowerCase()
    if (ext === '.onnx') {
      const modelDir = modelPath ? path.dirname(modelPath) : getDefaultModelDir()
      const rknnCandidate = path.join(modelDir, path.basename(modelPath, ext) + '.rknn')
      const defaultRknn = path.join(modelDir, 'model.rknn')
      if (existsSync(rknnCandidate) || existsSync(defaultRknn)) {
        return 'rknn'
      }
      return 'cpu'
    }
    if (ext === '.rknn') {
      if (modelPath && existsSync(modelPath)) {
        return 'rknn'
      }
      return 'cpu'
    }
    return 'cpu'
  }

  if (['cpu', 'openvino', 'coreml', 'cuda'].includes(normProv)) {
    return normProv
  }

  if (normProv) {
    console.warn('[dsh-voice:sensevoice] unknown sensevoiceProvider, falling back to cpu:', normProv)
  }
  return 'cpu'
}

export function buildSensevoiceArgs(cfg, port = 6006, platform = process.platform) {
  let modelPath = String(cfg?.sensevoiceModel || '')
  const modelDir = modelPath ? (existsSync(modelPath) ? path.dirname(modelPath) : modelPath) : getDefaultModelDir()
  const effectiveProv = resolveSensevoiceProvider(cfg)
  const provider = (effectiveProv && effectiveProv !== 'cpu') ? ` --provider=${effectiveProv}` : ''
  const safePort = Math.max(1, Math.min(65535, Math.floor(Number(port)) || 6006))
  const threads = Math.max(1, Math.min(256, Math.floor(Number(cfg?.sensevoiceThreads)) || 4))

  const whisperFiles = findWhisperFiles(modelDir) || (modelPath ? findWhisperFiles(path.dirname(modelPath)) : null)
  const isWhisper = Boolean(
    whisperFiles ||
    modelPath.toLowerCase().includes('whisper') ||
    modelPath.toLowerCase().includes('turbo')
  )

  if (isWhisper && whisperFiles) {
    const enc = shellQuote(whisperFiles.encoder, platform)
    const dec = shellQuote(whisperFiles.decoder, platform)
    const tok = whisperFiles.tokens ? ` --tokens=${shellQuote(whisperFiles.tokens, platform)}` : ''
    return ` --whisper-encoder=${enc} --whisper-decoder=${dec}${tok} --port=${safePort} --num-threads=${threads}${provider}`
  }

  if (effectiveProv === 'rknn') {
    const ext = path.extname(modelPath).toLowerCase()
    if (ext === '.onnx') {
      const rknnCandidate = path.join(modelDir, path.basename(modelPath, ext) + '.rknn')
      const defaultRknn = path.join(modelDir, 'model.rknn')
      if (existsSync(rknnCandidate)) modelPath = rknnCandidate
      else if (existsSync(defaultRknn)) modelPath = defaultRknn
    }
  }

  const tokensPath = (cfg?.sensevoiceTokens && existsSync(cfg.sensevoiceTokens))
    ? cfg.sensevoiceTokens
    : findTokensFile(modelDir)
  const tokensArg = tokensPath ? ` --tokens=${shellQuote(tokensPath, platform)}` : ''

  return ` --sense-voice-model=${shellQuote(modelPath, platform)}${tokensArg} --port=${safePort} --num-threads=${threads}${provider}`
}
