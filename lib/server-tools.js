// Subsystem for transcription pipeline, LLM polish, and agent tool registration (#304)
import { toWav16k } from './wav.js'
import { makeProviders, KNOWN_KEYS, DEFAULT_MODELS } from './providers.js'
import { runChain } from './chain.js'
import { buildTranscriptionPrompt, buildProviderOrder, normalizeTranslateTo } from './transcribe-core.js'
import { registerTranscribeAudioTool, registerSearchVoiceNotesTool } from './tool.js'
import { createPolishText } from './polish.js'
import { createMeetingNotes } from './meeting-notes.js'
import { redactText } from './redact.js'
import { createProviderGuard, evaluateBudget, filterByBudget } from './guard.js'
import { createCircuitBreaker, orderByLatency, enforceLocalOnly } from './circuit-breaker.js'
import { providerKind } from './provider-kinds.js'
import { attachLocalDiarization } from './local-diarization.js'
import { estimateCostUsd, estimateAudioMsFromBytes } from './pricing.js'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { credentialRef } from '@deepseek-ai/dsh-credentials'

export function createSecretResolver(ctx) {
  return async (ref) => {
    if (!ref || typeof ref !== 'string') return ''
    try {
      const resolved = await ctx.credentials.resolve(credentialRef(ref))
      return (typeof resolved === 'string' ? resolved : resolved?.value) || ''
    } catch (err) {
      ctx?.logger?.warn?.(`[dsh-voice:credentials] failed to resolve ${ref}: ${err?.message || err}`)
      return ''
    }
  }
}

