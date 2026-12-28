// Spoken formatting commands for dictation (#504).
// Pure deterministic text transformation: RU/EN command phrases become
// newlines, Markdown list/heading/code markers and punctuation. No network,
// no external dependencies and no backtracking-heavy regexes.

function phraseRegex(pattern) {
  return new RegExp('(?<![A-Za-z\\u0400-\\u04FF0-9_])' + pattern + '(?![A-Za-z\\u0400-\\u04FF0-9_])', 'gi')
}

const COMMANDS = [
  { re: phraseRegex('(?:открой\\s+блок\\s+кода|open\\s+code\\s+block)'), out: '\n```\n' },
  { re: phraseRegex('(?:закрой\\s+блок\\s+кода|close\\s+code\\s+block)'), out: '\n```\n' },
  { re: phraseRegex('(?:новый\\s+абзац|new\\s+paragraph)'), out: '\n\n' },
  { re: phraseRegex('(?:новая\\s+строка|new\\s+line)'), out: '\n' },
  { re: phraseRegex('(?:пункт\\s+списка|bullet\\s+point)'), out: '\n- ' },
  { re: phraseRegex('(?:заголовок|heading)'), out: '\n## ' },
  { re: phraseRegex('(?:открой\\s+скобку|open\\s+bracket)'), out: '(' },
  { re: phraseRegex('(?:закрой\\s+скобку|close\\s+bracket)'), out: ')' },
  { re: phraseRegex('(?:точка\\s+с\\s+запятой|semicolon)'), out: ';' },
  { re: phraseRegex('(?:двоеточие|colon)'), out: ':' },
  { re: phraseRegex('(?:стрелка|arrow)'), out: '->' },
]

// Words that, when directly adjacent, indicate the speaker is talking about a
// formatting concept rather than issuing the command (e.g. "I wrote a new paragraph yesterday").
const NEG_BEFORE = /(?:^|[\s,.;:!?])(?:написал|написала|написали|сказал|сказала|прочитал|прочитала|добавил|добавила|поставил|поставила|убери|убрать|вижу|видел|видела|сделал|сделала|wrote|said|says|read|added|add|put|removed|remove|see|saw|made|make|need|want|надо|нужно|хочу)\s+(?:я\s+|мне\s+)?$/i
const NEG_AFTER = /^[\s,.;:!?]*(?:вчера|сегодня|завтра|тут|там|здесь|потом|yesterday|today|tomorrow|there|here|later)(?![A-Za-z\u0400-\u04FF0-9])/i

function isNegated(text, start, end) {
  const before = text.slice(Math.max(0, start - 40), start)
  const after = text.slice(end, end + 40)
  return NEG_BEFORE.test(before) || NEG_AFTER.test(after)
}

function tidyAround(text) {
  // Collapse spaces before newlines/punctuation markers and duplicate newlines.
  return text
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\([ \t]+/g, '(')
    .replace(/[ \t]+\)/g, ')')
    .replace(/[ \t]+,/g, ',')
    .replace(/[ \t]+;/g, ';')
    .replace(/[ \t]+:/g, ':')
    .replace(/:[ \t]*:/g, ':')
    .replace(/(^|\n)[ \t]+/g, '$1')
    .trim()
}

export function applySpokenFormatting(text, options = {}) {
  if (typeof text !== 'string' || !text.trim()) return typeof text === 'string' ? text : ''
  if (options && options.enabled === false) return text
  let out = text
  for (const cmd of COMMANDS) {
    cmd.re.lastIndex = 0
    let result = ''
    let last = 0
    let m
    while ((m = cmd.re.exec(out)) !== null) {
      const start = m.index
      const end = start + m[0].length
      if (!m[0]) { cmd.re.lastIndex += 1; continue }
      if (isNegated(out, start, end)) continue
      result += out.slice(last, start)
      result += cmd.out
      last = end
    }
    if (last > 0) out = result + out.slice(last)
  }
  if (out === text) return text
  return tidyAround(out)
}

export function isSpokenFormattingEnabled(cfg = {}) {
  return cfg && cfg.spokenFormatting === true
}
