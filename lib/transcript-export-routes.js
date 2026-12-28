// Live rename/export endpoint for transcript previews (#485).
import { writeJson, readJsonObject, writeMethodNotAllowed, isTrustedCaller } from './http-util.js'
import { formatSrt, formatMarkdownTranscript, transcriptToPlainText, applySpeakerNames } from './transcript-export.js'

export function registerTranscriptExportRoutes(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/dsh-voice/transcript/export',
    handler: async (req, res) => {
      if (req.method !== 'POST') { writeMethodNotAllowed(res, 'POST', { ok: false, error: { code: 'method', message: 'POST only' } }); return }
      if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
      const parsed = await readJsonObject(req, res, 256 * 1024)
      if (!parsed.ok) return
      const segments = Array.isArray(parsed.payload.segments) ? parsed.payload.segments.slice(0, 500) : []
      const speakerNames = parsed.payload.speakerNames && typeof parsed.payload.speakerNames === 'object' && !Array.isArray(parsed.payload.speakerNames) ? parsed.payload.speakerNames : null
      const mapped = applySpeakerNames(segments, speakerNames)
      writeJson(res, 200, {
        ok: true,
        segments: mapped,
        srt: formatSrt(mapped, speakerNames),
        markdown: formatMarkdownTranscript(mapped, speakerNames),
        plain: transcriptToPlainText(mapped, speakerNames),
      })
    },
  }), 'dsh-voice: /transcript/export route')
}