export function createServerPipeline({ ctx, live, statsTracker, daemons = null, fetchImpl = (...args) => fetch(...args) }) {
  const resolveKey = createSecretResolver(ctx)
  const breaker = createCircuitBreaker()
  const legacyGuard = createProviderGuard()

  async function transcribe(modeCfg, bytes, mime, signal, contextWords, options = {}) {
    const cfg = live()
    const customKeys = (Array.isArray(cfg.customProviders) ? cfg.customProviders : [])
      .map((c) => String((c && c.key) || '').trim()).filter(Boolean)
    const { order, models } = buildProviderOrder({
      localOnly: !!cfg.localOnly,
      chain: modeCfg.chain,
      customKeys,
      knownKeys: KNOWN_KEYS,
      defaultModels: DEFAULT_MODELS,
    })

    const routing = ['off', 'circuit-breaker', 'latency'].includes(cfg.adaptiveRouting) ? cfg.adaptiveRouting : 'off'
    const adaptive = routing !== 'off'
    let chain = order
    if (adaptive) chain = breaker.filter(chain)
    else if (cfg.circuitBreaker !== false) chain = legacyGuard.filter(chain)
    if (routing === 'latency') chain = orderByLatency(chain, typeof statsTracker.get === 'function' ? statsTracker.get() : {}, customKeys)
    if (cfg.localOnly) chain = enforceLocalOnly(chain, customKeys)

    const budget = typeof statsTracker.getBudgetStatus === 'function'
      ? statsTracker.getBudgetStatus(cfg)
      : evaluateBudget({
        dailyUsed: typeof statsTracker.getTodayCostUsd === 'function' ? statsTracker.getTodayCostUsd() : 0,
        dailyLimit: cfg.dailyBudgetUsd,
        monthlyUsed: typeof statsTracker.getMonthlyCostUsd === 'function' ? statsTracker.getMonthlyCostUsd() : 0,
        monthlyLimit: cfg.monthlyBudgetUsd,
        warnPercent: cfg.budgetWarnPercent,
        mode: cfg.budgetFallbackMode || 'block',
      })
    if (budget && budget.exceeded && cfg.budgetFallbackMode !== 'warn') {
      chain = filterByBudget(chain, {
        budgetUsd: cfg.dailyBudgetUsd, spentUsd: budget.dailyUsed,
        monthlyBudgetUsd: cfg.monthlyBudgetUsd, monthlySpentUsd: budget.monthlyUsed,
        mode: cfg.budgetFallbackMode || 'block', customKeys,
      })
    }
    if (chain.length === 0) {
      const exceeded = Boolean(budget && budget.exceeded)
      const scope = budget && budget.dailyLimit > 0 && budget.dailyUsed >= budget.dailyLimit ? 'Daily' : 'Monthly'
      throw new Error(exceeded ? `${scope} STT budget reached and no local provider is available` : 'No STT providers are available')
    }

    const localProviders = chain
      .filter((entry) => entry && (entry.provider === 'local-whisper' || entry.provider === 'sensevoice'))
      .map((entry) => entry.provider)
    if (daemons && localProviders.length) {
      for (const key of localProviders) daemons.acquireLocal?.(key)
    }
    try {
      if (daemons && localProviders.length) {
        if (localProviders.includes('local-whisper') && typeof daemons.ensureWhisper === 'function') await daemons.ensureWhisper()
        if (localProviders.includes('sensevoice') && typeof daemons.ensureSensevoice === 'function') await daemons.ensureSensevoice()
      }
    const { promptText, keywords, vocabulary: vocab } = buildTranscriptionPrompt({
      vocabulary: cfg.vocabulary,
      contextWords: cfg.contextGlossary ? contextWords : [],
      bilingualDeveloperPrompt: cfg.bilingualDeveloperPrompt !== false,
      bilingualCustomPrompt: cfg.bilingualCustomPrompt || '',
      language: modeCfg.language,
      previousTail: options.previousTail || '',
    })
    let safePrompt = promptText
    let safeKeywords = keywords
    let redactionInfo = null
    if (cfg.redactPII !== false && !cfg.localOnly) {
      const redactedPrompt = redactText(promptText)
      // buildTranscriptionPrompt returns keywords as a string; redact it explicitly too (#410).
      const rawKeywords = Array.isArray(keywords) ? keywords.join(' ') : String(keywords || '')
      const redactedKeywords = redactText(rawKeywords)
      if (redactedPrompt.total > 0) safePrompt = redactedPrompt.text
      if (redactedKeywords.total > 0) safeKeywords = redactedKeywords.text
      const total = (redactedPrompt.total || 0) + (redactedKeywords.total || 0)
      if (total > 0) {
        redactionInfo = { counts: { ...(redactedPrompt.counts || {}) }, total }
        if (typeof statsTracker.recordRedaction === 'function') {
          statsTracker.recordRedaction({
            counts: redactionInfo.counts,
            total,
            provider: 'stt-prompt',
            destination: 'cloud-stt',
          })
        }
      }
    }

    const rawTranslate = modeCfg && modeCfg.translateTo !== undefined ? modeCfg.translateTo : cfg.translateTo
    const translateTo = String((modeCfg && modeCfg.subMode) || '').toLowerCase() === 'verbatim'
      ? 'off'
      : normalizeTranslateTo(rawTranslate)
    const providers = makeProviders(
      { resolveKey, fetchImpl, cfg, toWav: (b, sig) => toWav16k(b, cfg.ffmpegBin, sig || signal, { normalize: cfg.audioNormalize !== false }) },
      { bytes, mime, lang: modeCfg.language, signal, models, vocabulary: vocab, promptText: safePrompt, keywords: safeKeywords, diarize: options.diarize === true, translateTo },
    )
    const audioMs = estimateAudioMsFromBytes(bytes.length, mime)
    const recordAttempt = (key, result) => {
      if (adaptive) {
        breaker.record(key, Boolean(result && result.ok), {
          code: result && result.code,
          reason: result && result.reason,
          retryable: result && result.isRetryable,
          status: result && result.status,
        })
      } else if (cfg.circuitBreaker !== false) {
        legacyGuard.record(key, Boolean(result && result.ok))
      }
      const model = models[key] || ''
      const kind = providerKind(key, customKeys)
      const cost = estimateCostUsd({ provider: key, model, kind, audioMs })
      // Pass model/kind/cost so providerStats totals are filled (#423).
      statsTracker.record(key, { ...result, model, providerKind: kind, costUsd: cost.usd })
    }
    let result
    try {
      result = await runChain(chain, providers, recordAttempt, signal)
    } finally {
      if (adaptive) breaker.releaseProbes(chain)
    }
    if (redactionInfo) result.redaction = redactionInfo
    if (options.diarize === true && !(Array.isArray(result.segments) && result.segments.length > 0)) {
      const kind = providerKind(result.provider, customKeys)
      if (cfg.localOnly || kind === 'local') {
        const local = await attachLocalDiarization({ bytes, mime, text: result.text, cfg, signal })
        if (local.diarized) {
          result.segments = local.segments
          result.diarized = true
        } else {
          result.diarized = false
          if (local.hint) result.diarizationHint = local.hint
        }
      }
    }
    return result
    } finally {
      if (daemons && localProviders.length) {
        for (const key of localProviders) daemons.releaseLocal?.(key)
      }
    }
  }

  const polishText = createPolishText({
    resolveKey,
    fetchImpl,
    getConfig: live,
    llm: ctx.llm,
    createUserMessage,
    getAgentDefaultModel: () => (ctx.get && ctx.get('agentDefaultModel')?.currentSelection)
      ? ctx.get('agentDefaultModel').currentSelection()
      : null,
    redactText,
    logger: ctx.logger,
    onRedaction: (info) => { if (typeof statsTracker.recordRedaction === 'function') statsTracker.recordRedaction(info) },
  })

  const summarizeMeeting = createMeetingNotes({
    resolveKey,
    fetchImpl,
    getConfig: live,
    llm: ctx.llm,
    createUserMessage,
    getAgentDefaultModel: () => (ctx.get && ctx.get('agentDefaultModel')?.currentSelection)
      ? ctx.get('agentDefaultModel').currentSelection()
      : null,
    redactText,
    logger: ctx.logger,
    onRedaction: (info) => { if (typeof statsTracker.recordRedaction === 'function') statsTracker.recordRedaction(info) },
  }).summarizeMeeting

  const circuit = {
    snapshot() {
      const out = {}
      for (const [key, entry] of Object.entries(legacyGuard.snapshot())) {
        out[key] = { state: entry.open ? 'OPEN' : 'CLOSED', failures: entry.failures, cooldownUntil: entry.open ? entry.openUntil : 0, configLocked: false }
      }
      for (const [key, entry] of Object.entries(breaker.snapshot())) out[key] = entry
      return out
    },
    reset(keys = null) {
      breaker.reset(keys)
      legacyGuard.reset(keys)
    },
  }
  return { resolveKey, transcribe, polishText, breaker: circuit, summarizeMeeting }
}

export function registerServerTools(ctx, { live, baseConfig, transcribe, polishText, summarizeMeeting }) {
  ctx.effect(() => registerTranscribeAudioTool(ctx, {
    live,
    baseConfig,
    transcribe,
    polishText,
    summarizeMeeting,
  }), 'dsh-voice: transcribe_audio tool')
  ctx.effect(() => registerSearchVoiceNotesTool(ctx, { live }), 'dsh-voice: search_voice_notes tool')
}
