// Transcript segments normalization and export helpers (#454).

/**
 * Normalize segments to a sorted, bounded list of cues.
 * @param {Array<{speaker?: string|number, startMs?: number, endMs?: number, text?: string}>} segments
 * @returns {Array<{speaker: string, startMs: number, endMs: number, text: string}>}
 */
export function normalizeSegments(segments) {
  if (!Array.isArray(segments)) return []
  const out = []
  for (const raw of segments) {
    if (!raw || typeof raw !== 'object') continue
    const text = String(raw.text || '').trim()
    if (!text) continue
    const startMs = Math.max(0, Math.round(Number(raw.startMs) || 0))
    const endMs = Math.max(startMs, Math.round(Number(raw.endMs) || startMs))
    const speaker = raw.speaker === undefined || raw.speaker === null
      ? ''
      : String(raw.speaker).trim().slice(0, 40)
    out.push({ speaker, startMs, endMs, text })
  }
  out.sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs)
  return out
}

/**
 * Format milliseconds as an SRT timestamp `HH:MM:SS,mmm`.
 * @param {number} ms
 * @returns {string}
 */
export function formatSrtTime(ms) {
  const total = Math.max(0, Math.round(Number(ms) || 0))
  const h = Math.floor(total / 3600000)
  const m = Math.floor((total % 3600000) / 60000)
  const s = Math.floor((total % 60000) / 1000)
  const r = total % 1000
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(r).padStart(3, '0')}`
}

/**
 * Render segments as a SubRip (SRT) document.
 * @param {Array<object>} segments
 * @returns {string}
 */
export function formatSrt(segments) {
  const list = normalizeSegments(segments)
  return list.map((seg, i) => {
    const body = seg.text.replace(/\r?\n+/g, ' ')
    return `${i + 1}\n${formatSrtTime(seg.startMs)} --> ${formatSrtTime(seg.endMs)}\n${seg.speaker ? `${seg.speaker}: ` : ''}${body}\n`
  }).join('\n')
}

/**
 * Render segments as a Markdown transcript (one cue per list item, `[HH:MM:SS]`).
 * @param {Array<object>} segments
 * @returns {string}
 */
export function formatMarkdownTranscript(segments) {
  const list = normalizeSegments(segments)
  if (!list.length) return ''
  const lines = ['# Transcript', '']
  for (const seg of list) {
    const stamp = formatSrtTime(seg.startMs).slice(0, 8)
    const who = seg.speaker ? `**${seg.speaker}** ` : ''
    const body = seg.text.replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ').trim()
    lines.push(`- ${who}\`${stamp}\` ${body}`)
  }
  return `${lines.join('\n')}\n`
}

/**
 * Plain text version with optional speaker prefixes.
 * @param {Array<object>} segments
 * @returns {string}
 */
export function transcriptToPlainText(segments) {
  const list = normalizeSegments(segments)
  return list.map((seg) => (seg.speaker ? `${seg.speaker}: ${seg.text}` : seg.text)).join('\n')
}
