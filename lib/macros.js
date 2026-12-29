// lib/macros.js — Dynamic voice action macros parsing & substitution (#167, #355, #491)
const MAX_MACRO_INPUT = 2000
const MAX_MACRO_TRIGGER = 300
const MAX_SLOTS = 8
const BUILTINS = new Set(['date', 'time', 'mode'])

export const MACRO_PRESETS = [
  {
    id: 'code-review',
    name: '\u041a\u043e\u0434-\u0440\u0435\u0432\u044c\u044e',
    trigger: '\u0441\u0434\u0435\u043b\u0430\u0439 \u0440\u0435\u0432\u044c\u044e',
    template: '\u041f\u0440\u043e\u0432\u0435\u0434\u0438 \u0442\u0449\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043a\u043e\u0434-\u0440\u0435\u0432\u044c\u044e \u0438\u0437\u043c\u0435\u043d\u0435\u043d\u0438\u0439: \u043d\u0430\u0439\u0434\u0438 \u0431\u0430\u0433\u0438, \u0440\u0438\u0441\u043a\u0438 \u0438 \u043f\u0440\u0435\u0434\u043b\u043e\u0436\u0438 \u043a\u043e\u043d\u043a\u0440\u0435\u0442\u043d\u044b\u0435 \u0438\u0441\u043f\u0440\u0430\u0432\u043b\u0435\u043d\u0438\u044f.',
    autoSend: false,
  },
  {
    id: 'bug-report',
    name: '\u0411\u0430\u0433-\u0440\u0435\u043f\u043e\u0440\u0442',
    trigger: '\u0437\u0430\u0432\u0435\u0434\u0438 \u0431\u0430\u0433',
    template: '\u041e\u0444\u043e\u0440\u043c\u0438 \u0431\u0430\u0433-\u0440\u0435\u043f\u043e\u0440\u0442: \u043f\u0440\u043e\u0431\u043b\u0435\u043c\u0430, \u0448\u0430\u0433\u0438 \u0432\u043e\u0441\u043f\u0440\u043e\u0438\u0437\u0432\u0435\u0434\u0435\u043d\u0438\u044f, \u043e\u0436\u0438\u0434\u0430\u0435\u043c\u043e\u0435 \u0438 \u0444\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435.\n\n{text}',
    autoSend: false,
  },
  {
    id: 'run-tests',
    name: '\u0417\u0430\u043f\u0443\u0441\u043a \u0442\u0435\u0441\u0442\u043e\u0432',
    trigger: '\u0437\u0430\u043f\u0443\u0441\u0442\u0438 \u0442\u0435\u0441\u0442\u044b',
    template: '\u0417\u0430\u043f\u0443\u0441\u0442\u0438 \u0442\u0435\u0441\u0442\u044b \u0438 \u0438\u0441\u043f\u0440\u0430\u0432\u044c \u043f\u0430\u0434\u0435\u043d\u0438\u044f: {text}',
    autoSend: false,
  },
  {
    id: 'commit',
    name: '\u041a\u043e\u043c\u043c\u0438\u0442',
    trigger: '\u0437\u0430\u043a\u043e\u043c\u043c\u0438\u0442\u044c',
    template: '\u0421\u0444\u043e\u0440\u043c\u0438\u0440\u0443\u0439 commit message \u0438 \u0437\u0430\u043a\u043e\u043c\u043c\u0438\u0442\u044c \u0438\u0437\u043c\u0435\u043d\u0435\u043d\u0438\u044f: {text}',
    autoSend: false,
  },
]

