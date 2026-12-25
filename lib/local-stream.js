// Incremental local streaming: continuous interim text from the local HTTP engines (#457).
// The accumulated audio buffer is re-transcribed in windows by the existing local
// chain; the final pass in stream-routes stays unchanged.

export const LOCAL_STREAM_MIN_INTERVAL_MS = 250
export const LOCAL_STREAM_MAX_INTERVAL_MS = 5000
export const LOCAL_STREAM_DEFAULT_INTERVAL_MS = 700
export const LOCAL_STREAM_MAX_WINDOW_MS = 30000
// Rough byte rate of browser opus/webm audio used to convert the window to bytes.
const BYTES_PER_SECOND = 4000
const MIN_AUDIO_BYTES = 1200

export function normalizeLocalStreamInterval(value) {
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return LOCAL_STREAM_DEFAULT_INTERVAL_MS
  return Math.min(LOCAL_STREAM_MAX_INTERVAL_MS, Math.max(LOCAL_STREAM_MIN_INTERVAL_MS, Math.round(n)))
}

/**
 * Length of the shared leading part of two strings.
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function commonPrefixLength(a, b) {
  const x = String(a || '')
  const y = String(b || '')
  const limit = Math.min(x.length, y.length)
  let i = 0
  while (i < limit && x[i] === y[i]) i += 1
  return i
}

/**
 * Reconcile a fresh interim transcript with the one already shown to the user.
 * Engines re-transcribe an incremental buffer, so the new text normally extends
 * the previous one; if the engine dropped the tail we keep the longer shown text.
 * @param {string} previousText
 * @param {string} nextText
 * @returns {{ text: string, changed: boolean }}
 */
export function reconcileStreamText(previousText, nextText) {
  const prev = String(previousText || '').trim()
  const next = String(nextText || '').trim()
  if (!next) return { text: prev, changed: false }
  if (!prev) return { text: next, changed: true }
  if (next === prev) return { text: prev, changed: false }
  if (next.startsWith(prev)) return { text: next, changed: true }
  if (prev.startsWith(next)) return { text: prev, changed: false }
  // Different wording for the same window: the newest transcript wins.
  return { text: next, changed: true }
}

/**
 * Incremental interim transcriber for the WebSocket stream (#457).
 * @param {object} options
 * @param {(modeCfg: object, bytes: Buffer, mime: string, signal: AbortSignal|null) => Promise<{text?: string, provider?: string}>} options.transcribe
 * @param {() => object} options.getModeCfg
 * @param {() => string} options.getMime
 * @param {number} [options.intervalMs]
 * @param {number} [options.maxWindowMs]
 * @param {(info: {text: string, provider: string, kind: string}) => void} [options.onInterim]
 * @param {(err: Error) => void} [options.onError]
 * @param {{ setInterval: Function, clearInterval: Function }} [options.timers]
 */
export function createLocalStreamTranscriber({
  transcribe,
  getModeCfg,
  getMime,
  intervalMs,
  maxWindowMs = LOCAL_STREAM_MAX_WINDOW_MS,
  onInterim,
  onError,
  timers = { setInterval, clearInterval },
}) {
  const step = normalizeLocalStreamInterval(intervalMs)
  const windowMs = Number(maxWindowMs) > 0 ? Number(maxWindowMs) : LOCAL_STREAM_MAX_WINDOW_MS
  const maxBytes = Math.max(MIN_AUDIO_BYTES, Math.round((windowMs / 1000) * BYTES_PER_SECOND))
  let chunks = []
  let bytes = 0
  let timer = null
  let inFlight = false
  let stopped = false
  let shown = ''

  const emitError = (err) => {
    if (typeof onError === 'function') {
      onError(err instanceof Error ? err : new Error(String(err)))
    }
  }

  async function tick() {
    if (stopped || inFlight || bytes < MIN_AUDIO_BYTES) return
    // The interim window is bounded: once the buffer is longer, the interim text
    // freezes and the final request transcribes everything.
    if (bytes > maxBytes) return
    inFlight = true
    const buf = Buffer.concat(chunks)
    try {
      const out = await transcribe(getModeCfg(), buf, getMime(), null)
      if (stopped || !out || typeof out.text !== 'string') return
      const rec = reconcileStreamText(shown, out.text)
      if (rec.changed) {
        shown = rec.text
        if (typeof onInterim === 'function') {
          onInterim({ text: shown, provider: out.provider || 'local', kind: 'local-stream' })
        }
      }
    } catch (err) {
      emitError(err)
    } finally {
      inFlight = false
    }
  }

  function start() {
    if (timer || stopped) return
    timer = timers.setInterval(() => { tick() }, step)
    if (timer && typeof timer.unref === 'function') timer.unref()
  }

  function push(chunk) {
    if (stopped || !chunk || !chunk.length) return
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
    bytes += chunk.length
    if (!timer) start()
  }

  function stop() {
    stopped = true
    if (timer) {
      timers.clearInterval(timer)
      timer = null
    }
  }

  return {
    start,
    push,
    stop,
    tick,
    getText: () => shown,
    snapshot: () => ({ bytes, intervalMs: step, windowMs, maxBytes, running: Boolean(timer) }),
  }
}
