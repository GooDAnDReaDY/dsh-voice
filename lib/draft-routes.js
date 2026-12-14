// Voice-to-draft and selected-text editing endpoints.
import { writeJson, readBody, isTrustedCaller } from './http-util.js'
import { DRAFT_KINDS, buildDraftPrompt, instructionForAction, EDIT_INSTRUCTIONS } from './drafts.js'

function methodAndTrust(req, res) {
  if (req.method !== 'POST') {
    writeJson(res, 405, { ok: false, error: { code: 'method', message: 'POST only' } })
    return false
  }
  if (!isTrustedCaller(req)) {
    writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } })
    return false
  }
  return true
}

async function readJson(req, res) {
  let body
  try {
    body = await readBody(req, 128 * 1024)
  } catch (e) {
    writeJson(res, 413, { ok: false, error: { code: 'too-large', message: String(e?.message || e) } })
    return null
  }
  try {
    return JSON.parse(body.toString('utf8') || '{}')
  } catch {
    writeJson(res, 400, { ok: false, error: { code: 'json', message: 'invalid json' } })
    return null
  }
}

async function runPolish(polishText, text, prompt, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), Math.max(5000, Number(timeoutMs) || 120000))
  try {
    return await polishText(text, { polish: true, prompt }, controller.signal)
  } finally {
    clearTimeout(timer)
  }
}

export function registerDraftRoutes(ctx, { live, polishText }) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/dsh-voice/draft',
    handler: async (req, res) => {
      if (!methodAndTrust(req, res)) return
      const payload = await readJson(req, res)
      if (!payload) return
      const kind = String(payload.kind || '')
      if (!DRAFT_KINDS.includes(kind)) {
        writeJson(res, 400, { ok: false, error: { code: 'kind', message: `unsupported draft kind: ${kind}` } })
        return
      }
      const text = String(payload.text || '').trim()
      if (!text) {
        writeJson(res, 400, { ok: false, error: { code: 'text', message: 'text is required' } })
        return
      }
      try {
        const cfg = live() || {}
        const out = await runPolish(polishText, text.slice(0, 20000), buildDraftPrompt(kind), cfg.timeoutMs)
        writeJson(res, 200, { ok: true, kind, markdown: String(out || '') })
      } catch (e) {
        writeJson(res, 502, { ok: false, error: { code: 'draft', message: String(e?.message || e) } })
      }
    },
  }), 'dsh-voice: draft route')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/dsh-voice/edit',
    handler: async (req, res) => {
      if (!methodAndTrust(req, res)) return
      const payload = await readJson(req, res)
      if (!payload) return
      const text = String(payload.text || '').trim()
      if (!text) {
        writeJson(res, 400, { ok: false, error: { code: 'text', message: 'text is required' } })
        return
      }
      const byAction = instructionForAction(payload.action)
      const rawInstruction = String(payload.instruction || '').trim().slice(0, 500)
      const instruction = byAction || rawInstruction
      if (!instruction || !Object.values(EDIT_INSTRUCTIONS).includes(instruction) && !rawInstruction) {
        writeJson(res, 400, { ok: false, error: { code: 'instruction', message: 'instruction is required' } })
        return
      }
      try {
        const cfg = live() || {}
        const prompt = `${instruction}\n\n{text}`
        const out = await runPolish(polishText, text.slice(0, 20000), prompt, cfg.timeoutMs)
        writeJson(res, 200, { ok: true, text: String(out || '') })
      } catch (e) {
        writeJson(res, 502, { ok: false, error: { code: 'edit', message: String(e?.message || e) } })
      }
    },
  }), 'dsh-voice: edit route')
}
