// Per-project glossary persistence for context-aware transcription.
import fs from 'node:fs'
import path from 'node:path'
import { resolveDshHome } from './kit/dsh-home.js'

const MAX_WORDS = 200
const MAX_WORD_LENGTH = 48
const MAX_PROJECTS = 200
const RESERVED_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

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

function cleanKey(value) {
  const key = String(value || '').trim().slice(0, 120).replace(/[\u0000-\u001f\u007f]/g, '')
  // Prototype-polluting names must never become project keys (#425).
  if (!key || RESERVED_KEYS.has(key)) return ''
  return key
}

function emptyProjects() {
  return Object.create(null)
}

function copyProjects(source) {
  const out = emptyProjects()
  if (!source || typeof source !== 'object') return out
  for (const key of Object.keys(source)) {
    const id = cleanKey(key)
    if (!id || out[id]) continue
    if (Object.keys(out).length >= MAX_PROJECTS) break
    out[id] = sanitizeGlossaryWords(source[key])
  }
  return out
}

export function createGlossaryStore({ file } = {}) {
  const stateRoot = resolveDshHome(process.env)
  const target = file || path.join(stateRoot, 'state', 'dsh-voice', 'glossary.json')
  let data = { version: 1, projects: emptyProjects() }

  try {
    if (fs.existsSync(target)) {
      const parsed = JSON.parse(fs.readFileSync(target, 'utf8'))
      if (parsed && typeof parsed === 'object' && parsed.projects && typeof parsed.projects === 'object') {
        data = { version: 1, projects: copyProjects(parsed.projects) }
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
      // Atomic write with owner-only permissions (#425).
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

  return { get, merge, remove, list }
}
