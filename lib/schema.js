// lib/schema.js — Schemastery configuration schemas for @goodandready/dsh-voice
import z from '@deepseek-ai/schemastery'
import { PROVIDER_KEYS, PRESET_KEYS, CUSTOM_TEMPLATES } from './providers.js'

export const ChainEntry = z.object({
  provider: z.string().default('local-whisper')
    .description(`Provider key. Built in: ${PROVIDER_KEYS.join(', ')}. `
      + `Ready-made, just add the key: ${PRESET_KEYS.join(', ')}. `
      + 'Or the name of an entry from customProviders. '
      + '"browser" recognises speech via Web Speech API; '
      + '"browser-webgpu" runs offline Whisper directly in the page via WebGPU/WASM; '
      + 'put a normal host provider after them as a fallback.'),
  model: z.string().default('')
    .description('Model override. Empty means the provider default.'),
})

// Custom provider: everything needed to call any OpenAI-compatible API.
export const CustomProvider = z.object({
  key: z.string().default('')
    .description('Name used in the chains above. Must differ from the built-in keys.'),
  template: z.string().default('openai-transcriptions')
    .description(`API shape: ${CUSTOM_TEMPLATES.join(' or ')}. `
      + 'OpenRouter has no /audio/transcriptions, use openai-chat-audio there.'),
  baseURL: z.string().default('')
    .description('API root without a trailing slash, e.g. https://openrouter.ai/api/v1'),
  model: z.string().default(''),
  keyEnv: z.string().default('')
    .description('Credential name holding the API key. Empty means no authorization header.'),
  prompt: z.string().default('')
    .description('openai-chat-audio only: instruction sent along with the audio. '
      + 'Empty means the built-in one.'),
  wsUrl: z.string().default('')
    .description('Optional stream WebSocket URL for custom live streaming (wss:// for external, ws:// only for loopback/LAN).'),
})

export const VoiceMacro = z.object({
  trigger: z.string().default(''),
  template: z.string().default(''),
  autoSend: z.boolean().default(false)
    .description('Send the substituted macro result immediately; destructive slash commands require confirmation.'),
})

export const TtsChainEntry = z.object({
  provider: z.string().default('browser-speech'),
  model: z.string().default(''),
  voice: z.string().default(''),
})

export const TtsProviderSpec = z.object({
  key: z.string().default(''),
  baseURL: z.string().default(''),
  model: z.string().default(''),
  keyEnv: z.string().default(''),
  voice: z.string().default(''),
})

