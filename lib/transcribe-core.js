import { mergeContextVocabulary } from './stats.js'
import { PRESET_PROVIDERS } from './providers.js'
import { isLoopback } from './http-util.js'
// Pure helpers for the transcribe path: chain selection and session commands.
//
// The Russian and Chinese phrases matched in this module are functional
// command data: they are compared against recognised speech, not shown as
// localized UI. Translating or removing them would break voice control, so
// they are intentionally kept in lib/ (#373).

/**
 * Build provider order for a mode, honouring localOnly.
 * @param {object} args
 * @param {boolean} args.localOnly
 * @param {{provider: string, model?: string}[]} args.chain
 * @param {string[]} args.customKeys
 * @param {string[]} args.knownKeys
 * @param {Record<string, string>} args.defaultModels
 * @returns {{order: string[], models: Record<string, string>}}
 */
export const MAX_CHAIN_LENGTH = 16

export function buildProviderOrder({ localOnly, chain, customKeys, knownKeys, defaultModels }) {
  const localEngines = new Set(['local-whisper', 'sensevoice', 'browser-webgpu'])
  const source = localOnly
    ? (chain || []).filter((e) => e && localEngines.has(e.provider))
    : (chain || [])
  const models = {}
  const order = []
  for (const entry of source) {
    if (!entry || !entry.provider) continue
    if (!knownKeys.includes(entry.provider) && !customKeys.includes(entry.provider)) continue
    // A duplicated or oversized client payload must not trigger repeated paid calls (#407).
    if (order.includes(entry.provider)) continue
    if (order.length >= MAX_CHAIN_LENGTH) break
    order.push(entry.provider)
    models[entry.provider] = entry.model || defaultModels[entry.provider] || ''
  }
  if (localOnly && order.length === 0) {
    throw new Error('localOnly mode is on, but no local engine (local-whisper or sensevoice) is in the chain')
  }
  return { order, models }
}

const SESSION_COMMANDS = [
  { re: /^(отправь|отправить|пошли|send|发送|发出去)\s*[.!?]*$/i, cmd: 'send' },
  { re: /^(отмени|отмена|cancel|отменить|取消|算了)\s*[.!?]*$/i, cmd: 'cancel' },
  { re: /^(стоп|stop|хватит|停止|暂停)\s*[.!?]*$/i, cmd: 'stop' },
  { re: /^(продолжи|continue|продолжай|继续)\s*[.!?]*$/i, cmd: 'continue' },
  { re: /^(отмени последнее|сотри последнее|удали последнее|откати последнее|undo|undo last|undo chunk|撤销|撤销上一句)\s*[.!?]*$/i, cmd: 'undo_chunk' },
  { re: /^(очисти|очистить|сотри всё|удали всё|clear|clear all|清空)\s*[.!?]*$/i, cmd: 'clear' },
  { re: /^(останови генерацию|останови агента|прерви генерацию|стоп агент|stop generation|stop agent|停止生成)\s*[.!?]*$/i, cmd: 'stop_generation' },
  { re: /^(переключи на диктовку|режим диктовки|switch to dictation|切换到听写)\s*[.!?]*$/i, cmd: 'switch_dictation' },
  { re: /^(переключи на голосовое|режим голосового|switch to voice note|切换到语音)\s*[.!?]*$/i, cmd: 'switch_voice_note' },
]

/**
 * @param {string} text
 * @returns {'send'|'cancel'|'stop'|'continue'|'undo_chunk'|null}
 */
export function sessionCommand(text) {
  const t = String(text || '').trim().toLowerCase()
  if (!t) return null
  for (const { re, cmd } of SESSION_COMMANDS) {
    if (re.test(t)) return cmd
  }
  return null
}

export const DEFAULT_BILINGUAL_PROMPT = 'TypeScript, Python, JavaScript, Docker, Git commit, PR, push, merge, branch, npm, pnpm, k8s, kubectl, PostgreSQL, Redis, API, JSON, async, await, bug, deploy, Linux, bash. Смешанная речь разработчика: русский язык с английскими терминами, командами и кодом.'

