import { defineTool } from '@deepseek-ai/dsh-tools'
import { readFile, stat } from 'node:fs/promises'
import { getAllowedAudioRoots, validateAudioPath, validateAudioContent } from './audio-guard.js'
import { normalizePhrase } from './normalize.js'
import { searchVoiceNotes } from './voice-notes.js'

export function registerTranscribeAudioTool(ctx, { live, baseConfig, transcribe, polishText }) {
  return ctx.tools.register(
    defineTool({
      name: 'transcribe_audio',
      description:
        'Recognize speech in an audio file and return the transcript as text. '
        + 'Uses the voice-message fallback chain from the dsh-voice settings, so a single '
        + 'provider outage or rate limit does not fail the request. '
        + 'Use for voice messages, recordings, interviews.',
      parameters: {
        file_path: { type: 'string', required: true, description: 'Absolute path to the audio file (wav, mp3, m4a, ogg, flac, webm).' },
        language: { type: 'string', description: `Recognition language code (e.g. "en", "ru", "zh", or empty string for auto-detection). Default: ${(baseConfig && baseConfig.message && baseConfig.message.language) || 'auto'}.` },
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: false,
          properties: { provider: { type: 'string' }, text: { type: 'string' }, tookMs: { type: 'integer' } },
        },
        render(args, value) {
          const body = value.text.length > 4000
            ? `${value.text.slice(0, 4000)}\n…[truncated ${value.text.length} chars]`
            : value.text
          return [{ type: 'text', text: `transcribe_audio (${value.provider}, ${value.tookMs}ms):\n${body}` }]
        },
      },
      isConcurrencySafe: () => false,
      timeoutMs: 365000,
      async execute(args, exec) {
        const cfg = live()
        const filePath = String(args.file_path || '').trim()
        if (!filePath) throw new Error('transcribe_audio: file_path is required')
        const allowedRoots = getAllowedAudioRoots(cfg)
        const { real } = await validateAudioPath(filePath, allowedRoots)
        const info = await stat(real).catch(() => null)
        if (!info) throw new Error(`transcribe_audio: file not found: ${filePath}`)
        if (info.size > cfg.maxFileBytes) {
          throw new Error(`transcribe_audio: file too large (${info.size} bytes, max ${cfg.maxFileBytes})`)
        }
        if (info.size < 44) throw new Error('transcribe_audio: file is empty or too small')
        const bytes = await readFile(real)
        const mime = validateAudioContent(bytes)
        const modeCfg = { ...cfg.message, language: String(args.language !== undefined ? args.language : cfg.message.language) }
        let raw = await transcribe(modeCfg, bytes, mime, exec.signal)
        if (raw && raw.text) raw = { ...raw, text: await polishText(raw.text, modeCfg, exec.signal) }
        const out = raw
        if (cfg.normalizeTranscript && out && out.text) {
          out.text = normalizePhrase(out.text, {
            lang: modeCfg.language,
            digits: true, capSentences: true, commaSpacing: true, trailingPeriod: true,
          })
        }
        return out
      },
    }),
  )
}

export function registerSearchVoiceNotesTool(ctx, { live }) {
  return ctx.tools.register(
    defineTool({
      name: 'search_voice_notes',
      description:
        'Read-only local search over previously dictated notes and drafts saved by dsh-voice. '
        + 'Requires enableVoiceNotesSearch=true in dsh-voice settings; results are PII-redacted and bounded.',
      parameters: {
        query: { type: 'string', description: 'Optional search text (case-insensitive, all words must match).' },
        sinceDays: { type: 'number', description: 'Look back this many days (1..90, default 14).' },
        mode: { type: 'string', description: 'Optional dictation mode: clean, task, note, bug, verbatim.' },
        limit: { type: 'number', description: 'Maximum notes to return (1..20, default 5).' },
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: false,
          properties: {
            notes: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: true,
                properties: {
                  date: { type: 'string' },
                  mode: { type: 'string' },
                  relevance: { type: 'number' },
                  snippet: { type: 'string' },
                  truncated: { type: 'boolean' },
                },
              },
            },
            total: { type: 'integer' },
            truncated: { type: 'boolean' },
          },
        },
        render(args, value) {
          const notes = Array.isArray(value && value.notes) ? value.notes : []
          if (!notes.length) return [{ type: 'text', text: 'search_voice_notes: no matching local voice notes.' }]
          const chunks = notes.map((n) => `[${n.date}] (${n.mode}, relevance ${n.relevance})\n${n.snippet}`)
          const full = `search_voice_notes (${notes.length}/${Number(value.total) || notes.length}):\n${chunks.join('\n\n')}`
          const suffix = '\n…[truncated]'
          const text = full.length > 4000 ? full.slice(0, 4000 - suffix.length) + suffix : full
          return [{ type: 'text', text }]
        },
      },
      isConcurrencySafe: () => true,
      timeoutMs: 10000,
      async execute(args) {
        const cfg = live() || {}
        if (cfg.enableVoiceNotesSearch !== true) {
          throw new Error('search_voice_notes is disabled: enable enableVoiceNotesSearch in dsh-voice settings')
        }
        const sinceDays = Math.max(1, Math.min(90, Math.floor(Number(args.sinceDays) || 14)))
        const limit = Math.max(1, Math.min(20, Math.floor(Number(args.limit) || 5)))
        const mode = String(args.mode || '').trim().toLowerCase()
        const result = searchVoiceNotes({
          query: String(args.query || ''),
          sinceDays,
          mode: ['verbatim', 'clean', 'task', 'note', 'bug'].includes(mode) ? mode : '',
          limit,
        })
        return { notes: result.notes, total: result.total, truncated: result.truncated }
      },
    }),
  )
}
