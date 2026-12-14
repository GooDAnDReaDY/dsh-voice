// Subsystem for transcription pipeline, LLM polish, and agent tool registration (#304)
import { toWav16k } from './wav.js'
import { makeProviders, KNOWN_KEYS, DEFAULT_MODELS } from './providers.js'
import { runChain } from './chain.js'
import { buildTranscriptionPrompt, buildProviderOrder } from './transcribe-core.js'
import { registerTranscribeAudioTool } from './tool.js'
import { createPolishText } from './polish.js'
import { redactText } from './redact.js'
import { createProviderGuard, filterByBudget } from './guard.js'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { credentialRef } from '@deepseek-ai/dsh-credentials'

export function createSecretResolver(ctx) {
  return async (ref) => {
    if (!ref || typeof ref !== 'string') return ''
    try {
      const resolved = await ctx.credentials.resolve(credentialRef(ref))
      return (typeof resolved === 'string' ? resolved : resolved?.value) || ''
    } catch {
      return ''
    }
  }
}

export function createServerPipeline({ ctx, live, statsTracker, fetchImpl = (...args) => fetch(...args) }) {
  const resolveKey = createSecretResolver(ctx)
  const guard = createProviderGuard()

  async function transcribe(modeCfg, bytes, mime, signal, contextWords) {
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
    })
    let safePrompt = promptText
    let safeKeywords = keywords
    if (cfg.redactPII !== false && !cfg.localOnly) {
      const redactedPrompt = redactText(promptText)
      if (redactedPrompt.total > 0) {
        safePrompt = redactedPrompt.text
        safeKeywords = Array.isArray(keywords) ? redactText(keywords.join(' ')).text.split(/\s+/).filter(Boolean) : keywords
        if (typeof statsTracker.recordRedaction === 'function') {
          statsTracker.recordRedaction({
            counts: redactedPrompt.counts,
            total: redactedPrompt.total,
            provider: 'stt-prompt',
            destination: 'cloud-stt',
          })
        }
      }
    }

    const providers = makeProviders(
      { resolveKey, fetchImpl, cfg, toWav: (b, sig) => toWav16k(b, cfg.ffmpegBin, sig || signal, { normalize: cfg.audioNormalize !== false }) },
      { bytes, mime, lang: modeCfg.language, signal, models, vocabulary: vocab, promptText: safePrompt, keywords: safeKeywords },
    )
    const recordAttempt = (key, result) => {
      if (cfg.circuitBreaker !== false) guard.record(key, Boolean(result && result.ok))
      statsTracker.record(key, result)
    }
    return runChain(chain, providers, recordAttempt)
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
}
