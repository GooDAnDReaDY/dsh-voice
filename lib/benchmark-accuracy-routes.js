// Trusted POST /dsh-voice/benchmark/accuracy with WER/CER per provider (#506).
import { writeJson, writeMethodNotAllowed, isTrustedCaller, readJsonObject } from './http-util.js'
import { providerKind, isCloudKind } from './provider-kinds.js'
import { estimateCostUsd, estimateAudioMsFromBytes } from './pricing.js'
import { evaluateBudget } from './guard.js'
import { DEFAULT_MODELS } from './providers.js'
import { wordErrorRate, characterErrorRate } from './wer.js'

function safeError(err) {
  const msg = String((err && err.message) || err || 'error').replace(/\s+/g, ' ').slice(0, 160)
  return msg || 'provider error'
}

export function registerBenchmarkAccuracyRoutes(ctx, { live, transcribe, statsTracker } = {}) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact', path: '/dsh-voice/benchmark/accuracy',
    handler: async (req, res) => {
      if (req.method !== 'POST') { writeMethodNotAllowed(res, 'POST', { ok: false, error: { code: 'method', message: 'POST only' } }); return }
      if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
      const parsed = await readJsonObject(req, res, 4 * 1024 * 1024)
      if (!parsed.ok) return
      const payload = parsed.payload || {}
      const cfg = live() || {}
      const referenceText = typeof payload.referenceText === 'string' ? payload.referenceText.trim() : ''
      if (!referenceText) { writeJson(res, 400, { ok: false, error: { code: 'reference', message: 'referenceText is required' } }); return }
      const audioBase64 = typeof payload.audioBase64 === 'string' ? payload.audioBase64 : ''
      let bytes
      try { bytes = Buffer.from(audioBase64, 'base64') } catch { bytes = null }
      if (!bytes || bytes.length === 0) { writeJson(res, 400, { ok: false, error: { code: 'decode', message: 'failed to decode audio' } }); return }
      const maxBytes = Math.max(1024, Math.min(Number(cfg.maxFileBytes) || 5 * 1024 * 1024, 5 * 1024 * 1024))
      if (bytes.length > maxBytes) { writeJson(res, 413, { ok: false, error: { code: 'too-large', message: 'audio is too large' } }); return }
      const rawProviders = Array.isArray(payload.providers) ? payload.providers.map((p) => String(p || '').trim()).filter(Boolean) : []
      if (rawProviders.length === 0) { writeJson(res, 400, { ok: false, error: { code: 'providers', message: 'providers is required' } }); return }
      if (rawProviders.length > 6) { writeJson(res, 400, { ok: false, error: { code: 'too-many-providers', message: 'at most 6 providers per run' } }); return }
      const providers = Array.from(new Set(rawProviders)).slice(0, 6)
      const mime = String(payload.mimeType || 'audio/webm').slice(0, 100)
      const language = typeof payload.language === 'string' ? payload.language.slice(0, 16) : ''
      const audioMs = estimateAudioMsFromBytes(bytes.length, mime)
      const customKeys = (Array.isArray(cfg.customProviders) ? cfg.customProviders : [])
        .map((c) => String((c && c.key) || '').trim()).filter(Boolean)
      const localOnly = cfg.localOnly === true
      const dailyLimit = Number(cfg.dailyBudgetUsd) || 0
      const mode = cfg.budgetFallbackMode || 'block'
      let budget = null
      try {
        budget = statsTracker && typeof statsTracker.getBudgetStatus === 'function'
          ? statsTracker.getBudgetStatus(cfg)
          : evaluateBudget({
              dailyUsed: statsTracker && typeof statsTracker.getTodayCostUsd === 'function' ? statsTracker.getTodayCostUsd() : 0,
              dailyLimit,
              monthlyUsed: statsTracker && typeof statsTracker.getMonthlyCostUsd === 'function' ? statsTracker.getMonthlyCostUsd() : 0,
              monthlyLimit: cfg.monthlyBudgetUsd,
              warnPercent: cfg.budgetWarnPercent,
              mode,
            })
      } catch { /* budget lookup is best-effort */ budget = null }
      let spentDaily = Number(budget && budget.dailyUsed) || 0
      const results = []
      const skipped = []

      for (const provider of providers) {
        const kind = providerKind(provider, customKeys)
        if (localOnly && isCloudKind(kind)) {
          skipped.push({ provider, reason: 'localOnly' })
          continue
        }
        const custom = (Array.isArray(cfg.customProviders) ? cfg.customProviders : [])
          .find((c) => c && String(c.key || '').trim() === provider)
        const model = custom ? String(custom.model || '') : String(DEFAULT_MODELS[provider] || '')
        const cost = estimateCostUsd({ provider, model, kind, audioMs })
        const estimatedCostUsd = Math.round((Number(cost && cost.usd) || 0) * 1e6) / 1e6
        if (isCloudKind(kind) && dailyLimit > 0 && mode !== 'warn' && spentDaily >= dailyLimit) {
          results.push({ provider, text: '', tookMs: 0, wer: null, cer: null, estimatedCostUsd: 0, error: 'daily budget exceeded' })
          continue
        }
        if (isCloudKind(kind) && dailyLimit > 0 && mode !== 'warn' && spentDaily + estimatedCostUsd > dailyLimit) {
          results.push({ provider, text: '', tookMs: 0, wer: null, cer: null, estimatedCostUsd: 0, error: 'daily budget exceeded' })
          continue
        }
        const modeCfg = {
          ...(cfg.dictation || {}),
          language,
          chain: [{ provider, model }],
          polish: false,
        }
        const started = Date.now()
        let text = ''
        let tookMs = 0
        let error = ''
        let usedProvider = provider
        try {
          const out = await transcribe(modeCfg, bytes, mime, undefined, [], {})
          text = String((out && out.text) || '')
          tookMs = Math.max(0, Math.round(Number(out && out.tookMs) || (Date.now() - started)))
          usedProvider = String((out && out.provider) || provider)
        } catch (err) {
          error = safeError(err)
          tookMs = Math.max(0, Date.now() - started)
        }
        const success = !error
        const werVal = Math.round(wordErrorRate(referenceText, text) * 1e4) / 1e4
        const cerVal = Math.round(characterErrorRate(referenceText, text) * 1e4) / 1e4
        if (estimatedCostUsd > 0) spentDaily += estimatedCostUsd
        if (statsTracker && typeof statsTracker.recordDiagnostic === 'function') {
          statsTracker.recordDiagnostic({
            source: 'benchmark',
            mode: 'dictation',
            subMode: 'clean',
            mimeType: mime,
            audioBytes: bytes.length,
            audioMs,
            provider: usedProvider,
            providerKind: kind,
            model,
            success,
            totalTookMs: tookMs,
            sttMs: tookMs,
            costUsd: estimatedCostUsd,
            costPriced: Boolean(cost && cost.priced !== false),
            error: error || undefined,
            wordCount: text ? text.split(/\s+/).filter(Boolean).length : 0,
          })
        }
        if (statsTracker && typeof statsTracker.record === 'function') {
          statsTracker.record(usedProvider, { ok: success, tookMs, model, providerKind: kind, costUsd: estimatedCostUsd, error })
        }
        results.push({
          provider: usedProvider,
          text,
          tookMs,
          wer: werVal,
          cer: cerVal,
          estimatedCostUsd,
          ...(error ? { error } : {}),
        })
      }
      writeJson(res, 200, { ok: true, results, ...(skipped.length ? { skipped } : {}) })
    },
  }), 'dsh-voice: benchmark accuracy route')
}
