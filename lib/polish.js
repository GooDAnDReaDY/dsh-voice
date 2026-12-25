import { isLoopback } from './http-util.js'
import { resolveDictationPrompt } from './dictation-modes.js'
// Transcript polish. Pure factory: inject fetch, key resolver, LLM, config.
// On any failure return the original text — polish must never block input.

/**
 * @param {object} deps
 * @param {(ref: string) => Promise<string>} deps.resolveKey
 * @param {typeof fetch} deps.fetchImpl
 * @param {() => object} deps.getConfig live plugin config
 * @param {{ stream: Function } | null} deps.llm harness LLM service (optional)
 * @param {() => ({provider: string, model: string} | null)} [deps.getAgentDefaultModel]
 */
export function createPolishText({ resolveKey, fetchImpl, getConfig, llm, getAgentDefaultModel, createUserMessage: createUserMessageFn, redactText, onRedaction, logger }) {
  return async function polishText(text, modeCfg, signal) {
    const enable = modeCfg && (modeCfg.polish === true || modeCfg.polishSend === true)
    if (!enable || !text) return text
    const subMode = (modeCfg && (modeCfg.subMode || modeCfg.dictationMode)) || 'clean'
    if (subMode === 'verbatim') return text

    const cfg = getConfig() || {}
    if (cfg.localOnly) {
      if (!cfg.polishBaseUrl) return text
      try {
        const u = new URL(cfg.polishBaseUrl)
        if (!isLoopback(u.hostname)) return text
      } catch {
        // Malformed local polish endpoint: skip polish in localOnly mode.
        logger?.debug?.(`[dsh-voice:polish] invalid polishBaseUrl: ${cfg.polishBaseUrl}`)
        return text
      }
    }

    let safeText = text
    let localEndpoint = false
    if (cfg.polishBaseUrl) {
      try {
        localEndpoint = isLoopback(new URL(cfg.polishBaseUrl).hostname)
      } catch { /* malformed endpoint is handled below */ void 0 }
    }
    if (!localEndpoint && cfg.redactPII !== false && typeof redactText === 'function') {
      const redacted = redactText(text)
      if (redacted.total > 0) {
        safeText = redacted.text
        if (typeof onRedaction === 'function') {
          onRedaction({
            counts: redacted.counts,
            total: redacted.total,
            provider: cfg.polishBaseUrl ? 'polish-endpoint' : 'harness-llm',
            destination: cfg.polishBaseUrl ? 'remote-endpoint' : 'harness',
          })
        }
      }
    }

    const customPrompts = (modeCfg && modeCfg.prompts) || cfg.dictationPrompts || {}
    const customInstruction = (modeCfg && typeof modeCfg.prompt === 'string' && modeCfg.prompt.trim()) ? modeCfg.prompt : null
    const ask = customInstruction
      ? (customInstruction.includes('{text}') ? customInstruction.replaceAll('{text}', safeText) : `${customInstruction}\n\n${safeText}`)
      : (resolveDictationPrompt(subMode, customPrompts, safeText) || safeText)

    if (ask === safeText) return text

    try {
      // Local OpenAI-compatible endpoint when configured.
      if (cfg.polishBaseUrl) {
        const headers = { 'content-type': 'application/json' }
        if (cfg.polishKeyEnv) {
          const key = await resolveKey(cfg.polishKeyEnv)
          if (key) headers.authorization = 'Bearer ' + key
        }
        const res = await fetchImpl(
          String(cfg.polishBaseUrl).replace(/\/+$/, '') + '/chat/completions',
          {
            method: 'POST',
            headers,
            signal,
            body: JSON.stringify({
              model: cfg.polishModel || 'local-model',
              messages: [{ role: 'user', content: ask }],
            }),
          },
        )
        if (!res.ok) return text
        const data = await res.json().catch(() => null)
        const pick = data && data.choices && data.choices[0] && data.choices[0].message
          && data.choices[0].message.content
        return (pick && String(pick).trim()) || text
      }
      // Harness model.
      if (!llm || typeof llm.stream !== 'function') return text

      const sel = (typeof getAgentDefaultModel === 'function' && getAgentDefaultModel()) || null
      const provider = cfg.polishProvider || (sel && sel.provider) || ''
      const model = cfg.polishModelId || (sel && sel.model) || ''
      if (!provider || !model) return text
      let acc = ''
      // createUserMessage comes from @deepseek-ai/dsh-llm. Inject it here so
      // tests can exercise the harness path without installing peer deps;
      // production wires the real helper via index.js.
      const makeUser = createUserMessageFn
        || (await import('@deepseek-ai/dsh-llm')).createUserMessage
      for await (const chunk of llm.stream({
        provider,
        model,
        messages: [makeUser({ content: [{ type: 'text', text: ask }], source: { kind: 'user' } })],
        signal,
      })) {
        if (chunk && chunk.type === 'text-delta' && typeof chunk.text === 'string') acc += chunk.text
      }
      const clean = acc.trim()
      return clean || text
    } catch (err) {
      logger?.debug?.(`[dsh-voice:polish] polish failed, returning original text: ${err?.message || err}`)
      return text
    }
  }
}
