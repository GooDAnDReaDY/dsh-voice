// Per-project glossary persistence for context-aware transcription.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const MAX_WORDS = 200
const MAX_WORD_LENGTH = 48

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
  return String(value || '').trim().slice(0, 120).replace(/[\u0000-\u001f\u007f]/g, '')
}

export function createGlossaryStore({ file } = {}) {
  const target = file || path.join(os.homedir(), '.dsh', 'state', 'dsh-voice', 'glossary.json')
  let data = { version: 1, projects: {} }

  try {
    if (fs.existsSync(target)) {
      const parsed = JSON.parse(fs.readFileSync(target, 'utf8'))
      if (parsed && typeof parsed === 'object' && parsed.projects && typeof parsed.projects === 'object') {
        data = { version: 1, projects: parsed.projects }
      }
    }
  } catch { /* unreadable glossary starts empty */ }

  function save() {
    try {
      const dir = path.dirname(target)
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(target, JSON.stringify(data), 'utf8')
    } catch { /* best-effort persistence */ }
  }

  function get(key) {
    const id = cleanKey(key)
    if (!id) return []
    return sanitizeGlossaryWords(data.projects[id] || [])
  }

  function merge(key, words) {
    const id = cleanKey(key)
    if (!id) return []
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
