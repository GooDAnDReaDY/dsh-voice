// Text-to-speech pipeline for two-way voice mode (#482).
import { estimateTtsCostUsd } from './pricing.js'
import { redactText as defaultRedactText } from './redact.js'
import { evaluateBudget } from './guard.js'

export const BROWSER_SPEECH = 'browser-speech'
export const CODE_BLOCK_OMITTED = '\u041a\u043e\u0434-\u0431\u043b\u043e\u043a \u043f\u0440\u043e\u043f\u0443\u0449\u0435\u043d.'
const MAX_TTS_CHARS = 4000

function isLocalUrl(value) {
  try {
    const host = new URL(String(value || '')).hostname.toLowerCase()
    if (host === 'localhost' || host === '::1' || host === '[::1]' || host.endsWith('.local')) return true
    if (/^127\./.test(host)) return true
    if (/^10\./.test(host) || /^192\.168\./.test(host)) return true
    const m = /^172\.(\d+)\./.exec(host)
    return Boolean(m && Number(m[1]) >= 16 && Number(m[1]) <= 31)
  } catch {
    return false
  }
}

export function prepareTtsText(text, options = {}) {
  const maxChars = Math.max(1, Number(options.maxChars) || MAX_TTS_CHARS)
  let s = String(text || '').replace(/\r\n?/g, '\n')
  s = s.replace(/```[\s\S]*?```/g, (block) => {
    const inner = block.replace(/^```[^\n]*\n?/, '').replace(/```$/, '').trim()
    return inner.length > 80 || inner.includes('\n') ? ' ' + CODE_BLOCK_OMITTED + ' ' : inner
  })
  s = s.replace(/`([^`\n]+)`/g, '$1')
  s = s.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
  s = s.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
  s = s.replace(/<[^>]+>/g, ' ')
  s = s.replace(/^\s{0,3}#{1,6}\s+/gm, '')
  s = s.replace(/^\s*[-*+]\s+/gm, '')
  s = s.replace(/^\s*>\s?/gm, '')
  s = s.replace(/[*_~]+/g, '')
  s = s.replace(/\|/g, ' ')
  s = s.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim()
  if (s.length > maxChars) s = s.slice(0, maxChars - 1).trimEnd() + '\u2026'
  return s
}

export class TextToSpeechProvider {
  constructor({ key, kind = 'cloud', defaultModel = '' }) {
    this.key = String(key || '')
    this.kind = String(kind || 'cloud')
    this.defaultModel = String(defaultModel || '')
  }

  validateConfig() { return { valid: true } }

  async synthesize() {
    return { ok: false, provider: this.key, error: `${this.key}: not implemented` }
  }
}

export class BrowserSpeechProvider extends TextToSpeechProvider {
  constructor() {
    super({ key: BROWSER_SPEECH, kind: 'browser' })
  }

  async synthesize(_deps, req) {
    return {
      ok: true,
      provider: BROWSER_SPEECH,
      kind: 'browser',
      browserSpeech: true,
      text: req.text,
      mimeType: 'text/plain',
      model: '',
    }
  }
}

export class OpenAiSpeechProvider extends TextToSpeechProvider {
  constructor({ key, kind = 'cloud', url = '', model = '', voice = 'alloy', keyEnv = '', format = 'mp3', tokenPrefix = 'Bearer' }) {
    super({ key, kind, defaultModel: model })
    this.url = url
    this.model = model
    this.voice = voice
    this.keyEnv = keyEnv
    this.format = format
    this.tokenPrefix = tokenPrefix
  }

  async synthesize(deps, req) {
    const { resolveKey, fetchImpl } = deps
    if (!this.url) return { ok: false, provider: this.key, error: `${this.key}: missing endpoint URL` }
    const headers = { 'content-type': 'application/json' }
    if (this.keyEnv) {
      const key = await resolveKey?.(this.keyEnv)
      if (!key) return { ok: false, provider: this.key, error: `no ${this.keyEnv}` }
      headers.authorization = `${this.tokenPrefix} ${key}`
    }
    const model = req.model || this.model || 'gpt-4o-mini-tts'
    const voice = req.voice || this.voice || 'alloy'
    const res = await fetchImpl(this.url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ model, input: req.text, voice, response_format: this.format }),
      signal: req.signal,
    })
    if (!res || !res.ok) {
      let detail = `HTTP ${res && res.status ? res.status : 'error'}`
      try { const j = await res.json(); if (j?.error?.message) detail = j.error.message; else if (typeof j?.error === 'string') detail = j.error } catch { /* ignore */ void 0 }
      return { ok: false, provider: this.key, error: `${this.key}: ${detail}` }
    }
    const buf = typeof res.arrayBuffer === 'function' ? Buffer.from(await res.arrayBuffer()) : Buffer.from(await res.text())
    const mime = res.headers?.get?.('content-type') || (this.format === 'wav' ? 'audio/wav' : 'audio/mpeg')
    return { ok: true, provider: this.key, kind: this.kind, audio: buf, mimeType: mime, model, voice }
  }
}

export class DeepgramAuraProvider extends TextToSpeechProvider {
  constructor({ model = 'aura-asteria-en', keyEnv = 'DEEPGRAM_API_KEY' } = {}) {
    super({ key: 'deepgram-aura', kind: 'cloud', defaultModel: model })
    this.model = model
    this.keyEnv = keyEnv
  }

  async synthesize(deps, req) {
    const { resolveKey, fetchImpl, cfg } = deps
    const key = await resolveKey?.(this.keyEnv)
    if (!key) return { ok: false, provider: this.key, error: `no ${this.keyEnv}` }
    const base = String(cfg.deepgramBaseUrl || 'https://api.deepgram.com').replace(/\/+$/, '')
    const model = req.model || this.model || 'aura-asteria-en'
    const url = `${base}/v1/speak?model=${encodeURIComponent(model)}`
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { authorization: `Token ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ text: req.text }),
      signal: req.signal,
    })
    if (!res || !res.ok) {
      let detail = `HTTP ${res && res.status ? res.status : 'error'}`
      try { const j = await res.json(); if (j?.err_msg) detail = j.err_msg; else if (j?.error) detail = String(j.error) } catch { /* ignore */ void 0 }
      return { ok: false, provider: this.key, error: `${this.key}: ${detail}` }
    }
    const buf = typeof res.arrayBuffer === 'function' ? Buffer.from(await res.arrayBuffer()) : Buffer.from(await res.text())
    return { ok: true, provider: this.key, kind: 'cloud', audio: buf, mimeType: res.headers?.get?.('content-type') || 'audio/mpeg', model }
  }
}

