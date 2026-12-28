// Approximate speech-to-text pricing, USD per audio minute.
// Values are estimates for the dashboard, not billing truth.

export const PRICE_PER_MINUTE = {
  deepgram: { 'nova-2': 0.0043, default: 0.0043 },
  groq: { 'whisper-large-v3-turbo': 0.000667, default: 0.000667 },
  hf: { default: 0 },
  openai: { 'whisper-1': 0.006, 'gpt-4o-transcribe': 0.006, 'gpt-4o-mini-transcribe': 0.003, default: 0.006 },
  siliconflow: { default: 0 },
  deepinfra: { default: 0.0002 },
  fireworks: { default: 0.0009 },
  mistral: { default: 0.001 },
  openrouter: { default: 0.002 },
}

const FREE_KINDS = new Set(['local', 'browser'])

export function pricePerMinute(provider, model) {
  const table = PRICE_PER_MINUTE[provider]
  if (!table) return null
  if (model && typeof table[model] === 'number') return table[model]
  return typeof table.default === 'number' ? table.default : null
}

/**
 * @param {{ provider?: string, model?: string, kind?: string, audioMs?: number }} input
 * @returns {{ usd: number, priced: boolean, perMinute: number|null }}
 */
export function estimateCostUsd({ provider, model, kind, audioMs } = {}) {
  // custom providers are not free by definition: without a price table entry they are unpriced (#411).
  if (kind && FREE_KINDS.has(kind)) return { usd: 0, priced: true, perMinute: 0 }
  const rate = pricePerMinute(provider, model)
  if (rate === null) return { usd: 0, priced: false, perMinute: null }
  const minutes = Math.max(0, Number(audioMs) || 0) / 60000
  return { usd: Math.round(rate * minutes * 1e6) / 1e6, priced: true, perMinute: rate }
}

/**
 * Cheapest priced cloud call for an audio duration, used as a lower bound
 * for charging failed attempts that still reached a paid API (#411).
 * @param {string} provider
 * @param {string} model
 * @param {number} audioMs
 * @returns {{ usd: number, priced: boolean }}
 */
export function estimateAttemptCostUsd(provider, model, audioMs) {
  const one = estimateCostUsd({ provider, model, audioMs })
  return { usd: one.usd, priced: one.priced }
}

export function estimateAudioMsFromBytes(bytes, mime) {
  const size = Math.max(0, Number(bytes) || 0)
  if (!size) return 0
  const type = String(mime || '').toLowerCase()
  if (type.includes('wav')) return Math.round((size / 32000) * 1000)
  if (type.includes('mpeg') || type.includes('mp3')) return Math.round((size / 16000) * 1000)
  if (type.includes('ogg') || type.includes('webm') || type.includes('opus')) return Math.round((size / 4000) * 1000)
  return Math.round((size / 4000) * 1000)
}