export const BaseConfig = z.object({
  sessionCohesion: z.boolean().default(true)
    .description('Carry the last sentences of the current dictation session into the next chunk for continuity across pauses.'),
  cohesionWindowSec: z.number().min(5).max(300).default(30)
    .description('Reset the dictation cohesion context after this many seconds without a new chunk.'),
  attachActiveFileContext: z.boolean().default(false)
    .description('In bug/task dictation modes include the relative active file path and up to 500 selected code characters in polish prompts; selection is redacted before cloud models.'),
  dictation: z.object({
    chain: z.array(ChainEntry)
      .default([{ provider: 'deepgram', model: '' }, { provider: 'groq', model: '' }, { provider: 'local-whisper', model: '' }])
      .description('Fallback chain for dictation. Speed matters more than accuracy here.'),
    language: z.string().default('')
      .description('Recognition language code for dictation (e.g. "en", "ru", "zh", or empty string for auto-detection).'),
    vadSilenceMs: z.number().default(700)
      .description('Silence longer than this ends a phrase and sends the chunk.'),
    sendDelayMs: z.number().default(0)
      .description('Dictation: wait this many ms after a phrase before appending it, with a cancel window. 0 disables the delay.'),
    polish: z.boolean().default(false)
      .description('Polish the transcript through the harness model before inserting: punctuation, paragraphs, filler-word removal.'),
    stream: z.boolean().default(false)
      .description('Continuous dictation: cut phrases by a timer instead of waiting for a long silence, so text flows while you speak.'),
    streamChunkMs: z.number().default(1200)
      .description('Continuous dictation: phrase length in ms of uninterrupted speech before the chunk is sent.'),
    vadAdapt: z.number().min(0).max(1).default(0)
      .description('Adaptive silence threshold: 0 = fixed (current behaviour); >0 shrinks the threshold during dense speech and grows it during pauses.'),
  }).default({}),
  message: z.object({
    chain: z.array(ChainEntry)
      .default([{ provider: 'groq', model: '' }, { provider: 'hf', model: '' }, { provider: 'local-whisper', model: '' }])
      .description('Fallback chain for voice messages. Accuracy matters more than speed.'),
    language: z.string().default('')
      .description('Recognition language code for messages (e.g. "en", "ru", "zh", or empty string for auto-detection).'),
    autoSendMs: z.number().default(4000)
      .description('Cancel window before the recognized text is sent to the agent.'),
    sessionCommands: z.boolean().default(false)
      .description('Voice session commands: a clean "send", "cancel", "stop", "continue" does not become text — it drives the composer/session.'),
    polishSend: z.boolean().default(false),
    editablePreview: z.boolean().default(true)
      .description('Polish the whole composed draft through the model right before sending, not just single phrases.'),
  }).default({}),
  hotkey: z.string().default('Control')
    .description('Hold this key anywhere in the page to record a voice message; release to send, '
      + 'Escape to discard. Modifier names (Control, Alt, Shift) or a KeyboardEvent code. '
      + 'Empty disables the hotkey.'),
  customProviders: z.array(CustomProvider).default([])
    .description('Own recognition providers, usable in both chains next to the built-in ones.'),
  deepgramKeyEnv: z.string().default('DEEPGRAM_API_KEY'),
  openaiKeyEnv: z.string().default('OPENAI_API_KEY'),
  deepgramBaseUrl: z.string().default('https://api.deepgram.com')
    .description('Deepgram-compatible host. Point this at a private/self-hosted Deepgram deployment '
      + 'instead of the public api.deepgram.com endpoint.'),
  groqKeyEnv: z.string().default('GROQ_API_KEY'),
  hfTokenEnv: z.string().default('HF_TOKEN'),
  whisperUrl: z.string().default('http://127.0.0.1:8001/inference'),
  whisperBin: z.string().default('whisper-server')
    .description('whisper.cpp server binary, looked up in PATH unless an absolute path is given.'),
  whisperModel: z.string().default('')
    .description('Absolute path to the ggml model. Autostart stays off while this is empty; '
      + 'point it at your own model file to let the plugin launch whisper.cpp itself.'),
  autoStart: z.boolean().default(true)
    .description('Launch the local whisper.cpp server on activation if the port is free. '
      + 'Requires whisperModel to be set.'),
  ffmpegBin: z.string().default('ffmpeg')
    .description('ffmpeg used to convert browser webm/opus into the WAV that whisper.cpp requires.'),
  daemonIdleTimeoutMin: z.number().min(0).max(240).default(0)
    .description('Idle timeout in minutes for local whisper/SenseVoice daemons (0 disables; 5-240). Sleeping daemons wake on demand.'),
  timeoutMs: z.number().default(120000),
  allowedAudioDirs: z.array(z.string()).default([]),
  maxFileBytes: z.number().default(25 * 1024 * 1024),
  normalizeTranscript: z.boolean().default(false)
    .description('transcribe_audio: convert spoken numbers to digits and tidy punctuation.'),
  beep: z.boolean().default(false)
    .description('Play a short beep when recording starts and stops.'),
  localOnly: z.boolean().default(false)
    .description('Restrict both chains to local-whisper only: fully offline, no cloud providers.'),
  privacyWarnings: z.boolean().default(true)
    .description('Show local/cloud/browser badges in the fallback chains and warn when audio can reach a cloud provider.'),
  redactPII: z.boolean().default(true)
    .description('Redact API keys, tokens, e-mail addresses and card numbers before transcript text is sent to a cloud endpoint or the harness LLM. Local endpoints receive raw text.'),
  costTracking: z.boolean().default(true)
    .description('Estimate and display the cost of cloud recognition in the provider dashboard.'),
  dailyBudgetUsd: z.number().min(0).default(0)
    .description('Daily cloud STT budget in USD. 0 disables the cap.'),
  monthlyBudgetUsd: z.number().min(0).default(0)
    .description('Monthly cloud STT budget in USD (calendar month, UTC). 0 disables the cap.'),
  budgetWarnPercent: z.number().min(50).max(99).default(80)
    .description('Warn when usage reaches this percent of the daily or monthly budget.'),
  budgetFallbackMode: z.union(['block', 'local-only', 'warn']).default('block')
    .description('Budget policy: block filters cloud providers (legacy), local-only filters cloud and reports downgrade, warn only warns.'),
  adaptiveRouting: z.union(['off', 'circuit-breaker', 'latency']).default('off')
    .description('Provider routing mode: off (legacy order), circuit-breaker (skip OPEN providers), latency (sort healthy providers within the same privacy class by avgTookMs).'),
  twoPassRefine: z.boolean().default(false)
    .description('Two-pass dictation: live draft text followed by an accurate refine pass using refineChain (or the main chain when empty).'),
  refineChain: z.array(ChainEntry).default([])
    .description('Optional provider chain for the accurate two-pass refine pass; empty uses the main mode chain.'),
  circuitBreaker: z.boolean().default(true)
    .description('Temporarily skip a provider after repeated failures and retry it after a cooldown.'),
  cloudInterim: z.boolean().default(false)
    .description('Run cloud interim transcription on WebSocket chunks when no local engine is alive. Adds cloud latency and cost.'),
  cloudInterimIntervalMs: z.number().min(250).max(10000).default(1500)
    .description('Minimum interval between cloud interim requests.'),
  cloudStreaming: z.boolean().default(false)
    .description('Live WebSocket streaming for cloud providers that support it (Deepgram): interim and final text from one upstream connection. Adds cloud cost.'),
  audioVaultEnabled: z.boolean().default(true)
    .description('Keep recent recordings locally in browser IndexedDB (Audio Vault) for replay and retry.'),
  audioVaultLimit: z.number().min(1).max(20).default(5)
    .description('Maximum number of recordings in the local Audio Vault.'),
  audioVaultTtlHours: z.number().min(1).max(168).default(24)
    .description('Audio Vault retention in hours.'),
  inboxEnabled: z.boolean().default(false)
    .description('Watch-folder batch transcription: automatically transcribe new audio files from inboxDir.'),
  inboxDir: z.string().default('')
    .description('Absolute path of the Voice Inbox watch folder (loopback-only sensitive setting).'),
  inboxOutputFormat: z.union(['markdown', 'srt', 'plain']).default('markdown')
    .description('Voice Inbox transcript output format.'),
  inboxDiarize: z.boolean().default(false)
    .description('Request speaker diarization for Voice Inbox files.'),
  inboxPollSec: z.number().min(10).max(3600).default(30)
    .description('Voice Inbox watch-folder polling interval in seconds.'),
  companionEnabled: z.boolean().default(false)
    .description('LAN companion microphone via QR pairing (loopback-only sensitive setting).'),
  cloudStreamingProvider: z.union(['auto', 'deepgram', 'openai', 'custom']).default('auto')
    .description('Cloud live streaming provider: "auto" picks the first live-capable provider of the chain with a valid key.'),
  localStreaming: z.boolean().default(false)
    .description('Continuous local interim transcription over the WebSocket stream using incremental windows of the local whisper.cpp / SenseVoice engines.'),
  localStreamIntervalMs: z.number().min(250).max(5000).default(700)
    .description('Interval between incremental local interim requests in milliseconds.'),
  learnFromEdits: z.boolean().default(true)
    .description('Learn frequent replacements (1–3 words, including multi-word terms) from edits of inserted dictation and suggest adding them to the jargon dictionary.'),
  learningThreshold: z.number().min(1).max(10).default(3)
    .description('Repeated corrections required before a learned replacement is suggested (1–10).'),
  projectGlossary: z.boolean().default(true)
    .description('Automatically index technical terms from the active workspace manifests, README headings/code spans and top-level src/lib module names.'),
  maxProjectTerms: z.number().min(10).max(200).default(80)
    .description('Maximum number of terms extracted from the active workspace for the project glossary.'),
  enableVoiceNotesSearch: z.boolean().default(false)
    .description('Opt-in: persist recognized voice notes and let the read-only search_voice_notes agent tool search local history (PII redacted).'),
  allowVideoExtraction: z.boolean().default(true)
    .description('Allow extracting the audio track from MP4, MKV and MOV video files for /transcribe and transcribe_audio.'),
  maxAudioDurationSec: z.number().min(1).max(14400).default(7200)
    .description('Maximum audio/video duration processed for file transcription (default 7200 s).'),
  chunkDurationSec: z.number().min(10).max(3600).default(600)
    .description('Long audio is split near silence around this chunk duration (default 600 s).'),
  localDiarizationBin: z.string().default('sherpa-onnx-offline-speaker-diarization')
    .description('Binary used for optional local offline diarization when both diarization models are installed.'),
  hotkeys: z.array(z.object({
    action: z.union(['dictation', 'message', 'translate']).default('message'),
    hotkey: z.string().default(''),
    mode: z.union(['hold', 'toggle']).default('hold'),
  })).default([])
    .description('Multiple push-to-talk bindings: action (dictation or message), key combination and mode (hold or toggle). When empty the legacy hotkey setting is used as a single message/hold binding.'),
  audioPreprocess: z.boolean().default(true)
    .description('Apply a high-pass/low-pass filter and compressor in the browser before audio is sent to STT.'),
  audioHighpassHz: z.number().min(20).max(400).default(80)
    .description('Client-side high-pass cutoff in Hz.'),
  audioLowpassHz: z.number().min(3000).max(16000).default(8000)
    .description('Client-side low-pass cutoff in Hz.'),
  audioCompressor: z.boolean().default(true)
    .description('Apply a dynamics compressor to keep speech level consistent.'),
  audioNormalize: z.boolean().default(true)
    .description('Apply ffmpeg loudnorm to WAV conversions for local whisper.cpp / SenseVoice.'),
  workspaceGlossary: z.boolean().default(true)
    .description('Persist per-project terms from the composer and session, and reuse them in STT prompts.'),
  voiceDrafts: z.boolean().default(true)
    .description('Enable voice commands that generate issue, commit, checklist, or bug-report drafts.'),
  voiceEditing: z.boolean().default(true)
    .description('Enable voice commands that rewrite the selected text (shorter, formal, translate).'),
  micDeviceId: z.string().default('')
    .description('Microphone device id for recording. Empty means the system default.'),
  noiseGateDb: z.number().default(-45)
    .description('Audio noise gate threshold in dB for client-side recording (-50 to -25 dB, or <= -90 to disable). Silence below this threshold cuts ambient background noise and prevents false VAD triggers.'),
  lowVolumeThreshold: z.number().min(0).max(1).default(0.08)
    .description('Recording level (0..1) below which the "Low signal / speak louder" hint appears while dictating. Lower it for quiet microphones; 0 disables the hint.'),
  vadEngine: z.union(['silero', 'heuristic', 'amplitude']).default('silero')
    .description('Voice activity detection engine: neural Silero VAD (ONNX/WASM), the built-in RMS/ZCR heuristic, or a classic amplitude threshold. Silero falls back to the heuristic when its runtime or model is unavailable.'),
  vadModelUrl: z.string().default('')
    .description('Optional self-hosted URL of the Silero VAD ONNX model. Empty uses the bundled CDN model on first use.'),
  streamingWs: z.boolean().default(true)
    .description('Enable ultra-low latency WebSocket streaming to local SenseVoice/Whisper servers with seamless HTTP fallback.'),
  historyLimit: z.number().default(20)
    .description('How many recent dictation inserts to keep for undo in the browser. 0 disables history.'),
  vocabulary: z.array(z.string()).default([])
    .description('Custom words (names, terms) hinted to providers so they recognize them correctly.'),
  contextGlossary: z.boolean().default(true)
    .description('Automatically extract code words and terms from context and hint them to STT providers.'),
  bilingualDeveloperPrompt: z.boolean().default(true)
    .description('Inject bilingual developer primer (git, docker, npm, PR, etc.) into the STT prompt so mixed RU/EN technical speech is transcribed accurately.'),
  bilingualCustomPrompt: z.string().default('')
    .description('Optional custom terms or prompt primer for the bilingual developer prompt.'),
  noiseSuppression: z.boolean().default(true)
    .description('Legacy toggle for hardware noise suppression, echo cancellation, and auto gain control.'),
  noiseSuppressionMode: z.union(['browser', 'rnnoise', 'off']).default('browser')
    .description('Noise suppression mode: browser WebRTC NS (default), client-side RNNoise WASM worklet, or off. Legacy noiseSuppression=false maps to off.'),
  spokenFormatting: z.boolean().default(false)
    .description('Convert spoken formatting commands (new line, paragraph, bullet, heading, code block, punctuation) in the transcript.'),
  tabCaptureEnabled: z.boolean().default(false)
    .description('Show the Tab audio capture button (Chromium getDisplayMedia) for transcribing a browser tab or call. Off by default.'),
  tabCaptureMixMic: z.boolean().default(false)
    .description('When capturing tab audio, also mix the microphone input into the captured stream.'),
  voiceCommands: z.boolean().default(false)
    .description('During dictation, spoken edit commands ("new line", "paragraph") become real line breaks instead of words.'),
  wakeWord: z.string().default('')
    .description('Heads-free dictation: a phrase that, when recognized by the browser leg, starts a recording. Empty disables.'),
  bargeIn: z.boolean().default(false)
    .description('Ongoing playback or a long turn is interrupted by detected speech (browser leg).'),
  polishBaseUrl: z.string().default('')
    .description('Offline polish: OpenAI-compatible /chat/completions endpoint (e.g. local Ollama). Empty uses the harness model.'),
  polishModel: z.string().default('')
    .description('Offline polish: model id on polishBaseUrl.'),
  polishKeyEnv: z.string().default('')
    .description('Offline polish: credential name for the api key. Empty means no Authorization header.'),
  polishProvider: z.string().default('')
    .description('Harness polish: provider id. Empty uses the agent default model selection.'),
  polishModelId: z.string().default('')
    .description('Harness polish: model id. Empty uses the agent default model selection.'),
  sensevoiceUrl: z.string().default('http://127.0.0.1:6006/api/v1/asr')
    .description('SenseVoice-ONNX / Sherpa-ONNX endpoint: POST /api/v1/asr or OpenAI-compatible /v1/audio/transcriptions.'),
  sensevoiceBin: z.string().default('sherpa-onnx-offline-http-server')
    .description('SenseVoice / sherpa-onnx executable binary used when autostart is enabled.'),
  sensevoiceModel: z.string().default('')
    .description('SenseVoice / sherpa-onnx model path or model identifier.'),
  sensevoiceAutostart: z.boolean().default(false)
    .description('Start the local SenseVoice / sherpa-onnx server process automatically on startup.'),
  sensevoiceProvider: z.union(['cpu', 'coreml', 'openvino', 'cuda', 'rknn']).default('cpu')
    .description('Execution provider for sherpa-onnx: "cpu", "coreml" (Apple Silicon), "openvino", "cuda", "rknn" (Rockchip RK3588/RK3568 NPU on ARM SBC with RKNN models).'),
  sensevoiceThreads: z.number().default(4)
    .description('Execution thread count for local SenseVoice / sherpa-onnx on CPU/SBC.'),
  webgpuModel: z.string().default('onnx-community/whisper-tiny')
    .description('In-browser offline WebGPU Whisper model identifier (e.g. "onnx-community/whisper-tiny").'),
  visualizerStyle: z.union(['liquid-wave', 'dynamic-orb', 'bars', 'off']).default('liquid-wave')
    .description('Audio visualizer animation style in the recording pill: "liquid-wave", "dynamic-orb", "bars", or "off".'),
  gatedTurnTaking: z.boolean().default(true)
    .description('Gated mode for speakers: pause recording or ignore input while assistant TTS is speaking to prevent acoustic feedback.'),
  autoSendVisualRing: z.boolean().default(true)
    .description('Show animated circular countdown ring on recording pill before auto-sending.'),
  voiceActions: z.boolean().default(true)
    .description('Enable spoken action triggers ("send", "cancel", "clear", "new line" in English/Russian).'),
  techJargonCorrection: z.boolean().default(true)
    .description('Apply developer lexicon and IT jargon normalization (GitHub, Docker, pnpm, Kubernetes, etc.).'),
  jargonDictionary: z.array(z.object({ from: z.string(), to: z.string() })).default([])
    .description('Custom jargon replacement dictionary.'),
  liveInterimPreview: z.boolean().default(true)
    .description('Display real-time interim speech preview (ghost text) in the recording pill.'),
  audioFeedback: z.boolean().default(true)
    .description('Play subtle acoustic feedback cues via Web Audio API on start, stop, and success.'),
  structuredPromptVoice: z.boolean().default(true)
    .description('Target voice dictation and numeric choices to active DSH structured prompt modals.'),
  showDictationModeButton: z.boolean().default(true)
    .description('Show dictation processing mode cycle button in composer.'),
  showDictationButton: z.boolean().default(true)
    .description('Show voice typing (microphone) button in composer.'),
  showMessageButton: z.boolean().default(true)
    .description('Show voice message button in composer.'),
  dictationMode: z.union(['verbatim', 'clean', 'task', 'note', 'bug']).default('clean')
    .description('Dictation post-processing mode: "verbatim", "clean", "task", or "note".'),
  translateTo: z.union(['off', 'en', 'ru', 'zh']).default('off')
    .description('Live Translate target: off, en (RU→EN), ru, or zh. Native STT translate is used for English when available, otherwise LLM translation during polish; verbatim keeps the original text.'),
  confidenceThreshold: z.number().min(0).max(1).default(0.65)
    .description('Word-level confidence threshold (0-1): words below it are reported as lowConfidenceWords and highlighted in preview.'),
  ttsAutoSpeak: z.boolean().default(false)
    .description('Automatically speak assistant replies in voice mode when observed in the chat.'),
  ttsChain: z.array(TtsChainEntry)
    .default([{ provider: 'browser-speech', model: '', voice: '' }])
    .description('Text-to-speech fallback chain: browser-speech, piper/kokoro local OpenAI-compatible, openai-tts, deepgram-aura, or a configured ttsProviders key.'),
  ttsBaseUrl: z.string().default('')
    .description('Local OpenAI-compatible /audio/speech endpoint for piper/kokoro or custom-tts.'),
  ttsModel: z.string().default('')
    .description('Default TTS model for local/custom TTS endpoints.'),
  ttsVoice: z.string().default('alloy')
    .description('Default TTS voice name.'),
  ttsKeyEnv: z.string().default('')
    .description('Optional credential name for the local/custom TTS endpoint.'),
  ttsProviders: z.array(TtsProviderSpec).default([])
    .description('Custom OpenAI-compatible TTS endpoints referenced by key in ttsChain.'),
  externalTriggerEnabled: z.boolean().default(false)
    .description('Opt-in loopback POST /dsh-voice/trigger endpoint for OS hotkeys/Stream Deck/pedals, delivered to the active UI tab via SSE.'),
  productivityStatsEnabled: z.boolean().default(true)
    .description('Collect numeric speech productivity aggregates (words, sessions, audio seconds, WPM, fillers removed, estimated time saved) in state/dsh-voice/productivity.json without transcript text.'),
  typingWpmBaseline: z.number().min(10).max(300).default(40)
    .description('Typing speed baseline in words per minute used for estimatedTimeSavedMin.'),
  dictationPrompts: z.object({
    clean: z.string().default(''),
    task: z.string().default(''),
    note: z.string().default(''),
    bug: z.string().default(''),
  }).default({})
    .description('Custom prompt templates for dictation modes.'),
  voiceMacros: z.array(VoiceMacro).default([])
    .description('User voice action macros (spoken trigger phrase -> structured prompt replacement).'),
})

