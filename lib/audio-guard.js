import path from 'node:path'
import os from 'node:os'
import { realpath } from 'node:fs/promises'

/**
 * Check whether a target path is strictly located within any of the allowed root directories.
 * Boundary-aware prefix match: /tmp does not allow /tmp-other.
 * @param {string} targetPath
 * @param {string[]} allowedRoots
 * @returns {boolean}
 */
export function isPathUnderRoots(targetPath, allowedRoots) {
  if (!targetPath || !Array.isArray(allowedRoots) || allowedRoots.length === 0) return false
  const normalized = path.resolve(targetPath)

  return allowedRoots.some((root) => {
    if (!root) return false
    const normRoot = path.resolve(root)
    if (normalized === normRoot) return true
    const prefix = normRoot.endsWith(path.sep) ? normRoot : normRoot + path.sep
    return normalized.startsWith(prefix)
  })
}

function expandHomePath(value) {
  const s = String(value || '').trim()
  if (s === '~') return os.homedir()
  if (s.startsWith('~/') || s.startsWith('~\\')) return path.join(os.homedir(), s.slice(2))
  return s
}

/**
 * Return allowed root directories for the transcribe_audio tool.
 * Combines configured audio directories with standard safe locations (.dsh, tmpdir, cwd).
 * @param {object} [cfg]
 * @returns {string[]}
 */
export function getAllowedAudioRoots(cfg) {
  const custom = Array.isArray(cfg?.allowedAudioDirs)
    ? cfg.allowedAudioDirs
    : (Array.isArray(cfg?.allowedAudioRoots) ? cfg.allowedAudioRoots : [])
  const defaults = [
    os.tmpdir(),
    path.join(os.homedir(), '.dsh'),
  ]
  return [...custom, ...defaults].map((d) => path.resolve(expandHomePath(d)))
}

/**
 * Validate audio path before access:
 * 1. Checks lexical path boundary before calling stat or read.
 * 2. Checks realpath to prevent symlink traversal escapes.
 * @param {string} filePath
 * @param {string[]} allowedRoots
 * @returns {Promise<{ resolved: string, real: string }>}
 */
export async function validateAudioPath(filePath, allowedRoots) {
  const raw = expandHomePath(filePath)
  if (!raw) {
    throw new Error('transcribe_audio: file_path is required')
  }

  const resolved = path.resolve(raw)
  const realRoots = await Promise.all(
    (allowedRoots || []).map(async (r) => {
      try {
        return await realpath(r)
      } catch {
        // Root does not exist yet: the lexical path is used for the containment check.
        return path.resolve(r)
      }
    })
  )

  const isUnderLexical = isPathUnderRoots(resolved, allowedRoots)
  const isUnderRealRoots = isPathUnderRoots(resolved, realRoots)
  if (!isUnderLexical && !isUnderRealRoots) {
    throw new Error(`transcribe_audio: path is outside allowed audio directories: ${raw}`)
  }

  let real = ''
  try {
    real = await realpath(resolved)
  } catch (err) {
    throw new Error(`transcribe_audio: file not found: ${raw}`)
  }

  if (!isPathUnderRoots(real, realRoots) && !isPathUnderRoots(real, allowedRoots)) {
    throw new Error(`transcribe_audio: resolved symlink is outside allowed audio directories: ${raw}`)
  }

  return { resolved, real }
}

/**
 * Sniff audio format from magic bytes.
 * Supports WAV, MP3, OGG, FLAC, WebM, and M4A/MP4.
 * @param {Buffer|Uint8Array} buffer
 * @returns {string|null} Detected MIME type or null
 */
export function sniffAudioFormat(buffer) {
  if (!buffer || buffer.length < 4) return null

  // WAV: 'RIFF' .... 'WAVE'
  if (buffer.length >= 12) {
    const riff = String.fromCharCode(buffer[0], buffer[1], buffer[2], buffer[3])
    const wave = String.fromCharCode(buffer[8], buffer[9], buffer[10], buffer[11])
    if (riff === 'RIFF' && wave === 'WAVE') return 'audio/wav'
  }

  // OGG: 'OggS'
  if (String.fromCharCode(buffer[0], buffer[1], buffer[2], buffer[3]) === 'OggS') {
    return 'audio/ogg'
  }

  // FLAC: 'fLaC'
  if (String.fromCharCode(buffer[0], buffer[1], buffer[2], buffer[3]) === 'fLaC') {
    return 'audio/flac'
  }

  // WebM / Matroska: 0x1A 0x45 0xDF 0xA3 (EBML)
  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) {
    const head = Buffer.from(buffer.slice(0, Math.min(buffer.length, 256))).toString('latin1').toLowerCase()
    if (head.includes('matroska')) return null
    return 'audio/webm'
  }

  // MP3: ID3 header or frame sync 0xFF 0xFB/F3/F2
  if (buffer.length >= 3 && String.fromCharCode(buffer[0], buffer[1], buffer[2]) === 'ID3') {
    return 'audio/mpeg'
  }
  if (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0) {
    return 'audio/mpeg'
  }

  // M4A / MP4: '....ftyp'
  if (buffer.length >= 8) {
    const ftyp = String.fromCharCode(buffer[4], buffer[5], buffer[6], buffer[7])
    if (ftyp === 'ftyp') {
      const brand = buffer.length >= 12 ? Buffer.from(buffer.slice(8, 12)).toString('latin1') : ''
      if (isVideoFtypBrand(brand)) return null
      return 'audio/mp4'
    }
  }

  return null
}

function isVideoFtypBrand(brand) {
  const b = String(brand || '')
  if (b.startsWith('qt')) return true
  return /^(isom|iso2|mp41|mp42|avc1|M4V |M4VH|M4VP|3gp[0-9a-z ]|3g2[0-9a-z ]|dash|MSNV|f4v )$/i.test(b)
}

export function isVideoMime(mime) {
  return ['video/mp4', 'video/x-matroska', 'video/quicktime'].includes(String(mime || '').toLowerCase())
}

export function sniffVideoFormat(buffer) {
  if (!buffer || buffer.length < 8) return null
  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) {
    const head = Buffer.from(buffer.slice(0, Math.min(buffer.length, 512))).toString('latin1').toLowerCase()
    if (head.includes('matroska')) return 'video/x-matroska'
    return null
  }
  if (buffer.length >= 12 && String.fromCharCode(buffer[4], buffer[5], buffer[6], buffer[7]) === 'ftyp') {
    const brand = Buffer.from(buffer.slice(8, 12)).toString('latin1')
    if (brand.startsWith('qt')) return 'video/quicktime'
    if (isVideoFtypBrand(brand)) return 'video/mp4'
  }
  return null
}

/**
 * Enforce audio MIME/content validation independently of file extension.
 * @param {Buffer|Uint8Array} buffer
 * @returns {string} Detected audio MIME type
 */
export function validateAudioContent(buffer, options = {}) {
  const mime = sniffAudioFormat(buffer)
  if (mime) return mime
  const video = sniffVideoFormat(buffer)
  if (video) {
    if (options.allowVideoExtraction === false) {
      const err = new Error('video extraction is disabled')
      err.code = 'VIDEO_EXTRACTION_DISABLED'
      throw err
    }
    return video
  }
  throw new Error('transcribe_audio: unsupported or invalid audio file format (magic bytes check failed)')
}
