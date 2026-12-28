// Live cloud streaming (WebSocket) for STT providers (#453, #488).
// Provider protocols live in cloud-stream-adapters.js; this module owns the
// shared socket lifecycle, queueing, timeouts and fallback callbacks.
import { createCloudStreamAdapter, buildDeepgramLiveUrl, validateCustomWsUrl } from './cloud-stream-adapters.js'

export { buildDeepgramLiveUrl, validateCustomWsUrl }
export const CLOUD_LIVE_PROVIDERS = ['deepgram', 'openai', 'custom']

export function isCloudLiveProvider(provider) {
  return CLOUD_LIVE_PROVIDERS.includes(String(provider || '').toLowerCase())
}

export function listCloudLiveProviders(chain, providerSetting = 'auto', customProviders = []) {
  const wanted = String(providerSetting || 'auto').toLowerCase()
  const list = []
  const seen = new Set()
  const custom = Array.isArray(customProviders) ? customProviders : []
  for (const entry of (Array.isArray(chain) ? chain : [])) {
    const raw = String((entry && entry.provider) || '')
    if (!raw) continue
    const lower = raw.toLowerCase()
    if (lower === 'deepgram' || lower === 'openai') {
      if ((wanted === 'auto' || wanted === lower) && !seen.has(lower)) {
        seen.add(lower)
        list.push({ kind: lower, providerKey: raw, spec: null })
      }
      continue
    }
    const spec = custom.find((c) => c && String(c.key || '') === raw)
    if (spec && validateCustomWsUrl(spec.wsUrl) && (wanted === 'auto' || wanted === 'custom') && !seen.has('custom:' + raw)) {
      seen.add('custom:' + raw)
      list.push({ kind: 'custom', providerKey: raw, spec })
    }
  }
  return list
}

export function pickCloudLiveProvider(chain, providerSetting = 'auto', options = {}) {
  const list = listCloudLiveProviders(chain, providerSetting, options.customProviders || [])
  return list.length ? list[0].providerKey : null
}

export function resolveCloudLiveModel({ kind = '', entry = null, chosen = null } = {}) {
  if (kind === 'openai') {
    return (entry && entry.model && /transcribe/.test(entry.model)) ? entry.model : 'gpt-4o-mini-transcribe'
  }
  return (entry && entry.model) || (chosen && chosen.spec && chosen.spec.model) || (kind === 'deepgram' ? 'nova-2' : '')
}

export async function chooseCloudLiveProvider(chain, providerSetting = 'auto', { cfg = {}, customProviders = [], resolveKey } = {}) {
  const list = listCloudLiveProviders(chain, providerSetting, customProviders)
  for (const candidate of list) {
    let key = ''
    try {
      if (candidate.kind === 'deepgram') key = (await resolveKey(cfg.deepgramKeyEnv || 'DEEPGRAM_API_KEY')) || ''
      else if (candidate.kind === 'openai') key = (await resolveKey(cfg.openaiKeyEnv || 'OPENAI_API_KEY')) || ''
      else if (candidate.spec && candidate.spec.keyEnv) key = (await resolveKey(candidate.spec.keyEnv)) || ''
    } catch { key = '' }
    if (candidate.kind !== 'custom' && !key) continue
    if (candidate.kind === 'custom' && candidate.spec && candidate.spec.keyEnv && !key) continue
    return { ...candidate, apiKey: key }
  }
  return null
}

