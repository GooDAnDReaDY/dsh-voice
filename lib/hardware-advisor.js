// Read-only hardware diagnostics and local model recommendations (#489).
import os from 'node:os'
import { execFile as execFileCb } from 'node:child_process'
import { readFile as readFileCb } from 'node:fs'

const ACCELERATORS = new Set(['cuda', 'metal', 'cpu'])

function defaultExecFile(file, args, opts) {
  return new Promise((resolve, reject) => {
    execFileCb(file, args, { timeout: opts.timeoutMs, maxBuffer: opts.maxBuffer, windowsHide: true }, (err, stdout, stderr) => {
      if (err) {
        err.code = err.code || 'exec'
        reject(err)
        return
      }
      resolve({ stdout: String(stdout || ''), stderr: String(stderr || '') })
    })
  })
}

function defaultReadFile(file) {
  return new Promise((resolve, reject) => {
    readFileCb(file, 'utf8', (err, data) => (err ? reject(err) : resolve(data)))
  })
}

function detectCpuFeatures(cpuinfoText, arch) {
  const text = String(cpuinfoText || '').toLowerCase()
  return {
    avx2: arch !== 'arm64' && /(?:^|\s)avx2(?:\s|$)/.test(text),
    neon: arch === 'arm64',
  }
}

export function createHardwareAdvisor({
  osImpl = os,
  execFileImpl = defaultExecFile,
  readFileImpl = defaultReadFile,
  platform = process.platform,
  arch = process.arch,
  now = () => Date.now(),
  cacheTtlMs = 300000,
  cpuinfoPath = '/proc/cpuinfo',
} = {}) {
  let cached = null
  let cachedAt = 0

  function clearCache() {
    cached = null
    cachedAt = 0
  }

  async function collectHardwareInfo() {
    const t = now()
    if (cached && t - cachedAt < cacheTtlMs) return { ...cached }
    const cpus = typeof osImpl.cpus === 'function' ? osImpl.cpus() : []
    const cores = Math.max(1, Number(Array.isArray(cpus) ? cpus.length : 1) || 1)
    const totalBytes = Math.max(0, Number(typeof osImpl.totalmem === 'function' ? osImpl.totalmem() : 0) || 0)
    const rawFree = typeof osImpl.freemem === 'function' ? Number(osImpl.freemem()) : NaN
    const freeBytes = Number.isFinite(rawFree) ? Math.max(0, Math.min(totalBytes, rawFree)) : totalBytes
    const ramGb = Math.round((totalBytes / 1073741824) * 10) / 10
    const availableRamGb = Math.round((freeBytes / 1073741824) * 10) / 10
    let cpuinfoText = ''
    try { cpuinfoText = await readFileImpl(cpuinfoPath) } catch { /* /proc/cpuinfo is optional */ void 0 }
    const features = detectCpuFeatures(cpuinfoText, arch)
    let accelerator = 'cpu'
    if (platform === 'darwin' && arch === 'arm64') {
      accelerator = 'metal'
    } else if (platform !== 'darwin') {
      try {
        const r = await execFileImpl('nvidia-smi', ['--query-gpu=name', '--format=csv,noheader'], { timeoutMs: 1000, maxBuffer: 4096 })
        if (r && String(r.stdout || '').trim()) accelerator = 'cuda'
      } catch { /* nvidia-smi missing or failed: CPU fallback */ void 0 }
    }
    cached = { arch: String(arch || 'unknown'), cores, ramGb, availableRamGb, accelerator, avx2: features.avx2, neon: features.neon }
    cachedAt = t
    return { ...cached }
  }

  function recommendModel(hardware, model) {
    const hw = hardware || {}
    const ramGb = Number(hw.ramGb) || 0
    const entry = model || {}
    const ramMb = Number(entry.ramMb) || Math.max(64, Math.ceil((Number(entry.expectedBytes) || 0) / 1024 / 1024 * 1.5))
    const diskMb = Number(entry.diskMb) || Math.max(1, Math.ceil((Number(entry.expectedBytes) || 0) / 1024 / 1024))
    const gpuBenefit = entry.gpuBenefit === true
    const accel = hw.accelerator === 'cuda' || hw.accelerator === 'metal' ? hw.accelerator : 'cpu'
    const capability = accel !== 'cpu' ? (gpuBenefit ? 12 : 4) : ((hw.avx2 || hw.neon) ? 3 : 1)
    const coreFactor = Number(hw.cores || 1) >= 4 ? 1 : 1.8
    const estimatedRtf = Math.round(Math.max(0.05, Math.min(3, (ramMb / (2000 * capability)) * coreFactor)) * 100) / 100
    const effectiveRamGb = Number.isFinite(Number(hw.availableRamGb)) ? Math.min(ramGb, Math.max(0, Number(hw.availableRamGb))) : ramGb
    let status = 'compatible'
    if (effectiveRamGb > 0 && ramMb > effectiveRamGb * 1024) status = 'insufficient_ram'
    else if (effectiveRamGb > 0 && ramMb > effectiveRamGb * 1024 * 0.5) status = 'heavy'
    else if ((accel !== 'cpu' || hw.avx2 || hw.neon) && Number(hw.cores || 0) >= 4 && estimatedRtf <= 0.5) status = 'recommended'
    return { status, estimatedRtf, ramMb, diskMb, gpuBenefit, accelerator: accel }
  }

  function recommendCatalog(hardware, entries) {
    const out = {}
    for (const entry of Array.isArray(entries) ? entries : []) {
      if (!entry || !entry.id) continue
      out[entry.id] = recommendModel(hardware, entry)
    }
    return out
  }

  return { collectHardwareInfo, recommendModel, recommendCatalog, clearCache }
}

export function hardwareSummary(hw) {
  return {
    arch: String((hw && hw.arch) || 'unknown'),
    cores: Number((hw && hw.cores) || 1),
    ramGb: Number((hw && hw.ramGb) || 0),
    accelerator: ACCELERATORS.has(hw && hw.accelerator) ? hw.accelerator : 'cpu',
  }
}

export const defaultHardwareAdvisor = createHardwareAdvisor()
