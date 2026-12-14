// Redaction of secrets and personal data before text leaves the host.
// Pure helpers, no cordis and no network.

const SECRET_PATTERNS = [
  /\b(?:sk|rk|pk)-[A-Za-z0-9_-]{16,}\b/g,
  /\b(?:ghp|gho|ghu|ghs|ghr|github_pat|glpat|xox[baprs])-[A-Za-z0-9_-]{16,}\b/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\bBearer\s+[A-Za-z0-9._~+/-]{20,}=*/gi,
  /\b(?:api[_-]?key|access[_-]?token|secret|password|passwd|pwd)\s*[:=]\s*["']?[A-Za-z0-9._~+/-]{12,}["']?/gi,
]

const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi
const CARD_RE = /\b(?:\d[ -]?){13,19}\b/g

export function luhnValid(digits) {
  const value = String(digits || '').replace(/\D/g, '')
  if (value.length < 13 || value.length > 19) return false
  let sum = 0
  let double = false
  for (let i = value.length - 1; i >= 0; i -= 1) {
    let n = Number(value[i])
    if (double) {
      n *= 2
      if (n > 9) n -= 9
    }
    sum += n
    double = !double
  }
  return sum % 10 === 0
}

/**
 * Replace secrets, e-mail addresses and Luhn-valid card numbers.
 * @param {string} text
 * @returns {{ text: string, counts: { secret: number, email: number, card: number }, total: number }}
 */
export function redactText(text) {
  if (typeof text !== 'string' || text.length === 0) {
    return { text: typeof text === 'string' ? text : '', counts: { secret: 0, email: 0, card: 0 }, total: 0 }
  }
  const counts = { secret: 0, email: 0, card: 0 }
  let output = text

  for (const re of SECRET_PATTERNS) {
    output = output.replace(re, () => {
      counts.secret += 1
      return '[secret]'
    })
  }

  output = output.replace(EMAIL_RE, () => {
    counts.email += 1
    return '[email]'
  })

  output = output.replace(CARD_RE, (match) => {
    if (!luhnValid(match)) return match
    counts.card += 1
    return '[card]'
  })

  return { text: output, counts, total: counts.secret + counts.email + counts.card }
}

export function redactionSummary(counts = {}) {
  return {
    secret: Number(counts.secret) || 0,
    email: Number(counts.email) || 0,
    card: Number(counts.card) || 0,
  }
}
