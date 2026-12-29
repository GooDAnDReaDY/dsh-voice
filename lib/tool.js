import { defineTool } from '@deepseek-ai/dsh-tools'
import { readFile, stat } from 'node:fs/promises'
import { getAllowedAudioRoots, validateAudioPath, validateAudioContent } from './audio-guard.js'
import { normalizePhrase } from './normalize.js'
import { applySpokenFormatting } from './spoken-formatting.js'
import { searchVoiceNotes } from './voice-notes.js'
import { transcribeMedia } from './audio-chunker.js'
import { formatSrt, formatMarkdownTranscript, transcriptToPlainText, applySpeakerNames, normalizeSegments } from './transcript-export.js'

export function registerTranscribeAudioTool(ctx, { live, baseConfig, transcribe, polishText, summarizeMeeting }) {
  return ctx.tools.register(
    defineTool({
      name: 'transcribe_audio',
      description:
        'Recognize speech in an audio or video file and return the transcript as text. '
        + 'Uses the voice-message fallback chain from the dsh-voice settings, so a single '
        + 'provider outage or rate limit does not fail the request. Supports wav, mp3, m4a, ogg, flac, webm and (when enabled) mp4/mkv/mov.',
      parameters: {
        file_path: { type: 'string', required: true, description: 'Absolute path to the audio/video file.' },
        language: { type: 'string', description: `Recognition language code (e.g. "en", "ru", "zh", or empty string for auto-detection). Default: ${(baseConfig && baseConfig.message && baseConfig.message.language) || 'auto'}.` },
        diarize: { type: 'boolean', description: 'Request speaker diarization (Deepgram utterances or local offline diarization when models are installed).' },
        format: { type: 'string', description: 'Optional output format: plain (default), markdown, or srt.' },
        summarize: { type: 'string', description: 'Optional meeting summary mode: meeting, brief, or off (default off).' },
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: false,
          properties: {
            provider: { type: 'string' }, text: { type: 'string' }, tookMs: { type: 'integer' },
            format: { type: 'string' }, plain: { type: 'string' }, markdown: { type: 'string' }, srt: { type: 'string' },
            chunksCount: { type: 'integer' }, diarized: { type: 'boolean' }, diarizationHint: { type: 'string' },
            summarize: { type: 'string' }, meetingNotes: { type: 'string' }, meetingNotesError: { type: 'string' },
            segments: { type: 'array', items: { type: 'object', additionalProperties: true, properties: { speaker: { type: 'string' }, startMs: { type: 'number' }, endMs: { type: 'number' }, text: { type: 'string' } } } },
          },
        },
        render(args, value) {
          const fmt = value.format || 'plain'
          const selected = fmt === 'srt' ? (value.srt || value.text) : fmt === 'markdown' ? (value.markdown || value.text) : (value.plain || value.text)
          const source = String(selected || '')
          const body = source.length > 4000 ? `${source.slice(0, 4000)}\n…[truncated ${source.length} chars]` : source
          const chunks = Number(value.chunksCount) > 1 ? `, ${value.chunksCount} chunks` : ''
          const rawNotes = value.meetingNotes ? value.meetingNotes : String()
          const cappedNotes = rawNotes.length > 4000 ? rawNotes.slice(0, 4000) + String.fromCharCode(10) + '... [truncated ' + rawNotes.length + ' chars]' : rawNotes
          const notes = cappedNotes ? String.fromCharCode(10, 10) + cappedNotes : (value.meetingNotesError ? String.fromCharCode(10, 10) + 'meeting notes error: ' + value.meetingNotesError : String())
          return [{ type: 'text', text: `transcribe_audio (${value.provider}, ${value.tookMs}ms${chunks}):\n${body}${notes}` }]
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
        if (info.size > cfg.maxFileBytes) throw new Error(`transcribe_audio: file too large (${info.size} bytes, max ${cfg.maxFileBytes})`)
        if (info.size < 44) throw new Error('transcribe_audio: file is empty or too small')
        const bytes = await readFile(real)
        const mime = validateAudioContent(bytes, { allowVideoExtraction: cfg.allowVideoExtraction !== false })
        const modeCfg = { ...cfg.message, language: String(args.language !== undefined ? args.language : cfg.message.language) }
        let raw = await transcribeMedia({
          transcribe, modeCfg, bytes, mime, cfg, signal: exec.signal,
          options: { diarize: args.diarize === true },
        })
        if (raw && raw.text && cfg.spokenFormatting === true) {
          raw = { ...raw, text: applySpokenFormatting(raw.text) }
        }
        if (raw && raw.text) {
          const toolTranslate = modeCfg.translateTo !== undefined ? modeCfg.translateTo : cfg.translateTo
          raw = { ...raw, text: await polishText(raw.text, { ...modeCfg, translateTo: toolTranslate, translationDone: raw.translated === true }, exec.signal) }
        }
        const out = raw || {}
        if (cfg.normalizeTranscript && out.text) {
          out.text = normalizePhrase(out.text, { lang: modeCfg.language, digits: true, capSentences: true, commaSpacing: true, trailingPeriod: true })
        }
        const format = ['plain', 'markdown', 'srt'].includes(String(args.format || '')) ? String(args.format) : 'plain'
        const segments = Array.isArray(out.segments) && out.segments.length
          ? normalizeSegments(out.segments)
          : (args.diarize ? [{ speaker: '', startMs: 0, endMs: 0, text: String(out.text || '') }] : [])
        const safeSegments = applySpeakerNames(segments, null)
        const summarizeMode = ['meeting', 'brief', 'off'].includes(String(args.summarize || '')) ? String(args.summarize) : 'off'
        let meetingNotes = ''
        let meetingNotesError = ''
        if (summarizeMode !== 'off') {
          if (typeof summarizeMeeting !== 'function') meetingNotesError = 'meeting notes are unavailable'
          else {
            const mm = await summarizeMeeting({ text: String(out.text || ''), segments: safeSegments, mode: summarizeMode, signal: exec.signal })
            meetingNotes = mm && mm.notes ? String(mm.notes) : ''
            meetingNotesError = mm && mm.error ? String(mm.error) : ''
          }
        }
        return {
          provider: String(out.provider || 'unknown'),
          text: String(out.text || ''),
          tookMs: Math.round(Number(out.tookMs) || 0),
          format,
          plain: transcriptToPlainText(safeSegments),
          markdown: formatMarkdownTranscript(safeSegments),
          srt: formatSrt(safeSegments),
          ...(safeSegments.length ? { segments: safeSegments } : {}),
          ...(Number(out.chunksCount) > 0 ? { chunksCount: Number(out.chunksCount) } : {}),
          ...(out.diarized !== undefined ? { diarized: Boolean(out.diarized) } : {}),
          ...(out.diarizationHint ? { diarizationHint: String(out.diarizationHint) } : {}),
          ...(summarizeMode !== 'off' ? { summarize: summarizeMode } : {}),
          ...(meetingNotes ? { meetingNotes } : {}),
          ...(meetingNotesError ? { meetingNotesError } : {}),
        }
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
