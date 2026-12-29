export { isVolatileRef, plainConfig, resolveConfig, markVolatile, makeVolatile } from './schema.js'

// Backward compatibility for the legacy boolean `noiseSuppression` setting:
// explicit `noiseSuppressionMode` wins; `noiseSuppression: false` means 'off'.
export function resolveNoiseSuppressionMode(cfg = {}) {
  const raw = cfg && typeof cfg === 'object' ? cfg : {}
  const mode = raw.noiseSuppressionMode
  if (mode === 'browser' || mode === 'rnnoise' || mode === 'off') return mode
  return raw.noiseSuppression === false ? 'off' : 'browser'
}

// Decode modern volatile Config references while retaining stable identities for
// the request hot path. Legacy cores pass ordinary resolved configuration.
// If ctx is provided, invalidation listeners cache the unwrapped tree so the hot
// path never recursively walks volatile nodes on unchanged configuration.
export function createConfigReader(config, ctx) {
  let previous
  let dirty = true
  if (ctx && typeof ctx.on === 'function') {
    const markDirty = () => { dirty = true }
    if (typeof ctx.effect === 'function') {
      ctx.effect(() => ctx.on('settings/document-updated', markDirty))
      ctx.effect(() => ctx.on('loader/volatile-update', markDirty))
      ctx.effect(() => ctx.on('config', markDirty))
    } else {
      ctx.on('settings/document-updated', markDirty)
      ctx.on('loader/volatile-update', markDirty)
      ctx.on('config', markDirty)
    }
  }

  const read = (value, held) => {
    if (value && typeof value.get === 'function') value = value.get()
    if (!value || typeof value !== 'object') return value
    const keys = Object.keys(value)
    const next = Array.isArray(value) ? [] : {}
    let same = held && typeof held === 'object' && Array.isArray(value) === Array.isArray(held)
      && keys.length === Object.keys(held).length
    for (const key of keys) {
      Object.defineProperty(next, key, { value: read(value[key], held?.[key]), writable: true, enumerable: true, configurable: true })
      if (!held || !Object.hasOwn(held, key) || !Object.is(next[key], held[key])) same = false
    }
    return same ? held : next
  }

  return () => {
    if (ctx && !dirty && previous !== undefined) {
      return previous
    }
    previous = read(config, previous)
    dirty = false
    return previous
  }
}

const ALWAYS_DROP_KEYS = [
  'whisperBin', 'sensevoiceBin', 'ffmpegBin', 'whisperModel', 'sensevoiceModel', 'inboxDir',
  'localDiarizationBin', 'vadModelUrl', 'allowedAudioDirs',
]
const URL_KEYS = ['deepgramBaseUrl', 'whisperUrl', 'sensevoiceUrl', 'polishBaseUrl', 'ttsBaseUrl']
const SECRET_KEY_RE = /(?:KeyEnv|TokenEnv|Secret|Password|ApiKey|api_key|tokenValue)$/

function isLocalUrlValue(value) {
  try {
    const host = new URL(String(value || '')).hostname.toLowerCase()
    if (host === 'localhost' || host === '::1' || host === '[::1]' || host.endsWith('.local')) return true
    if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host)) return true
    const m = /^172\.(\d+)\./.exec(host)
    return Boolean(m && Number(m[1]) >= 16 && Number(m[1]) <= 31)
  } catch { return false }
}

function sanitizeEndpointSpecs(list, includeLocalUrls) {
  if (!Array.isArray(list)) return list
  return list.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null
    const out = {}
    for (const key of ['key', 'template', 'model', 'prompt', 'voice', 'name']) {
      if (typeof item[key] === 'string' && item[key] !== '') out[key] = item[key]
    }
    if (includeLocalUrls) {
      for (const key of ['baseURL', 'wsUrl']) {
        if (typeof item[key] === 'string' && isLocalUrlValue(item[key])) out[key] = item[key]
      }
    }
    return out
  }).filter((x) => x && Object.keys(x).length > 0)
}

export function sanitizeExportSettings(settings, { includeLocalUrls = false } = {}) {
  let src
  try { src = JSON.parse(JSON.stringify(settings || {})) } catch { src = {} }
  if (!src || typeof src !== 'object' || Array.isArray(src)) src = {}
  for (const key of ALWAYS_DROP_KEYS) delete src[key]
  for (const key of Object.keys(src)) {
    if (SECRET_KEY_RE.test(key)) delete src[key]
  }
  for (const key of URL_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(src, key)) continue
    if (!includeLocalUrls || !isLocalUrlValue(src[key])) delete src[key]
  }
  if (src.customProviders !== undefined) {
    const cleaned = sanitizeEndpointSpecs(src.customProviders, includeLocalUrls)
    if (cleaned && cleaned.length) src.customProviders = cleaned
    else delete src.customProviders
  }
  if (src.ttsProviders !== undefined) {
    const cleaned = sanitizeEndpointSpecs(src.ttsProviders, includeLocalUrls)
    if (cleaned && cleaned.length) src.ttsProviders = cleaned
    else delete src.ttsProviders
  }
  return src
}