export function markVolatile(schema) {
  return (schema && typeof schema.volatile === 'function') ? schema.volatile() : schema
}

export function makeVolatile(schema) {
  if (!schema || typeof schema !== 'object' || !schema.dict) return markVolatile(schema)
  const dict = {}
  for (const [k, v] of Object.entries(schema.dict)) {
    dict[k] = markVolatile(v)
  }
  const res = z.object(dict)
  if (typeof schema.description === 'function' && schema.meta?.description) {
    return res.description(schema.meta.description)
  }
  return res
}

export const Config = typeof z.number().volatile === 'function'
  ? makeVolatile(BaseConfig)
  : BaseConfig

export function isVolatileRef(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) && typeof value.get === 'function'
}

export function plainConfig(value) {
  while (typeof value === 'function') {
    value = value()
  }
  if (isVolatileRef(value)) return plainConfig(value.get())
  if (value === null || typeof value !== 'object') return value
  if (value instanceof Date || value instanceof RegExp || (typeof Buffer !== 'undefined' && Buffer.isBuffer(value))) {
    return value
  }
  if (Array.isArray(value)) return value.map(plainConfig)
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plainConfig(v)]))
}

/**
 * Normalize raw configuration (including volatile boxes or partial settings)
 * into a deterministic validated configuration object (#305).
 */
