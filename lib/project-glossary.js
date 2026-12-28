// Read-only project term extraction for workspace-aware dictation glossaries (#483).
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { redactText } from './redact.js'

const MAX_FILES = 160
const MAX_FILE_BYTES = 128 * 1024
const CACHE_TTL_MS = 5 * 60 * 1000
const CACHE_LIMIT = 50
const DEFAULT_MAX_TERMS = 80
const STOP_WORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'any', 'can', 'her', 'was',
  'one', 'our', 'out', 'day', 'get', 'has', 'him', 'his', 'how', 'man', 'new', 'now',
  'old', 'see', 'two', 'way', 'who', 'boy', 'did', 'its', 'let', 'put', 'say', 'she',
  'too', 'use', 'with', 'from', 'this', 'that', 'these', 'those', 'have', 'will', 'into',
  'your', 'their', 'there', 'what', 'when', 'where', 'which', 'while', 'about', 'would',
  'could', 'should', 'also', 'than', 'then', 'them', 'they', 'very', 'just', 'only',
])
const cache = new Map()

export function hashWorkspace(pathValue) {
  return createHash('sha256').update(String(pathValue || '')).digest('hex').slice(0, 16)
}

function workspaceStamp(root) {
  let newest = 0
  for (const rel of ['', 'package.json', 'pyproject.toml', 'Cargo.toml', 'README.md', 'src', 'lib']) {
    try {
      const mtime = fs.statSync(path.join(root, rel)).mtimeMs
      if (mtime > newest) newest = mtime
    } catch { /* optional project entry */ void 0 }
  }
  return newest
}

function isInside(root, target) {
  return target === root || target.startsWith(root + path.sep)
}

function hiddenRelative(rel) {
  return String(rel || '').split(/[\\/]/).some((part) => !part || part.startsWith('.') || part === 'node_modules')
}

function resolveWorkspaceRoot(input) {
  const raw = typeof input === 'string' ? input.trim() : ''
  if (!raw || raw.length > 1024 || /[\u0000-\u001f\u007f]/.test(raw)) throw new Error('invalid workspace')
  let real
  try {
    real = fs.realpathSync(path.resolve(raw))
    if (!fs.statSync(real).isDirectory()) throw new Error('not a directory')
  } catch {
    throw new Error('invalid workspace')
  }
  const mtimeMs = workspaceStamp(real)
  return { root: real, mtimeMs }
}

function safeRealInside(root, candidate) {
  try {
    const real = fs.realpathSync(candidate)
    return isInside(root, real) ? real : null
  } catch { /* missing or unreadable path */ return null }
}

function readProjectText(root, rel, maxBytes = MAX_FILE_BYTES) {
  if (hiddenRelative(rel)) return ''
  const abs = path.resolve(root, rel)
  if (!isInside(root, abs)) return ''
  const real = safeRealInside(root, abs)
  if (!real) return ''
  try {
    const st = fs.statSync(real)
    if (!st.isFile() || st.size > maxBytes) return ''
    return fs.readFileSync(real, 'utf8')
  } catch { /* file became unreadable or disappeared */ return '' }
}

