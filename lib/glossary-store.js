// Per-project glossary and dictation profile persistence (#425, #483).
import fs from 'node:fs'
import path from 'node:path'
import { resolveDshHome } from './kit/dsh-home.js'

const MAX_WORDS = 200
const MAX_WORD_LENGTH = 48
const MAX_PROJECTS = 200
const MAX_PROFILES = 200
const RESERVED_KEYS = new Set(['__proto__', 'constructor', 'prototype'])
const MODES = new Set(['verbatim', 'clean', 'task', 'note', 'bug'])

export function sanitizeGlossaryWords(words, maxWords = MAX_WORDS) {
  if (!Array.isArray(words)) return []
  const seen = new Set()
  const out = []
  for (const raw of words) {
    const word = String(raw || '').trim().replace(/\s+/g, ' ')
    if (word.length < 2 || word.length > MAX_WORD_LENGTH) continue
    const key = word.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(word)
    if (out.length >= maxWords) break
  }
  return out
}

export function sanitizeProjectProfile(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const out = {}
  if (typeof raw.language === 'string') {
    const lang = raw.language.trim().toLowerCase().slice(0, 16)
    if (/^[a-z]{0,3}(?:[-_][a-z0-9]{1,8})?$/.test(lang)) out.language = lang
  }
  if (typeof raw.dictationMode === 'string' && MODES.has(raw.dictationMode)) out.dictationMode = raw.dictationMode
  if (typeof raw.customPrompt === 'string') {
    const prompt = raw.customPrompt.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, 1000)
    if (prompt) out.customPrompt = prompt
  }
  if (Array.isArray(raw.extraTerms)) {
    const terms = sanitizeGlossaryWords(raw.extraTerms, 50)
    if (terms.length) out.extraTerms = terms
  }
  return Object.keys(out).length ? out : null
}

function copyProfile(profile) {
  const clean = sanitizeProjectProfile(profile)
  if (!clean) return null
  if (clean.extraTerms) clean.extraTerms = clean.extraTerms.slice()
  return clean
}

function cleanKey(value) {
  const key = String(value || '').trim().slice(0, 120).replace(/[\u0000-\u001f\u007f]/g, '')
  if (!key || RESERVED_KEYS.has(key)) return ''
  return key
}

function emptyObject() {
  return Object.create(null)
}

function copyProjects(source) {
  const out = emptyObject()
  if (!source || typeof source !== 'object') return out
  for (const key of Object.keys(source)) {
    const id = cleanKey(key)
    if (!id || out[id]) continue
    if (Object.keys(out).length >= MAX_PROJECTS) break
    out[id] = sanitizeGlossaryWords(source[key])
  }
  return out
}

function copyProfiles(source) {
  const out = emptyObject()
  if (!source || typeof source !== 'object') return out
  for (const key of Object.keys(source)) {
    const id = cleanKey(key)
    if (!id || out[id]) continue
    if (Object.keys(out).length >= MAX_PROFILES) break
    const clean = copyProfile(source[key])
    if (clean) out[id] = clean
  }
  return out
}

export function createGlossaryStore({ file } = {}) {
  const stateRoot = resolveDshHome(process.env)
  const target = file || path.join(stateRoot, 'state', 'dsh-voice', 'glossary.json')
  let data = { version: 2, projects: emptyObject(), profiles: emptyObject() }

  try {
    if (fs.existsSync(target)) {
      const parsed = JSON.parse(fs.readFileSync(target, 'utf8'))
      if (parsed && typeof parsed === 'object') {
        data = {
          version: 2,
          projects: copyProjects(parsed.projects),
          profiles: copyProfiles(parsed.profiles),
        }
      }
    }
  } catch (err) {
    console.warn('[dsh-voice:glossary] failed to load glossary, starting empty:', err?.message || err)
  }

  function save() {
    try {
      const dir = path.dirname(target)
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
      const tmp = `${target}.${process.pid}.tmp`
      fs.writeFileSync(tmp, JSON.stringify(data), { encoding: 'utf8', mode: 0o600 })
      fs.renameSync(tmp, target)
    } catch (err) {
      console.warn('[dsh-voice:glossary] failed to persist glossary:', err?.message || err)
    }
  }

  function get(key) {
    const id = cleanKey(key)
    if (!id) return []
    return sanitizeGlossaryWords(data.projects[id] || [])
  }

  function merge(key, words) {
    const id = cleanKey(key)
    if (!id) return []
    if (!data.projects[id] && Object.keys(data.projects).length >= MAX_PROJECTS) return []
    const merged = sanitizeGlossaryWords([...(data.projects[id] || []), ...(Array.isArray(words) ? words : [])])
    data.projects[id] = merged
    save()
    return merged
  }

  function remove(key) {
    const id = cleanKey(key)
    if (!id) return false
    if (!Object.prototype.hasOwnProperty.call(data.projects, id)) return false
    delete data.projects[id]
    save()
    return true
  }

  function list() {
    return Object.keys(data.projects)
  }

  function getProfile(key) {
    const id = cleanKey(key)
    if (!id) return null
    return data.profiles[id] ? copyProfile(data.profiles[id]) : null
  }

  function setProfile(key, patch) {
    const id = cleanKey(key)
    if (!id) return null
    const cleanPatch = sanitizeProjectProfile(patch)
    if (!cleanPatch) return data.profiles[id] ? copyProfile(data.profiles[id]) : null
    if (!data.profiles[id] && Object.keys(data.profiles).length >= MAX_PROFILES) return null
    const merged = copyProfile({ ...(data.profiles[id] || {}), ...cleanPatch })
    if (!merged) return null
    data.profiles[id] = merged
    save()
    return copyProfile(merged)
  }

  function removeProfile(key) {
    const id = cleanKey(key)
    if (!id || !Object.prototype.hasOwnProperty.call(data.profiles, id)) return false
    delete data.profiles[id]
    save()
    return true
  }

  function listProfiles() {
    return Object.keys(data.profiles)
  }

  return { get, merge, remove, list, getProfile, setProfile, removeProfile, listProfiles }
}
