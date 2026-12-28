// Subsystem for transcription pipeline, LLM polish, and agent tool registration (#304)
import { toWav16k } from './wav.js'
import { makeProviders, KNOWN_KEYS, DEFAULT_MODELS } from './providers.js'
import { runChain } from './chain.js'
import { buildTranscriptionPrompt, buildProviderOrder } from './transcribe-core.js'
import { registerTranscribeAudioTool, registerSearchVoiceNotesTool } from './tool.js'
import { createPolishText } from './polish.js'
import { redactText } from './redact.js'
import { createProviderGuard, filterByBudget } from './guard.js'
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

export function createServerPipeline({ ctx, live, statsTracker, fetchImpl = (...args) => fetch(...args) }) {
  const resolveKey = createSecretResolver(ctx)
  const guard = createProviderGuard()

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

    const spentUsd = typeof statsTracker.getTodayCostUsd === 'function' ? statsTracker.getTodayCostUsd() : 0
    let chain = cfg.circuitBreaker === false ? order : guard.filter(order)
    chain = filterByBudget(chain, { budgetUsd: cfg.dailyBudgetUsd, spentUsd, customKeys })
    if (chain.length === 0) {
      throw new Error('Daily STT budget reached and no local provider is available')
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

    const providers = makeProviders(
      { resolveKey, fetchImpl, cfg, toWav: (b, sig) => toWav16k(b, cfg.ffmpegBin, sig || signal, { normalize: cfg.audioNormalize !== false }) },
      { bytes, mime, lang: modeCfg.language, signal, models, vocabulary: vocab, promptText: safePrompt, keywords: safeKeywords, diarize: options.diarize === true },
    )
    const audioMs = estimateAudioMsFromBytes(bytes.length, mime)
    const recordAttempt = (key, result) => {
      if (cfg.circuitBreaker !== false) guard.record(key, Boolean(result && result.ok))
      const model = models[key] || ''
      const kind = providerKind(key, customKeys)
      const cost = estimateCostUsd({ provider: key, model, kind, audioMs })
      // Pass model/kind/cost so providerStats totals are filled (#423).
      statsTracker.record(key, { ...result, model, providerKind: kind, costUsd: cost.usd })
    }
    const result = await runChain(chain, providers, recordAttempt, signal)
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

  return { resolveKey, transcribe, polishText }
}

export function registerServerTools(ctx, { live, baseConfig, transcribe, polishText }) {
  ctx.effect(() => registerTranscribeAudioTool(ctx, {
    live,
    baseConfig,
    transcribe,
    polishText,
  }), 'dsh-voice: transcribe_audio tool')
  ctx.effect(() => registerSearchVoiceNotesTool(ctx, { live }), 'dsh-voice: search_voice_notes tool')
}