export function buildTranscriptionPrompt({
  vocabulary = [],
  contextWords = [],
  bilingualDeveloperPrompt = true,
  bilingualCustomPrompt = '',
  language = 'ru',
  maxWords = 50,
  previousTail = '',
} = {}) {
  const mergedVocab = mergeContextVocabulary(vocabulary, contextWords, maxWords)
  const isRuOrAuto = !language || language === 'ru' || language === 'auto'
  let primer = ''
  if (bilingualDeveloperPrompt && isRuOrAuto) {
    primer = (typeof bilingualCustomPrompt === 'string' && bilingualCustomPrompt.trim())
      ? bilingualCustomPrompt.trim()
      : DEFAULT_BILINGUAL_PROMPT
  }
  const vocabStr = mergedVocab.join(', ')
  let promptText = ''
  if (primer && vocabStr) {
    promptText = `${primer} Термины: ${vocabStr}.`
  } else if (primer) {
    promptText = primer
  } else {
    promptText = vocabStr
  }

  const tail = typeof previousTail === 'string' ? previousTail.trim().slice(0, 400) : ''
  if (tail) promptText = (promptText ? promptText + ' ' : '') + 'Continue after: ' + tail
  const keywords = [...mergedVocab]
  if (bilingualDeveloperPrompt && isRuOrAuto) {
    for (const w of ['Docker', 'Git', 'commit', 'PR', 'merge', 'branch', 'pnpm', 'npm', 'API', 'JSON', 'TypeScript', 'k8s', 'kubectl', 'PostgreSQL', 'Redis', 'GraphQL', 'Next.js', 'FastAPI', 'rebase', 'cherry-pick']) {
      if (!keywords.includes(w)) keywords.push(w)
    }
  }

  return {
    vocabulary: mergedVocab,
    promptText: promptText.trim(),
    keywords: keywords.slice(0, maxWords).join(', '),
  }
}

export const TRANSLATE_TARGETS = ['off', 'en', 'ru', 'zh']
export const TRANSLATE_LANGUAGE_NAMES = { en: 'English', ru: 'Russian', zh: 'Chinese' }

export function normalizeTranslateTo(value, fallback = 'off') {
  const v = String(value || '').trim().toLowerCase()
  if (TRANSLATE_TARGETS.includes(v)) return v
  const f = String(fallback || '').trim().toLowerCase()
  return TRANSLATE_TARGETS.includes(f) ? f : 'off'
}

export function supportsNativeTranslation(providerKey, cfg = {}, customProviders = null) {
  const key = String(providerKey || '').trim()
  if (!key) return false
  if (key === 'local-whisper' || key === 'groq' || key === 'openai') return true
  if (Object.prototype.hasOwnProperty.call(PRESET_PROVIDERS, key)) return false
  const list = Array.isArray(customProviders) ? customProviders : (Array.isArray(cfg.customProviders) ? cfg.customProviders : [])
  const spec = list.find((c) => c && String(c.key || '').trim() === key)
  return Boolean(spec && String(spec.template || 'openai-transcriptions') !== 'openai-chat-audio')
}

export function resolveTranslationStrategy({
  translateTo = 'off',
  provider = '',
  cfg = {},
  customProviders = null,
  subMode = 'clean',
  translationDone = false,
} = {}) {
  const target = normalizeTranslateTo(translateTo, cfg.translateTo)
  if (target === 'off') return { translateTo: 'off', strategy: 'off', needsLlm: false }
  if (String(subMode || '').toLowerCase() === 'verbatim') return { translateTo: target, strategy: 'skip', needsLlm: false }
  if (translationDone === true) return { translateTo: target, strategy: 'native', needsLlm: false }
  if (target === 'en' && supportsNativeTranslation(provider, cfg, customProviders)) {
    return { translateTo: target, strategy: 'native', needsLlm: false }
  }
  if (cfg && cfg.localOnly === true) {
    let local = false
    if (cfg.polishBaseUrl) {
      try { local = isLoopback(new URL(cfg.polishBaseUrl).hostname) } catch { local = false }
    }
    if (!local) return { translateTo: target, strategy: 'blocked', needsLlm: false }
  }
  return { translateTo: target, strategy: 'llm', needsLlm: true }
}
