// Transcript segments normalization and export helpers (#454).

/**
 * Normalize segments to a sorted, bounded list of cues.
 * @param {Array<{speaker?: string|number, startMs?: number, endMs?: number, text?: string}>} segments
 * @returns {Array<{speaker: string, startMs: number, endMs: number, text: string}>}
 */
export function sanitizeSpeakerName(value, maxLength = 60) {
  return String(value ?? '')
    .replace(/<\/?[a-zA-Z][^>]*>/g, ' ')
    .replace(/[\u0000-\u001f\u007f<>]/g, ' ')
    .replace(/[*_`\[\]~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, Math.max(1, Number(maxLength) || 60))
}

// Internal speaker identifiers (e.g. sherpa `speaker_0`, provider `0`):
// keep underscores that are part of the identifier while still neutralizing
// HTML/control/Markdown injection characters.
export function sanitizeSpeakerId(value, maxLength = 40) {
  return String(value ?? '')
    .replace(/<\/?[a-zA-Z][^>]*>/g, ' ')
    .replace(/[\u0000-\u001f\u007f<>]/g, ' ')
    .replace(/[*`\[\]~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^_+|_+$/g, '')
    .slice(0, Math.max(1, Number(maxLength) || 40))
}

export function applySpeakerNames(segments, speakerNames) {
  const list = normalizeSegments(segments)
  if (!speakerNames || typeof speakerNames !== 'object' || Array.isArray(speakerNames)) return list
  return list.map((seg) => {
    const raw = speakerNames[seg.speaker]
    if (raw === undefined || raw === null) return seg
    const name = sanitizeSpeakerName(raw)
    return name ? { ...seg, speaker: name } : seg
  })
}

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
      : sanitizeSpeakerId(raw.speaker, 40)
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
export function formatSrt(segments, speakerNames = null) {
  const list = applySpeakerNames(segments, speakerNames)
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
export function formatMarkdownTranscript(segments, speakerNames = null) {
  const list = applySpeakerNames(segments, speakerNames)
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
export function transcriptToPlainText(segments, speakerNames = null) {
  const list = applySpeakerNames(segments, speakerNames)
  return list.map((seg) => (seg.speaker ? `${seg.speaker}: ${seg.text}` : seg.text)).join('\n')
}