export function createCloudLiveStream({
  provider = 'deepgram',
  adapter = '',
  apiKey,
  model = '',
  language = '',
  keywords = '',
  baseUrl = '',
  wsUrl = '',
  convertPcm16 = null,
  customProviders = [],
  WebSocketImpl = globalThis.WebSocket,
  connectTimeoutMs = 15000,
  finalizeTimeoutMs = 8000,
  onInterim = () => {},
  onFinal = () => {},
  onError = () => {},
} = {}) {
  const rawProvider = String(provider || 'deepgram')
  const lowerProvider = rawProvider.toLowerCase()
  let kind = String(adapter || '').toLowerCase()
  const customSpec = (Array.isArray(customProviders) ? customProviders : []).find((c) => c && String(c.key || '') === rawProvider)
  if (!kind) {
    if (lowerProvider === 'deepgram' || lowerProvider === 'openai') kind = lowerProvider
    else if (lowerProvider === 'custom' || wsUrl || customSpec) kind = 'custom'
    else kind = lowerProvider
  }
  if (kind !== 'custom' && !apiKey) throw new Error('missing API key for live streaming')
  if (typeof WebSocketImpl !== 'function') throw new Error('WebSocket is not available in this runtime')
  const adapterObj = createCloudStreamAdapter(kind, {
    apiKey,
    model: model || undefined,
    language,
    keywords,
    baseUrl,
    wsUrl: wsUrl || (customSpec && customSpec.wsUrl) || '',
    convertPcm16,
  })
  const displayProvider = kind === 'custom' ? rawProvider : kind
  let ws
  try {
    ws = adapterObj.protocols ? new WebSocketImpl(adapterObj.url, adapterObj.protocols) : new WebSocketImpl(adapterObj.url)
  } catch (err) {
    throw new Error(`live stream connect failed: ${err && err.message ? err.message : err}`)
  }

  let opened = false
  let finished = false
  let finishing = false
  let closed = false
  let closeQueued = false
  let finalText = ''
  let interimText = ''
  let settleTimer = null
  let connectTimer = null
  let audioQueue = Promise.resolve()
  let hasAsyncAudio = false
  const queue = []

  const join = (a, b) => [a, b].filter((x) => String(x || '').trim()).join(' ').replace(/\s+/g, ' ').trim()
  const clearTimers = () => {
    if (settleTimer) { clearTimeout(settleTimer); settleTimer = null }
    if (connectTimer) { clearTimeout(connectTimer); connectTimer = null }
  }
  const done = () => {
    if (finished) return
    finished = true
    clearTimers()
    queue.length = 0
    try { ws.close() } catch { /* already closed */ void 0 }
    onFinal({ text: (finalText || interimText || '').trim(), provider: displayProvider })
  }
  const fail = (err) => {
    if (finished) return
    finished = true
    clearTimers()
    queue.length = 0
    onError(err instanceof Error ? err : new Error(String(err)))
    try { ws.close() } catch { /* already closed */ void 0 }
  }
  const sendNow = (payload) => {
    try {
      ws.send(payload)
      return true
    } catch (err) {
      fail(err)
      return false
    }
  }
  const drainOne = (chunk) => {
    try {
      const encoded = adapterObj.encodeAudio(chunk)
      if (encoded && typeof encoded.then === 'function') {
        hasAsyncAudio = true
        audioQueue = audioQueue.then(async () => {
          if (finished) return
          const data = await encoded
          if (!finished && data != null) sendNow(data)
        }).catch((err) => fail(err))
        return true
      }
      return sendNow(encoded)
    } catch (err) {
      fail(err)
      return false
    }
  }
  const finishNow = () => {
    if (finished) return
    for (const message of adapterObj.finishMessages()) {
      if (!sendNow(message)) return
    }
    settleTimer = setTimeout(() => done(), finalizeTimeoutMs)
    if (settleTimer && typeof settleTimer.unref === 'function') settleTimer.unref()
  }
  const requestClose = () => {
    if (settleTimer) { clearTimeout(settleTimer); settleTimer = null }
    if (hasAsyncAudio) audioQueue.then(finishNow).catch(fail)
    else finishNow()
  }

  ws.onopen = () => {
    if (connectTimer) { clearTimeout(connectTimer); connectTimer = null }
    opened = true
    for (const message of adapterObj.onOpenMessages()) {
      if (finished || !sendNow(message)) return
    }
    const pending = queue.splice(0)
    for (const item of pending) {
      if (finished) return
      if (!drainOne(item)) return
    }
    if (!finished && closeQueued) {
      closeQueued = false
      requestClose()
    }
  }
  ws.onmessage = (event) => {
    if (finished) return
    const update = adapterObj.handleMessage(event.data)
    if (!update) return
    if (update.error) { fail(new Error(update.error)); return }
    if (update.final !== undefined) {
      const text = String(update.final || '').trim()
      if (text) finalText = join(finalText, text)
      interimText = ''
    }
    if (update.interim !== undefined) {
      interimText = String(update.interim || '')
      onInterim(join(finalText, interimText))
    }
  }
  ws.onerror = (event) => {
    fail(new Error((event && event.message) || 'live stream socket error'))
  }
  ws.onclose = () => {
    closed = true
    if (finished) return
    if (finalText || interimText) done()
    else fail(new Error('live stream closed before any result'))
  }

  connectTimer = setTimeout(() => {
    if (!opened) fail(new Error('live stream connection timed out'))
  }, connectTimeoutMs)
  if (connectTimer && typeof connectTimer.unref === 'function') connectTimer.unref()

  return {
    provider: displayProvider,
    adapter: kind,
    url: adapterObj.url,
    isOpen: () => opened && !closed && !finished,
    pushAudio(buf) {
      if (finished || finishing || !buf) return false
      const chunk = Buffer.isBuffer(buf) ? buf : Buffer.from(buf)
      if (!opened) {
        queue.push(chunk)
        return true
      }
      return drainOne(chunk)
    },
    finish() {
      if (finished || finishing) return
      finishing = true
      if (!opened) {
        closeQueued = true
        if (settleTimer) clearTimeout(settleTimer)
        settleTimer = setTimeout(() => {
          if (!opened) fail(new Error('live stream connection timed out before finish'))
        }, finalizeTimeoutMs)
        if (settleTimer && typeof settleTimer.unref === 'function') settleTimer.unref()
        return
      }
      requestClose()
    },
    abort() {
      if (finished) return
      finished = true
      clearTimers()
      queue.length = 0
      try { ws.close() } catch { /* already closed */ void 0 }
    },
  }
}
