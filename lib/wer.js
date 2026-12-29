// Dependency-free WER/CER metrics with RU/EN normalization (#506).

export function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/\u0451/g, '\u0435')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function levenshtein(a, b) {
  const left = Array.isArray(a) ? a : Array.from(String(a || ''))
  const right = Array.isArray(b) ? b : Array.from(String(b || ''))
  const m = left.length
  const n = right.length
  if (m === 0) return n
  if (n === 0) return m
  let prev = new Array(n + 1)
  let cur = new Array(n + 1)
  for (let j = 0; j <= n; j += 1) prev[j] = j
  for (let i = 1; i <= m; i += 1) {
    cur[0] = i
    for (let j = 1; j <= n; j += 1) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost)
    }
    const swap = prev
    prev = cur
    cur = swap
  }
  return prev[n]
}

export function wordErrorRate(reference, hypothesis) {
  const ref = normalizeText(reference).split(' ').filter(Boolean)
  const hyp = normalizeText(hypothesis).split(' ').filter(Boolean)
  if (ref.length === 0) return hyp.length === 0 ? 0 : 1
  return levenshtein(ref, hyp) / ref.length
}

export function characterErrorRate(reference, hypothesis) {
  const ref = normalizeText(reference).replace(/\s+/g, '')
  const hyp = normalizeText(hypothesis).replace(/\s+/g, '')
  const refChars = Array.from(ref)
  const hypChars = Array.from(hyp)
  if (refChars.length === 0) return hypChars.length === 0 ? 0 : 1
  return levenshtein(refChars, hypChars) / refChars.length
}

export function wer(reference, hypothesis) {
  return wordErrorRate(reference, hypothesis)
}

export function cer(reference, hypothesis) {
  return characterErrorRate(reference, hypothesis)
}