export function createExportProfile({ settings, pluginVersion = '', now = Date.now(), includeLocalUrls = false } = {}) {
  const ts = now instanceof Date ? now : new Date(now)
  const iso = Number.isNaN(ts.getTime()) ? new Date().toISOString() : ts.toISOString()
  return {
    schemaVersion: 1,
    exportedAt: iso,
    pluginVersion: String(pluginVersion || ''),
    settings: sanitizeExportSettings(settings, { includeLocalUrls }),
  }
}

export function hasPrototypePollution(value, depth = 0) {
  if (depth > 50 || !value || typeof value !== 'object') return false
  if (Array.isArray(value)) return value.some((item) => hasPrototypePollution(item, depth + 1))
  for (const key of Object.keys(value)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') return true
    if (hasPrototypePollution(value[key], depth + 1)) return true
  }
  return false
}

function uniqueMerge(currentList, importedList, keyFn) {
  const out = []
  const seen = new Set()
  for (const item of [...(Array.isArray(currentList) ? currentList : []), ...(Array.isArray(importedList) ? importedList : [])]) {
    if (item == null) continue
    const key = item && typeof item === 'object' ? keyFn(item) : `s:${String(item)}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(item)
  }
  return out
}

export function mergeConfigSettings(current, imported, mode = 'merge') {
  const cur = current && typeof current === 'object' && !Array.isArray(current) ? current : {}
  const imp = imported && typeof imported === 'object' && !Array.isArray(imported) ? imported : {}
  if (mode === 'replace') return JSON.parse(JSON.stringify(imp))
  const out = JSON.parse(JSON.stringify(cur))
  for (const [key, value] of Object.entries(imp)) {
    if (key === 'jargonDictionary') {
      out[key] = uniqueMerge(out[key], value, (m) => `${m.from || ''}::${m.to || ''}`)
    } else if (key === 'voiceMacros') {
      out[key] = uniqueMerge(out[key], value, (m) => `${m.trigger || ''}::${m.template || ''}::${m.autoSend === true}`)
    } else if (key === 'hotkeys') {
      out[key] = uniqueMerge(out[key], value, (m) => `${m.action || ''}::${m.hotkey || ''}::${m.mode || ''}`)
    } else if (key === 'customProviders' || key === 'ttsProviders') {
      const merged = uniqueMerge(out[key], value, (m) => String(m.key || ''))
      const byKey = new Map()
      for (const item of merged) byKey.set(String(item.key || ''), item)
      for (const item of (Array.isArray(value) ? value : [])) {
        if (item && item.key) byKey.set(String(item.key), item)
      }
      out[key] = Array.from(byKey.values())
    } else if (key === 'dictationPrompts') {
      const curPrompts = out[key] && typeof out[key] === 'object' && !Array.isArray(out[key]) ? out[key] : {}
      const impPrompts = value && typeof value === 'object' && !Array.isArray(value) ? JSON.parse(JSON.stringify(value)) : {}
      out[key] = { ...curPrompts, ...impPrompts }
    } else if (key === 'vocabulary') {
      out[key] = uniqueMerge(out[key], value, (s) => `s:${String(s)}`)
    } else if ((key === 'dictation' || key === 'message') && value && typeof value === 'object' && !Array.isArray(value)) {
      out[key] = { ...(out[key] && typeof out[key] === 'object' ? out[key] : {}), ...JSON.parse(JSON.stringify(value)) }
    } else {
      out[key] = JSON.parse(JSON.stringify(value))
    }
  }
  return out
}

function diffWalk(a, b, prefix, out) {
  if (JSON.stringify(a) === JSON.stringify(b)) return
  const aObj = a && typeof a === 'object' && !Array.isArray(a)
  const bObj = b && typeof b === 'object' && !Array.isArray(b)
  if (aObj && bObj) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)])
    for (const key of keys) {
      const path = prefix ? `${prefix}.${key}` : key
      diffWalk(a[key], b[key], path, out)
    }
    return
  }
  out[prefix || '(root)'] = { from: a, to: b }
}

export function diffConfigSettings(current, next) {
  const diff = {}
  diffWalk(current || {}, next || {}, '', diff)
  return diff
}

export const CONFIG_PRESETS = [
  {
    id: 'privacy-local-only',
    name: 'Privacy Local-Only',
    settings: {
      localOnly: true,
      redactPII: true,
      vadEngine: 'silero',
      dictation: { chain: [{ provider: 'local-whisper', model: '' }, { provider: 'sensevoice', model: '' }] },
      message: { chain: [{ provider: 'local-whisper', model: '' }, { provider: 'sensevoice', model: '' }] },
    },
  },
  {
    id: 'fast-cloud-dev',
    name: 'Fast Cloud Dev',
    settings: {
      cloudStreaming: true,
      cloudStreamingProvider: 'auto',
      streamingWs: true,
      techJargonCorrection: true,
      bilingualDeveloperPrompt: true,
      jargonDictionary: [
        { from: 'git hub', to: 'GitHub' },
        { from: 'pipe line', to: 'pipeline' },
        { from: 'kuber net es', to: 'Kubernetes' },
      ],
    },
  },
  {
    id: 'meeting-notes',
    name: 'Meeting & Notes',
    settings: {
      dictationMode: 'note',
      dictation: { vadSilenceMs: 1500, polish: true },
      message: { polish: true },
      inboxDiarize: true,
      inboxOutputFormat: 'markdown',
      normalizeTranscript: true,
    },
  },
]