export function createTtsProvider(entry, cfg = {}) {
  const provider = String((entry && entry.provider) || BROWSER_SPEECH).trim()
  const lower = provider.toLowerCase()
  if (lower === BROWSER_SPEECH) return new BrowserSpeechProvider()
  if (lower === 'openai-tts' || lower === 'openai') {
    return new OpenAiSpeechProvider({
      key: lower,
      kind: 'cloud',
      url: 'https://api.openai.com/v1/audio/speech',
      model: (entry && entry.model) || 'gpt-4o-mini-tts',
      voice: (entry && entry.voice) || cfg.ttsVoice || 'alloy',
      keyEnv: cfg.openaiKeyEnv || 'OPENAI_API_KEY',
      format: 'mp3',
    })
  }
  if (lower === 'deepgram-aura' || lower === 'deepgram') {
    return new DeepgramAuraProvider({
      model: (entry && entry.model) || 'aura-asteria-en',
      keyEnv: cfg.deepgramKeyEnv || 'DEEPGRAM_API_KEY',
    })
  }
  if (lower === 'piper' || lower === 'kokoro') {
    const base = String(cfg.ttsBaseUrl || '').trim().replace(/\/+$/, '')
    if (!base) return null
    return new OpenAiSpeechProvider({
      key: lower,
      kind: isLocalUrl(base) ? 'local' : 'cloud',
      url: base + '/audio/speech',
      model: (entry && entry.model) || cfg.ttsModel || lower,
      voice: (entry && entry.voice) || cfg.ttsVoice || 'alloy',
      keyEnv: cfg.ttsKeyEnv || '',
      format: 'wav',
    })
  }
  const specs = Array.isArray(cfg.ttsProviders) ? cfg.ttsProviders : []
  let spec = specs.find((p) => p && String(p.key || '').trim().toLowerCase() === lower)
  if (!spec && lower === 'custom-tts' && cfg.ttsBaseUrl) {
    spec = { key: provider, baseURL: cfg.ttsBaseUrl, model: cfg.ttsModel, keyEnv: cfg.ttsKeyEnv, voice: cfg.ttsVoice }
  }
  if (!spec || !spec.baseURL) return null
  const base = String(spec.baseURL).trim().replace(/\/+$/, '')
  return new OpenAiSpeechProvider({
    key: String(spec.key || provider),
    kind: isLocalUrl(base) ? 'local' : 'custom',
    url: base + '/audio/speech',
    model: (entry && entry.model) || spec.model || '',
    voice: (entry && entry.voice) || spec.voice || cfg.ttsVoice || 'alloy',
    keyEnv: spec.keyEnv || '',
    format: 'mp3',
  })
}

export function selectTtsProviders(cfg = {}, budget = null) {
  const entries = Array.isArray(cfg.ttsChain) && cfg.ttsChain.length > 0
    ? cfg.ttsChain
    : [{ provider: BROWSER_SPEECH, model: '', voice: '' }]
  const providers = []
  const skipped = []
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') continue
    const provider = createTtsProvider(entry, cfg)
    if (!provider) { skipped.push({ provider: entry.provider, reason: 'unavailable' }); continue }
    const cloud = !(provider.kind === 'local' || provider.kind === 'browser')
    if (cfg.localOnly === true && cloud) { skipped.push({ provider: provider.key, reason: 'localOnly' }); continue }
    if (budget && budget.exceeded && cfg.budgetFallbackMode !== 'warn' && cloud) {
      skipped.push({ provider: provider.key, reason: 'budget' }); continue
    }
    providers.push(provider)
  }
  return { providers, skipped }
}

