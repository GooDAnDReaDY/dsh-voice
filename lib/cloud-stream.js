// Live cloud streaming (WebSocket) for STT providers (#453).
// Keeps the API key out of the URL: Deepgram receives it via the WebSocket
// subprotocol list `['token', key]`, which works in browsers and in Node.

export const CLOUD_LIVE_PROVIDERS = ['deepgram']

export function isCloudLiveProvider(provider) {
  return CLOUD_LIVE_PROVIDERS.includes(String(provider || '').toLowerCase())
}

/**
 * Pick the cloud provider that can serve a live stream.
 * @param {Array<{provider?: string}>} chain
 * @param {string} [providerSetting] 'auto' or a provider key
 * @returns {string|null}
 */
export function pickCloudLiveProvider(chain, providerSetting = 'auto') {
  const wanted = String(providerSetting || 'auto').toLowerCase()
  const keys = (Array.isArray(chain) ? chain : []).map((e) => String((e && e.provider) || '').toLowerCase())
  if (wanted && wanted !== 'auto') {
    return isCloudLiveProvider(wanted) && keys.includes(wanted) ? wanted : null
  }
  for (const key of keys) {
    if (isCloudLiveProvider(key)) return key
  }
  return null
}

/**
 * Resolve the WebSocket origin from the configured Deepgram HTTP(S) base URL (#465).
 * @param {string} baseUrl
 * @returns {string}
 */
function liveBaseUrl(baseUrl) {
  const fallback = 'wss://api.deepgram.com'
  const raw = String(baseUrl || '').trim()
  if (!raw) return fallback
  try {
    const parsed = new URL(raw)
    if (parsed.protocol === 'http:') parsed.protocol = 'ws:'
    else if (parsed.protocol === 'https:') parsed.protocol = 'wss:'
    else if (parsed.protocol !== 'ws:' && parsed.protocol !== 'wss:') return fallback
    const pathname = parsed.pathname.replace(/\/+$/, '')
    return `${parsed.protocol}//${parsed.host}${pathname}`
  } catch {
    return fallback
  }
}

/**
 * Build the Deepgram live WebSocket URL with query parameters.
 * @param {{ model?: string, language?: string, keywords?: string, diarize?: boolean, baseUrl?: string }} options
 * @returns {string}
 */
export function buildDeepgramLiveUrl({ model = 'nova-2', language = '', keywords = '', diarize = false, baseUrl = '' } = {}) {
  const params = new URLSearchParams()
  params.set('model', String(model || 'nova-2'))
  const lang = String(language || '').trim().toLowerCase()
  if (lang && lang !== 'auto') params.set('language', lang)
  params.set('interim_results', 'true')
  params.set('smart_format', 'true')
  params.set('punctuate', 'true')
  const kw = String(keywords || '').trim()
  if (kw) params.set('keywords', kw.slice(0, 1000))
  if (diarize) params.set('diarize', 'true')
  return `${liveBaseUrl(baseUrl)}/v1/listen?${params.toString()}`
}

/**
 * Open a live transcription stream.
 * @param {object} options
 * @param {string} [options.provider]
 * @param {string} options.apiKey
 * @param {string} [options.model]
 * @param {string} [options.language]
 * @param {string} [options.keywords]
 * @param {string} [options.baseUrl]
 * @param {Function} [options.WebSocketImpl]
 * @param {number} [options.connectTimeoutMs]
 * @param {number} [options.finalizeTimeoutMs]
 * @param {(text: string) => void} [options.onInterim]
 * @param {(info: {text: string, provider: string}) => void} [options.onFinal]
 * @param {(err: Error) => void} [options.onError]
 */
export function createCloudLiveStream({
  provider = 'deepgram',
  apiKey,
  model = 'nova-2',
  language = '',
  keywords = '',
  baseUrl = '',
  WebSocketImpl = globalThis.WebSocket,
  connectTimeoutMs = 15000,
  finalizeTimeoutMs = 8000,
  onInterim = () => {},
  onFinal = () => {},
  onError = () => {},
} = {}) {
  const key = String(provider || '').toLowerCase()
  if (!isCloudLiveProvider(key)) throw new Error(`unsupported live streaming provider: ${provider}`)
  if (!apiKey) throw new Error('missing API key for live streaming')
  if (typeof WebSocketImpl !== 'function') throw new Error('WebSocket is not available in this runtime')

  const url = buildDeepgramLiveUrl({ model, language, keywords, baseUrl })
  let ws
  try {
    ws = new WebSocketImpl(url, ['token', String(apiKey)])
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
    onFinal({ text: (finalText || interimText || '').trim(), provider: key })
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
  const requestClose = () => {
    if (settleTimer) { clearTimeout(settleTimer); settleTimer = null }
    if (!sendNow(JSON.stringify({ type: 'CloseStream' }))) return
    settleTimer = setTimeout(() => done(), finalizeTimeoutMs)
    if (settleTimer && typeof settleTimer.unref === 'function') settleTimer.unref()
  }

  ws.onopen = () => {
    if (connectTimer) { clearTimeout(connectTimer); connectTimer = null }
    opened = true
    const pending = queue.splice(0)
    for (const item of pending) {
      if (finished) return
      if (!sendNow(item)) return
    }
    if (!finished && closeQueued) {
      closeQueued = false
      requestClose()
    }
  }
  ws.onmessage = (event) => {
    if (finished) return
    let data
    try {
      data = JSON.parse(typeof event.data === 'string' ? event.data : String(event.data))
    } catch {
      /* non-JSON frame: ignore */
      return
    }
    if (data && data.type === 'Results') {
      const alt = data.channel && data.channel.alternatives && data.channel.alternatives[0]
      const text = alt && alt.transcript ? String(alt.transcript) : ''
      if (data.is_final) {
        finalText = join(finalText, text)
        interimText = ''
      } else {
        interimText = text
        onInterim(join(finalText, text))
      }
    } else if (data && data.type === 'Error') {
      fail(new Error(String(data.description || data.message || 'live stream error')))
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
    provider: key,
    url,
    isOpen: () => opened && !closed && !finished,
    pushAudio(buf) {
      if (finished || finishing || !buf) return false
      const chunk = Buffer.isBuffer(buf) ? buf : Buffer.from(buf)
      // A WebSocket in CONNECTING rejects send() with InvalidStateError, so audio
      // arriving before onopen is queued and flushed on open (#461).
      if (!opened) {
        queue.push(chunk)
        return true
      }
      return sendNow(chunk)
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