function escapeRegex(string) {
  return String(string).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function normalizeMacroPhrase(str) {
  return String(str || '')
    .trim()
    .toLowerCase()
    .replace(/[.,!?:;]+$/g, '')
    .replace(/^[.,!?:;]+/g, '')
    .trim()
}

export function isDestructiveSlashCommand(text) {
  return /^\/(?:clear|reset|compact|new|delete|quit|exit)\b/i.test(String(text || '').trim())
}

function builtinValue(name, options) {
  const now = options && options.now !== undefined ? new Date(options.now) : new Date()
  const safeDate = Number.isNaN(now.getTime()) ? new Date() : now
  if (name === 'date') return safeDate.toISOString().slice(0, 10)
  if (name === 'time') return safeDate.toISOString().slice(11, 16)
  if (name === 'mode') return String((options && options.mode) || 'clean')
  return ''
}

function renderTemplate(template, slots, rest, options, allowLegacyRest) {
  let out = String(template || '')
  out = out.replace(/\{\{text\}\}/g, rest)
  out = out.replace(/\{([a-zA-Z][a-zA-Z0-9_]*)\}/g, (full, rawName) => {
    const name = String(rawName)
    const lower = name.toLowerCase()
    if (Object.prototype.hasOwnProperty.call(slots, lower)) return slots[lower]
    if (BUILTINS.has(lower)) return builtinValue(lower, options)
    if (lower === 'text' || lower === 'input') {
      if (Object.prototype.hasOwnProperty.call(slots, lower)) return slots[lower]
      return allowLegacyRest ? rest : ''
    }
    return full
  })
  return out.trim()
}

function normalizeToken(word) {
  return String(word || '').toLowerCase().replace(/^[.,!?:;]+|[.,!?:;]+$/g, '')
}

function buildSlotPlan(macroTrigger, options) {
  const trig = normalizeMacroPhrase(macroTrigger)
  if (!trig || trig.length > MAX_MACRO_TRIGGER) return null
  const parts = []
  let hasSlot = false
  let slotCount = 0
  for (const token of trig.split(/\s+/).filter(Boolean)) {
    const m = /^[.,!?:;]*\{([a-z][a-z0-9_]*)\}[.,!?:;]*$/i.exec(token)
    if (!m) {
      parts.push({ slot: null, text: token })
      continue
    }
    const name = m[1].toLowerCase()
    if (BUILTINS.has(name)) {
      for (const word of builtinValue(name, options).split(/\s+/).filter(Boolean)) parts.push({ slot: null, text: word })
      continue
    }
    hasSlot = true
    slotCount += 1
    if (slotCount > MAX_SLOTS) return null
    parts.push({ slot: name })
  }
  return hasSlot && parts.length > 0 ? { parts } : null
}

function matchSlotPlan(plan, candidate) {
  const rawTokens = String(candidate || '').trim().split(/\s+/).filter(Boolean)
  const tokens = rawTokens.map((raw) => ({ raw, norm: normalizeToken(raw) }))
  const slots = {}
  let ti = 0
  for (let pi = 0; pi < plan.parts.length; pi += 1) {
    const part = plan.parts[pi]
    if (!part.slot) {
      if (ti >= tokens.length || tokens[ti].norm !== normalizeToken(part.text)) return null
      ti += 1
      continue
    }
    const next = plan.parts[pi + 1]
    if (!next) {
      if (ti >= tokens.length) return null
      slots[part.slot] = rawTokens.slice(ti).join(' ').trim()
      ti = tokens.length
      continue
    }
    if (next.slot) {
      if (ti >= tokens.length) return null
      slots[part.slot] = rawTokens[ti]
      ti += 1
      continue
    }
    const target = normalizeToken(next.text)
    let j = ti + 1
    while (j < tokens.length && tokens[j].norm !== target) j += 1
    if (j >= tokens.length) return null
    const value = rawTokens.slice(ti, j).join(' ').trim()
    if (!value) return null
    slots[part.slot] = value
    ti = j + 1
    pi += 1
  }
  if (ti !== tokens.length) return null
  return slots
}

function resolveMatch(text, macros, options) {
  const original = String(text || '')
  if (!original || !Array.isArray(macros) || macros.length === 0) return null
  const cleanText = original.trim()
  if (cleanText.length > MAX_MACRO_INPUT) return null
  const normText = normalizeMacroPhrase(cleanText)
  const candidate = cleanText.replace(/[.,!?:;]+$/g, '').trim()

  for (let i = 0; i < macros.length; i += 1) {
    const macro = macros[i]
    if (!macro || typeof macro.trigger !== 'string' || !macro.template) continue
    const trig = normalizeMacroPhrase(macro.trigger)
    if (!trig) continue
    const template = String(macro.template).trim()

    // 1. Named slot trigger (deterministic linear token matcher, no regex backtracking).
    if (/\{[a-zA-Z][a-zA-Z0-9_]*\}/.test(trig)) {
      const plan = buildSlotPlan(macro.trigger, options)
      if (!plan) continue
      const slots = matchSlotPlan(plan, candidate)
      if (!slots) continue
      const output = renderTemplate(template, slots, '', options, false)
      return { macroIndex: i, trigger: macro.trigger, slots, output, template }
    }

    // 2. Legacy exact match.
    if (normText === trig) {
      const output = renderTemplate(template, {}, '', options, false)
      return { macroIndex: i, trigger: macro.trigger, slots: {}, output, template }
    }

    // 3. Legacy prefix match.
    const words = trig.split(/\s+/).filter(Boolean)
    if (words.length === 0) continue
    const wordsPattern = words.map((w) => escapeRegex(w)).join('\\s+')
    const prefixRegex = new RegExp('^[\\s.,!?:;]*' + wordsPattern + '(?:[\\s.,!?:;\\-]+|$)', 'i')
    const pm = cleanText.match(prefixRegex)
    if (pm) {
      const rest = cleanText.slice(pm[0].length).replace(/^[\s.,!?:;\-]+/, '').trim()
      const hasPlaceholder = template.includes('{{text}}') || template.includes('{text}') || template.includes('{input}')
      const output = hasPlaceholder
        ? renderTemplate(template, {}, rest, options, true)
        : (rest ? (template + '\n' + rest) : template)
      return { macroIndex: i, trigger: macro.trigger, slots: {}, output, template }
    }
  }
  return null
}

/**
 * Diagnostic macro evaluation (#491).
 * @returns {{matched: boolean, macroIndex: number|null, trigger: string, slots: Record<string,string>, output: string, autoSend: boolean, needsConfirm: boolean}}
 */
export function testVoiceMacros(text, macros, options = {}) {
  const source = String(text || '').trim()
  const found = resolveMatch(text, macros, options || {})
  if (!found) {
    return { matched: false, macroIndex: null, trigger: '', slots: {}, output: source, autoSend: false, needsConfirm: false }
  }
  const macro = Array.isArray(macros) ? macros[found.macroIndex] : null
  const autoSend = Boolean(macro && macro.autoSend === true)
  const needsConfirm = autoSend && isDestructiveSlashCommand(found.output)
  return {
    matched: true,
    macroIndex: found.macroIndex,
    trigger: found.trigger,
    slots: found.slots,
    output: found.output,
    autoSend,
    needsConfirm,
  }
}

/**
 * Apply configured voice macros to recognized text.
 * @param {string} text Raw speech recognition output
 * @param {Array<{trigger: string, template: string, autoSend?: boolean}>} macros Configured voice macros
 * @param {{now?: any, mode?: string}} [options]
 * @returns {string} Substituted or original text
 */
export function applyVoiceMacros(text, macros, options = {}) {
  if (!text || !Array.isArray(macros) || macros.length === 0) return text
  const found = resolveMatch(text, macros, options || {})
  if (!found) return String(text).trim()
  return found.output
}
