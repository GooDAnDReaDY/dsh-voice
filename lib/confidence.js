// Word-level confidence normalization, filtering and redaction (#495).
const MAX_WORDS = 2000
const MAX_WORD_LEN = 100

function normalizeConfidence(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return null
  const scaled = n > 1 && n <= 100 ? n / 100 : n
  return Math.max(0, Math.min(1, scaled))
}

export function normalizeConfidenceWords(rawWords) {
  if (!Array.isArray(rawWords)) return []
  const out = []
  for (const raw of rawWords.slice(0, MAX_WORDS)) {
    if (!raw || typeof raw !== 'object') continue
    const word = String(raw.word ?? raw.text ?? raw.punctuated_word ?? '').trim().slice(0, MAX_WORD_LEN)
    if (!word) continue
    const confidence = normalizeConfidence(raw.confidence ?? raw.probability ?? raw.p)
    if (confidence === null) continue
    const item = { word, confidence }
    const start = Number(raw.start)
    const end = Number(raw.end)
    if (Number.isFinite(start)) item.start = start
    if (Number.isFinite(end)) item.end = end
    out.push(item)
  }
  return out
}

export function normalizeWhisperWords(data) {
  if (!data || typeof data !== 'object') return []
  const list = []
  if (Array.isArray(data.words)) list.push(...data.words)
  if (Array.isArray(data.segments)) {
    for (const seg of data.segments.slice(0, 500)) {
      if (!seg || typeof seg !== 'object') continue
      const words = Array.isArray(seg.words) ? seg.words : (Array.isArray(seg.tokens) ? seg.tokens : [])
      const fallback = typeof seg.avg_logprob === 'number' && Number.isFinite(seg.avg_logprob)
        ? Math.exp(seg.avg_logprob) : null
      for (const raw of words) {
        if (!raw || typeof raw !== 'object') continue
        const copy = { ...raw }
        if (copy.confidence === undefined && copy.probability === undefined && copy.p === undefined && fallback !== null) {
          copy.confidence = fallback
        }
        if (copy.word === undefined && copy.text !== undefined) copy.word = copy.text
        list.push(copy)
      }
    }
  }
  return normalizeConfidenceWords(list)
}

export function filterLowConfidenceWords(words, threshold = 0.65) {
  const t = Number(threshold)
  const limit = Number.isFinite(t) && t >= 0 ? t : 0.65
  return (Array.isArray(words) ? words : []).filter((w) => w && typeof w.confidence === 'number' && w.confidence < limit)
}

export function computeLowConfidenceWords(words, cfg = {}, redactTextFn = null) {
  const t = Number(cfg && cfg.confidenceThreshold)
  const threshold = Number.isFinite(t) && t >= 0 ? t : 0.65
  const safe = redactConfidenceWords(words, redactTextFn, !(cfg && cfg.redactPII === false))
  return filterLowConfidenceWords(safe, threshold)
}

export function redactConfidenceWords(words, redactText, enabled = true) {
  if (!enabled || typeof redactText !== 'function') return Array.isArray(words) ? words : []
  return (Array.isArray(words) ? words : []).map((w) => {
    if (!w || typeof w.word !== 'string') return w
    try {
      const r = redactText(w.word)
      if (r && r.total > 0) return { ...w, word: r.text }
    } catch { /* best-effort redaction */ void 0 }
    return w
  })
}
