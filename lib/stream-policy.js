// Decide which chain to use for an interim WebSocket transcription tick.
import { providerKind } from './provider-kinds.js'
const LOCAL_ENGINES = new Set(['local-whisper', 'sensevoice', 'browser-webgpu'])

function providerOf(entry) {
  return typeof entry === 'string' ? entry : entry && entry.provider
}

export function selectRefineChain({ modeChain = [], refineChain = [], refine = false, localOnly = false, customKeys = [] } = {}) {
  const source = (refine && Array.isArray(refineChain) && refineChain.length > 0) ? refineChain : modeChain
  let chain = (Array.isArray(source) ? source : [])
    .map((entry) => (typeof entry === 'string' ? { provider: entry, model: '' } : entry))
    .filter((entry) => entry && typeof entry === 'object' && typeof entry.provider === 'string' && entry.provider.trim())
  if (localOnly) {
    chain = chain.filter((entry) => {
      const kind = providerKind(entry.provider, customKeys)
      return kind === 'local' || kind === 'browser'
    })
  }
  return chain
}

export function interimPlan({
  chain = [],
  localAlive = false,
  cloudInterim = false,
  localOnly = false,
  now = Date.now(),
  lastCloudAt = 0,
  intervalMs = 1500,
} = {}) {
  const entries = Array.isArray(chain) ? chain : []
  const localChain = entries.filter((entry) => LOCAL_ENGINES.has(providerOf(entry)))
  if (localChain.length > 0 && localAlive) {
    return { kind: 'local', chain: localChain, cloudAt: lastCloudAt }
  }
  if (!cloudInterim || localOnly) return null
  if (now - lastCloudAt < Math.max(250, Number(intervalMs) || 1500)) return null
  const cloudChain = entries.filter((entry) => {
    const key = providerOf(entry)
    return key && !LOCAL_ENGINES.has(key)
  })
  if (cloudChain.length === 0) return null
  return { kind: 'cloud', chain: cloudChain, cloudAt: now }
}