export function resolveConfig(rawConfig) {
  const unwrapped = plainConfig(rawConfig ?? {})
  const input = (unwrapped && typeof unwrapped === 'object' && !Array.isArray(unwrapped)) ? unwrapped : {}
  let validated
  try {
    validated = plainConfig(BaseConfig(structuredClone(input)))
  } catch (err) {
    console.warn('[dsh-voice:schema] config validation failed, using raw fallback:', err?.message || err)
    const defaults = plainConfig(BaseConfig({}))
    validated = { ...defaults, ...input }
    if (typeof validated.lowVolumeThreshold !== 'number' || !Number.isFinite(validated.lowVolumeThreshold)) {
      validated.lowVolumeThreshold = defaults.lowVolumeThreshold
    } else {
      validated.lowVolumeThreshold = Math.min(1, Math.max(0, validated.lowVolumeThreshold))
    }
  }
  // customProviders[].baseURL must be an http(s) URL (#406): reject file:, data: or relative values.
  if (Array.isArray(validated.customProviders)) {
    validated.customProviders = validated.customProviders.map((entry) => {
      if (!entry || typeof entry !== 'object') return entry
      const base = String(entry.baseURL || '').trim()
      const next = { ...entry }
      if (base && !/^https?:\/\//i.test(base)) {
        console.warn('[dsh-voice:schema] custom provider baseURL must be http(s), ignoring:', base)
        next.baseURL = ''
      }
      const ws = String(entry.wsUrl || '').trim()
      if (ws) {
        let valid = false
        try {
          const u = new URL(ws)
          if (u.username || u.password) valid = false
          else if (u.protocol === 'wss:') valid = true
          else if (u.protocol === 'ws:') {
            const host = u.hostname.toLowerCase()
            valid = host === 'localhost' || host === '::1' || host === '[::1]' || host === '127.0.0.1'
              || /^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host)
              || /^172\.(1[6-9]|2\d|3[01])\./.test(host)
          }
        } catch { /* malformed URL */ void 0 }
        if (!valid) {
          console.warn('[dsh-voice:schema] custom provider wsUrl must be wss:// or ws:// on loopback/LAN, ignoring:', ws)
          next.wsUrl = ''
        } else {
          next.wsUrl = ws
        }
      }
      return next
    })
  }
  return {
    ...validated,
    noiseSuppressionMode: (input.noiseSuppressionMode === undefined && input.noiseSuppression === false)
      ? 'off'
      : (['browser', 'rnnoise', 'off'].includes(validated.noiseSuppressionMode) ? validated.noiseSuppressionMode : (validated.noiseSuppression === false ? 'off' : 'browser')),
    deepgramBaseUrl: String(validated.deepgramBaseUrl || 'https://api.deepgram.com').trim() || 'https://api.deepgram.com',
    whisperUrl: String(validated.whisperUrl || 'http://127.0.0.1:8001/inference').trim() || 'http://127.0.0.1:8001/inference',
    sensevoiceUrl: String(validated.sensevoiceUrl || 'http://127.0.0.1:6006/api/v1/asr').trim() || 'http://127.0.0.1:6006/api/v1/asr',
  }
}
