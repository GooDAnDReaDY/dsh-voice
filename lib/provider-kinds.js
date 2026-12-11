// Provider privacy classes: local / browser / cloud / custom.
import { PRESET_KEYS } from './providers.js'

export const PROVIDER_KINDS = {
  browser: 'browser',
  'browser-webgpu': 'browser',
  'local-whisper': 'local',
  sensevoice: 'local',
  deepgram: 'cloud',
  groq: 'cloud',
  hf: 'cloud',
  ...Object.fromEntries(PRESET_KEYS.map((key) => [key, 'cloud'])),
}

export function providerKind(key, customKeys = []) {
  if (!key) return 'unknown'
  if (PROVIDER_KINDS[key]) return PROVIDER_KINDS[key]
  return Array.isArray(customKeys) && customKeys.includes(key) ? 'custom' : 'cloud'
}

export function isCloudKind(kind) {
  return kind === 'cloud' || kind === 'custom'
}

export function chainHasCloud(chain = [], customKeys = []) {
  return chain.some((entry) => {
    const key = typeof entry === 'string' ? entry : entry && entry.provider
    return isCloudKind(providerKind(key, customKeys))
  })
}

export function chainKinds(chain = [], customKeys = []) {
  const out = {}
  for (const entry of chain) {
    const key = typeof entry === 'string' ? entry : entry && entry.provider
    if (key) out[key] = providerKind(key, customKeys)
  }
  return out
}
