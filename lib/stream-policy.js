// Decide which chain to use for an interim WebSocket transcription tick.
const LOCAL_ENGINES = new Set(['local-whisper', 'sensevoice', 'browser-webgpu'])

function providerOf(entry) {
  return typeof entry === 'string' ? entry : entry && entry.provider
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
