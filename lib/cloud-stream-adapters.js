// Cloud live streaming adapters: Deepgram, OpenAI Realtime and custom WS (#488).
// Keys never appear in URLs: Deepgram/custom use the WebSocket subprotocol list,
// OpenAI Realtime uses its documented browser subprotocol triplet.

export function liveBaseUrl(baseUrl, fallback = 'wss://api.deepgram.com') {
  const raw = String(baseUrl || '').trim()
  if (!raw) return fallback
  try {
    const parsed = new URL(raw)
    if (parsed.protocol === 'http:') parsed.protocol = 'ws:'
    else if (parsed.protocol === 'https:') parsed.protocol = 'wss:'
    else if (parsed.protocol !== 'ws:' && parsed.protocol !== 'wss:') return fallback
    const pathname = parsed.pathname.replace(/\/+$/, '')
    return `${parsed.protocol}//${parsed.host}${pathname}`
  } catch { return fallback }
}

export function validateCustomWsUrl(raw) {
  const value = String(raw || '').trim()
  if (!value) return false
  try {
    const u = new URL(value)
    if (u.username || u.password) return false
    if (u.protocol === 'wss:') return true
    if (u.protocol !== 'ws:') return false
    const host = u.hostname.toLowerCase()
    return host === 'localhost' || host === '::1' || host === '[::1]' || host === '127.0.0.1'
      || /^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host)
      || /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  } catch { /* malformed URL */ return false }
}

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

function parseJson(raw) {
  try { return JSON.parse(typeof raw === 'string' ? raw : String(raw)) } catch { /* non-JSON frame */ return null }
}

export class DeepgramStreamAdapter {
  constructor({ apiKey, model = 'nova-2', language = '', keywords = '', baseUrl = '' } = {}) {
    this.kind = 'deepgram'
    this.apiKey = apiKey
    this.url = buildDeepgramLiveUrl({ model, language, keywords, baseUrl })
    this.protocols = ['token', String(apiKey || '')]
  }
  onOpenMessages() { return [] }
  encodeAudio(chunk) { return chunk }
  handleMessage(raw) {
    const data = parseJson(raw)
    if (!data) return {}
    if (data.type === 'Results') {
      const alt = data.channel && data.channel.alternatives && data.channel.alternatives[0]
      const text = alt && alt.transcript ? String(alt.transcript) : ''
      if (data.is_final) return { final: text }
      return { interim: text }
    }
    if (data.type === 'Error') return { error: String(data.description || data.message || 'live stream error') }
    return {}
  }
  finishMessages() { return [JSON.stringify({ type: 'CloseStream' })] }
}

export class OpenAIRealtimeStreamAdapter {
  constructor({ apiKey, model = 'gpt-4o-mini-transcribe', language = '', baseUrl = '', convertPcm16 = null } = {}) {
    if (!apiKey) throw new Error('missing API key for live streaming')
    this.kind = 'openai'
    this.apiKey = apiKey
    this.model = model || 'gpt-4o-mini-transcribe'
    this.language = language || ''
    this.convertPcm16 = convertPcm16
    const base = liveBaseUrl(baseUrl || 'https://api.openai.com/v1', 'wss://api.openai.com/v1').replace(/\/+$/, '')
    this.url = `${base}/realtime?intent=transcription`
    this.protocols = ['realtime', `openai-insecure-api-key.${apiKey}`, 'openai-beta.realtime-v1']
  }
  onOpenMessages() {
    return [JSON.stringify({
      type: 'session.update',
      session: {
        type: 'transcription',
        audio: {
          input: {
            format: { type: 'audio/pcm', rate: 24000 },
            transcription: { model: this.model, language: this.language || undefined },
          },
        },
      },
    })]
  }
  encodeAudio(chunk) {
    const encode = (pcm) => JSON.stringify({ type: 'input_audio_buffer.append', audio: Buffer.from(pcm).toString('base64') })
    if (typeof this.convertPcm16 === 'function') {
      return Promise.resolve().then(() => this.convertPcm16(chunk)).then(encode)
    }
    return encode(chunk)
  }
  handleMessage(raw) {
    const data = parseJson(raw)
    if (!data) return {}
    if (data.type === 'error') {
      const err = data.error || {}
      return { error: String(err.message || data.message || 'realtime stream error') }
    }
    if (data.type === 'conversation.item.input_audio_transcription.delta') {
      return { interim: String(data.delta || '') }
    }
    if (data.type === 'conversation.item.input_audio_transcription.completed') {
      return { final: String(data.transcript || '') }
    }
    return {}
  }
  finishMessages() { return [JSON.stringify({ type: 'input_audio_buffer.commit' })] }
}

export class CustomWsStreamAdapter {
  constructor({ wsUrl, apiKey = '', model = '', language = '' } = {}) {
    if (!validateCustomWsUrl(wsUrl)) throw new Error('invalid custom wsUrl')
    this.kind = 'custom'
    this.url = String(wsUrl).trim()
    this.protocols = apiKey ? ['token', String(apiKey)] : undefined
    this.model = model || ''
    this.language = language || ''
  }
  onOpenMessages() {
    return [JSON.stringify({ type: 'start', model: this.model, language: this.language })]
  }
  encodeAudio(chunk) { return chunk }
  handleMessage(raw) {
    const data = parseJson(raw)
    if (!data) return {}
    if (data.type === 'error') return { error: String(data.message || data.error || 'custom stream error') }
    const text = String(data.transcript ?? data.text ?? data.delta ?? '')
    const isFinal = data.is_final === true || data.final === true || data.type === 'final' || data.type === 'transcript.final'
    return isFinal ? { final: text } : { interim: text }
  }
  finishMessages() { return [JSON.stringify({ type: 'finalize' })] }
}

export function createCloudStreamAdapter(kind, options = {}) {
  const key = String(kind || '').toLowerCase()
  if (key === 'deepgram') return new DeepgramStreamAdapter(options)
  if (key === 'openai') return new OpenAIRealtimeStreamAdapter(options)
  if (key === 'custom') return new CustomWsStreamAdapter(options)
  throw new Error(`unsupported live streaming provider: ${kind}`)
}