function addTerm(out, seen, raw, maxTerms) {
  if (out.length >= maxTerms) return
  const term = String(raw || '').trim().replace(/^[`'"([{<]+|[`'")\]}>,.;:!?]+$/g, '').replace(/\s+/g, ' ')
  if (term.length < 2 || term.length > 48) return
  if (/^\d+$/.test(term)) return
  if (STOP_WORDS.has(term.toLowerCase())) return
  if (redactText(term).total > 0) return
  const key = term.toLowerCase()
  if (seen.has(key)) return
  seen.add(key)
  out.push(term)
}

function addTokens(out, seen, text, maxTerms) {
  if (!text) return
  const matches = String(text).match(/[@A-Za-z\p{L}][@A-Za-z0-9\p{L}_.\-/]{1,47}/gu) || []
  for (const match of matches) {
    addTerm(out, seen, match, maxTerms)
    if (match.includes('/')) addTerm(out, seen, match.slice(match.lastIndexOf('/') + 1), maxTerms)
  }
}

function addPackageNames(out, seen, names, maxTerms) {
  for (const raw of names) {
    if (out.length >= maxTerms) return
    const name = String(raw || '').trim()
    if (!name) continue
    addTerm(out, seen, name, maxTerms)
    const base = name.includes('/') ? name.slice(name.lastIndexOf('/') + 1) : name
    addTerm(out, seen, base, maxTerms)
  }
}

function parsePackageJson(text, out, seen, maxTerms) {
  try {
    const pkg = JSON.parse(text)
    if (!pkg || typeof pkg !== 'object') return
    addPackageNames(out, seen, [pkg.name], maxTerms)
    for (const field of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
      const deps = pkg[field]
      if (deps && typeof deps === 'object') addPackageNames(out, seen, Object.keys(deps), maxTerms)
    }
    if (pkg.scripts && typeof pkg.scripts === 'object') {
      addPackageNames(out, seen, Object.keys(pkg.scripts), maxTerms)
      for (const value of Object.values(pkg.scripts)) addTokens(out, seen, value, maxTerms)
    }
  } catch { /* malformed manifest */ void 0 }
}

function parsePyproject(text, out, seen, maxTerms) {
  for (const m of text.matchAll(/^\s*name\s*=\s*["']([^"']{2,80})["']/gm)) addTerm(out, seen, m[1], maxTerms)
  const depsBlock = text.match(/dependencies\s*=\s*\[([\s\S]{0,4000}?)\]/)
  if (depsBlock) {
    for (const m of depsBlock[1].matchAll(/["']([A-Za-z0-9_.-]{2,48})(?:\[[^\]]*\])?(?:[<>=!~; ].*)?["']/g)) addTerm(out, seen, m[1], maxTerms)
  }
  let section = ''
  for (const line of text.split(/\r?\n/)) {
    const sec = line.match(/^\s*\[([^\]]+)\]/)
    if (sec) { section = sec[1]; continue }
    if (/scripts|dependencies|project/i.test(section)) {
      const key = line.match(/^\s*([A-Za-z0-9_.-]{2,48})\s*=/)
      if (key) addTerm(out, seen, key[1], maxTerms)
    }
  }
}

function parseCargoToml(text, out, seen, maxTerms) {
  for (const m of text.matchAll(/^\s*name\s*=\s*["']([^"']{2,80})["']/gm)) addTerm(out, seen, m[1], maxTerms)
  let inDeps = false
  for (const line of text.split(/\r?\n/)) {
    const sec = line.match(/^\s*\[([^\]]+)\]/)
    if (sec) { inDeps = /dependencies|dev-dependencies|build-dependencies/i.test(sec[1]); continue }
    if (!inDeps) continue
    const dep = line.match(/^\s*([A-Za-z0-9_-]{2,48})\s*=/)
    if (dep) addTerm(out, seen, dep[1], maxTerms)
  }
}

function parseReadme(text, out, seen, maxTerms) {
  for (const m of text.matchAll(/^#{1,6}\s+(.+)$/gm)) addTokens(out, seen, m[1], maxTerms)
  for (const m of text.matchAll(/`([^`\n]{2,60})`/g)) {
    addTerm(out, seen, m[1], maxTerms)
    addTokens(out, seen, m[1], maxTerms)
  }
}

function collectModuleNames(root, out, seen, maxTerms) {
  let visited = 0
  const queues = ['src', 'lib'].map((dir) => [path.join(root, dir), 0]).filter(([dir]) => fs.existsSync(dir))
  while (queues.length && visited < MAX_FILES && out.length < maxTerms) {
    const [dir, depth] = queues.shift()
    const realDir = safeRealInside(root, dir)
    if (!realDir || !fs.statSync(realDir).isDirectory()) continue
    let entries = []
    try { entries = fs.readdirSync(realDir, { withFileTypes: true }) } catch { continue }
    for (const entry of entries) {
      if (visited >= MAX_FILES || out.length >= maxTerms) break
      if (!entry.name || entry.name.startsWith('.') || entry.name === 'node_modules') continue
      const abs = path.join(realDir, entry.name)
      const real = safeRealInside(root, abs)
      if (!real) continue
      visited += 1
      if (entry.isFile() || entry.isSymbolicLink()) {
        const base = entry.name.replace(/\.[^.]+$/, '')
        addTerm(out, seen, base, maxTerms)
      } else if (entry.isDirectory() && depth < 1) {
        addTerm(out, seen, entry.name, maxTerms)
        queues.push([real, depth + 1])
      }
    }
  }
}

function buildProjectTerms(root, maxTerms) {
  const out = []
  const seen = new Set()
  const pkgText = readProjectText(root, 'package.json')
  if (pkgText) parsePackageJson(pkgText, out, seen, maxTerms)
  const pyText = readProjectText(root, 'pyproject.toml')
  if (pyText) parsePyproject(pyText, out, seen, maxTerms)
  const cargoText = readProjectText(root, 'Cargo.toml')
  if (cargoText) parseCargoToml(cargoText, out, seen, maxTerms)
  const readmeText = readProjectText(root, 'README.md')
  if (readmeText) parseReadme(readmeText, out, seen, maxTerms)
  collectModuleNames(root, out, seen, maxTerms)
  return out.slice(0, maxTerms)
}

export function extractProjectTerms(workspacePath, { maxTerms = DEFAULT_MAX_TERMS, force = false, now = Date.now() } = {}) {
  const { root, mtimeMs } = resolveWorkspaceRoot(workspacePath)
  const limit = Math.max(10, Math.min(200, Math.floor(Number(maxTerms) || DEFAULT_MAX_TERMS)))
  const existing = cache.get(root)
  if (!force && existing && existing.mtimeMs === mtimeMs && (now - existing.at) < CACHE_TTL_MS) {
    return { workspace: hashWorkspace(root), terms: existing.terms.slice(), count: existing.terms.length, cached: true }
  }
  const terms = buildProjectTerms(root, limit)
  cache.set(root, { mtimeMs, at: now, terms })
  if (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next().value
    cache.delete(oldest)
  }
  return { workspace: hashWorkspace(root), terms: terms.slice(), count: terms.length, cached: false }
}

export function clearProjectGlossaryCache() {
  cache.clear()
}