export async function synthesizeTts({
  text,
  cfg = {},
  resolveKey = async () => '',
  fetchImpl = (...args) => fetch(...args),
  statsTracker = null,
  redactTextFn = defaultRedactText,
  budget = null,
  signal,
  timeoutMs = 30000,
  now = () => Date.now(),
} = {}) {
  const prepared = prepareTtsText(text)
  if (!prepared) return { ok: false, code: 'empty', error: 'nothing to speak' }
  let budgetState = budget
  if (!budgetState) {
    try {
      budgetState = statsTracker && typeof statsTracker.getBudgetStatus === 'function'
        ? statsTracker.getBudgetStatus(cfg)
        : evaluateBudget({
          dailyUsed: statsTracker && typeof statsTracker.getTodayCostUsd === 'function' ? statsTracker.getTodayCostUsd() : 0,
          dailyLimit: cfg.dailyBudgetUsd,
          monthlyUsed: statsTracker && typeof statsTracker.getMonthlyCostUsd === 'function' ? statsTracker.getMonthlyCostUsd() : 0,
          monthlyLimit: cfg.monthlyBudgetUsd,
          warnPercent: cfg.budgetWarnPercent,
          mode: cfg.budgetFallbackMode || 'block',
        })
    } catch { budgetState = null }
  }
  const { providers, skipped } = selectTtsProviders(cfg, budgetState)
  if (providers.length === 0) {
    const reasons = new Set(skipped.map((s) => s.reason))
    const code = reasons.has('localOnly') ? 'localOnly' : (reasons.has('budget') ? 'budget' : 'unavailable')
    return { ok: false, code, error: code === 'localOnly' ? 'localOnly blocks cloud TTS providers' : (code === 'budget' ? 'TTS budget exceeded' : 'No TTS provider available'), skipped }
  }
  const errors = []
  for (const provider of providers) {
    const cloud = !(provider.kind === 'local' || provider.kind === 'browser')
    let speechText = prepared
    let redacted = false
    if (cloud && cfg.redactPII !== false && typeof redactTextFn === 'function') {
      try {
        const r = redactTextFn(prepared)
        if (r && r.total > 0) { speechText = r.text; redacted = true }
      } catch { /* best-effort redaction */ void 0 }
    }
    const started = now()
    const controller = new AbortController()
    const limit = Math.max(1, Number(timeoutMs) || 30000)
    let timer = null
    let timedOut = false
    const onAbort = () => { try { controller.abort() } catch { /* ignore */ void 0 } }
    if (signal) {
      if (signal.aborted) onAbort()
      else if (typeof signal.addEventListener === 'function') signal.addEventListener('abort', onAbort, { once: true })
    }
    const attempt = Promise.resolve()
      .then(() => provider.synthesize({ resolveKey, fetchImpl, cfg }, {
        text: speechText, rawText: prepared, model: provider.defaultModel, voice: '', signal: controller.signal,
      }))
      .catch((err) => ({ ok: false, provider: provider.key, error: `${provider.key}: ${String(err && err.message || err)}` }))
    const timeoutResult = new Promise((resolve) => {
      timer = setTimeout(() => {
        timedOut = true
        onAbort()
        resolve({ ok: false, provider: provider.key, error: `${provider.key}: timeout after ${limit}ms` })
      }, limit)
    })
    let result
    try {
      result = await Promise.race([attempt, timeoutResult])
    } finally {
      if (timer) clearTimeout(timer)
      if (signal && typeof signal.removeEventListener === 'function') signal.removeEventListener('abort', onAbort)
    }
    if (timedOut && result && result.ok) result = { ok: false, provider: provider.key, error: `${provider.key}: timeout after ${limit}ms` }
    if (!result || !result.ok) {
      errors.push((result && result.error) || `${provider.key}: failed`)
      continue
    }
    const model = result.model || provider.defaultModel || ''
    const cost = estimateTtsCostUsd({ provider: provider.key, model, kind: provider.kind, chars: speechText.length })
    if (cloud && statsTracker && typeof statsTracker.recordDiagnostic === 'function') {
      statsTracker.recordDiagnostic({
        source: 'tts',
        mode: 'dictation',
        subMode: 'clean',
        mimeType: result.mimeType || 'audio/mpeg',
        provider: provider.key,
        providerKind: provider.kind,
        model,
        costUsd: cost.usd,
        costPriced: cost.priced,
        success: true,
        totalTookMs: Math.max(0, now() - started),
        wordCount: speechText.split(/\s+/).filter(Boolean).length,
      })
    }
    return { ...result, cost, redacted, skipped }
  }
  return { ok: false, code: 'chain', error: errors.join('; ') || 'TTS providers failed', skipped, attempts: errors }
}

export function ttsMimeTypeForProvider(provider) {
  if (provider === BROWSER_SPEECH) return 'text/plain'
  if (provider === 'piper' || provider === 'kokoro') return 'audio/wav'
  return 'audio/mpeg'
}
