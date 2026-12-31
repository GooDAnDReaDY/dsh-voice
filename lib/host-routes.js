import { readFileSync } from 'node:fs'
// HTTP host routes registered on ctx.webServer.
import os from 'node:os'
import { readJsonObject, writeJson, writeMethodNotAllowed, isLoopback, isTrustedCaller, getVoiceSessionToken } from './http-util.js'
import { resolveSensevoiceProvider, redactTextPaths } from './sensevoice-installer.js'
import { testVoiceMacros } from './macros.js'
import { computeLowConfidenceWords } from './confidence.js'
import { redactText } from './redact.js'
import { normalizeTranslateTo } from './transcribe-core.js'
import { createSyntheticWav } from './wav.js'
import { createProviderHealthService } from './provider-health-routes.js'
import { registerStreamUpgrade } from './stream-routes.js'
import { providerKind, chainKinds, chainHasCloud } from './provider-kinds.js'
import { estimateCostUsd, estimateAttemptCostUsd, estimateAudioMsFromBytes } from './pricing.js'
import { formatSrt, formatMarkdownTranscript, transcriptToPlainText, applySpeakerNames } from './transcript-export.js'
import { appendVoiceNote } from './voice-notes.js'
import { sniffVideoFormat } from './audio-guard.js'
import { transcribeMedia } from './audio-chunker.js'
import { hasLocalDiarizationModels } from './local-diarization.js'
import { dedupeBoundaryOverlap, sanitizeActiveFilePath, sanitizeVoiceSelection, cleanFillerWordsWithStats } from './normalize.js'
import { applySpokenFormatting } from './spoken-formatting.js'
import { registerModelAssetRoutes } from './model-asset-routes.js'
import { resolveNoiseSuppressionMode } from './config-compat.js'
import { selectRefineChain } from './stream-policy.js'
function chainModel(chain, provider) {
  const entry = Array.isArray(chain) ? chain.find((e) => e && e.provider === provider) : null
  return entry && entry.model ? String(entry.model) : ''
}

export function registerHostRoutes(ctx, deps) {
  let packageVersion = '0.9.59'
  try {
    const manifestPath = deps.manifestUrl || new URL('../package.json', import.meta.url)
    const pkg = JSON.parse(readFileSync(manifestPath, 'utf8'))
    if (pkg.version) packageVersion = pkg.version
  } catch { /* fallback */ void 0 }
  const {
    live,
    daemons,
    statsTracker,
    transcribe,
    polishText,
    breaker,
    summarizeMeeting,
    companion,
    sessionCommand,
    extractVoiceActions,
    applyJargonDictionary,
    KNOWN_KEYS,
    resolveKey,
  } = deps

  const {
    whisperAlive,
    sensevoiceAlive,
    getWhisperError,
    getSensevoiceError,
    getWhisperState,
    getSensevoiceState,
    ensureWhisper,
    ensureSensevoice,
    startWhisper,
    startSensevoice,
  } = daemons

  const healthService = createProviderHealthService({ resolveKey, breaker })
  const getProviderHealth = healthService.getProviderHealth

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/dsh-voice/status',
    handler: async (req, res) => {
      if (req.method !== 'GET') { writeMethodNotAllowed(res, 'GET', { ok: false, error: { code: 'method', message: 'GET only' } }); return }
      if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
      const cfg = live()
      const customKeys = (Array.isArray(cfg.customProviders) ? cfg.customProviders : [])
        .map((c) => String((c && c.key) || '').trim()).filter(Boolean)
      const providerKinds = Object.fromEntries(
        KNOWN_KEYS.concat(customKeys).map((key) => [key, providerKind(key, customKeys)]),
      )
      const whisperOk = await whisperAlive()
      const sensevoiceOk = await sensevoiceAlive()
      const whisperError = whisperOk ? null : redactTextPaths(getWhisperError())
      const sensevoiceError = sensevoiceOk ? null : redactTextPaths(getSensevoiceError())
      const whisperState = typeof getWhisperState === 'function' ? getWhisperState() : (whisperOk ? 'RUNNING' : 'STOPPED')
      const sensevoiceState = typeof getSensevoiceState === 'function' ? getSensevoiceState() : (sensevoiceOk ? 'RUNNING' : 'STOPPED')
      const providerHealth = await getProviderHealth(cfg)
      writeJson(res, 200, {
        ok: true,
        version: packageVersion,
        sessionToken: isLoopback(req.socket?.remoteAddress || req.connection?.remoteAddress || '') ? getVoiceSessionToken() : null,
        whisperRunning: whisperOk,
        whisperError: whisperOk ? null : whisperError,
        whisperState,
        sensevoiceRunning: sensevoiceOk,
        sensevoiceError: sensevoiceOk ? null : sensevoiceError,
        sensevoiceState,
        idleTimeoutMin: Number(cfg.daemonIdleTimeoutMin) || 0,
        hotkey: cfg.hotkey,
        providers: KNOWN_KEYS.concat(
          (Array.isArray(cfg.customProviders) ? cfg.customProviders : [])
            .map((c) => String(c && c.key || '').trim()).filter(Boolean),
        ),
        modes: {
          dictation: {
            chain: cfg.dictation.chain, language: cfg.dictation.language,
            vadSilenceMs: cfg.dictation.vadSilenceMs,
            sendDelayMs: cfg.dictation.sendDelayMs, polish: cfg.dictation.polish,
            stream: cfg.dictation.stream, streamChunkMs: cfg.dictation.streamChunkMs,
            vadAdapt: cfg.dictation.vadAdapt,
          },
          message: {
            chain: cfg.message.chain, language: cfg.message.language,
            autoSendMs: cfg.message.autoSendMs, polish: cfg.message.polish,
            sessionCommands: cfg.message.sessionCommands, polishSend: cfg.message.polishSend, editablePreview: cfg.message.editablePreview !== false,
          },
        },
        beep: cfg.beep,
        localOnly: cfg.localOnly,
        sessionCohesion: cfg.sessionCohesion !== false,
        cohesionWindowSec: Number(cfg.cohesionWindowSec) || 30,
        attachActiveFileContext: cfg.attachActiveFileContext === true,
        cloudStreaming: cfg.cloudStreaming === true,
        cloudStreamingProvider: cfg.cloudStreamingProvider || 'auto',
        audioVaultEnabled: cfg.audioVaultEnabled !== false,
        audioVaultLimit: Number(cfg.audioVaultLimit) || 5,
        audioVaultTtlHours: Number(cfg.audioVaultTtlHours) || 24,
        inboxEnabled: cfg.inboxEnabled === true,
        inboxOutputFormat: cfg.inboxOutputFormat || 'markdown',
        inboxDiarize: cfg.inboxDiarize === true,
        inboxPollSec: Number(cfg.inboxPollSec) || 30,
        companionEnabled: cfg.companionEnabled === true,
        localStreaming: cfg.localStreaming === true,
        localStreamIntervalMs: Number(cfg.localStreamIntervalMs) || 700,
        learnFromEdits: cfg.learnFromEdits !== false,
        learningThreshold: Number(cfg.learningThreshold) || 3,
        allowVideoExtraction: cfg.allowVideoExtraction !== false,
        maxAudioDurationSec: Number(cfg.maxAudioDurationSec) || 7200,
        chunkDurationSec: Number(cfg.chunkDurationSec) || 600,
        localDiarizationAvailable: hasLocalDiarizationModels(),
        adaptiveRouting: cfg.adaptiveRouting || 'off',
        twoPassRefine: cfg.twoPassRefine === true,
        refineChain: Array.isArray(cfg.refineChain) ? cfg.refineChain : [],
        openaiKeyEnv: cfg.openaiKeyEnv || 'OPENAI_API_KEY',
        monthlyBudgetUsd: Number(cfg.monthlyBudgetUsd) || 0,
        budgetWarnPercent: Number(cfg.budgetWarnPercent) || 80,
        budgetFallbackMode: cfg.budgetFallbackMode || 'block',
        budgetStatus: typeof statsTracker.getBudgetStatus === 'function' ? statsTracker.getBudgetStatus(cfg) : null,
        circuitBreakers: breaker && typeof breaker.snapshot === 'function' ? breaker.snapshot() : {},
        projectGlossary: cfg.projectGlossary !== false,
        maxProjectTerms: Number(cfg.maxProjectTerms) || 80,
        enableVoiceNotesSearch: cfg.enableVoiceNotesSearch === true,
        hotkeys: Array.isArray(cfg.hotkeys) ? cfg.hotkeys : [],
        translateTo: cfg.translateTo || 'off', externalTriggerEnabled: cfg.externalTriggerEnabled === true,
        confidenceThreshold: Number.isFinite(Number(cfg.confidenceThreshold)) ? Number(cfg.confidenceThreshold) : 0.65, ttsAutoSpeak: cfg.ttsAutoSpeak === true, productivityStatsEnabled: cfg.productivityStatsEnabled !== false, typingWpmBaseline: Number.isFinite(Number(cfg.typingWpmBaseline)) && Number(cfg.typingWpmBaseline) > 0 ? Number(cfg.typingWpmBaseline) : 40,
        micDeviceId: cfg.micDeviceId,
        noiseGateDb: cfg.noiseGateDb !== undefined ? cfg.noiseGateDb : -45,
        lowVolumeThreshold: typeof cfg.lowVolumeThreshold === 'number' ? cfg.lowVolumeThreshold : 0.08,
        historyLimit: cfg.historyLimit,
        voiceCommands: cfg.voiceCommands,
        wakeWord: String(cfg.wakeWord || ''),
        bargeIn: !!cfg.bargeIn,
        polishBaseUrl: String(cfg.polishBaseUrl || ''),
        noiseSuppression: cfg.noiseSuppression !== false,
        noiseSuppressionMode: resolveNoiseSuppressionMode(cfg), spokenFormatting: cfg.spokenFormatting === true,
        tabCaptureEnabled: cfg.tabCaptureEnabled === true, tabCaptureMixMic: cfg.tabCaptureMixMic === true,
        contextGlossary: cfg.contextGlossary !== false,
        sensevoiceUrl: cfg.sensevoiceUrl,
        sensevoiceAutostart: !!cfg.sensevoiceAutostart,
        sensevoiceProvider: cfg.sensevoiceProvider || 'cpu',
        effectiveSensevoiceProvider: resolveSensevoiceProvider(cfg),
        sensevoiceThreads: cfg.sensevoiceThreads || 4,
        webgpuModel: cfg.webgpuModel || 'onnx-community/whisper-tiny',
        deepgramBaseUrl: cfg.deepgramBaseUrl || 'https://api.deepgram.com',
        visualizerStyle: cfg.visualizerStyle || 'liquid-wave',
        gatedTurnTaking: cfg.gatedTurnTaking !== false,
        autoSendVisualRing: cfg.autoSendVisualRing !== false,
        voiceActions: cfg.voiceActions !== false,
        techJargonCorrection: cfg.techJargonCorrection !== false,
        jargonDictionary: Array.isArray(cfg.jargonDictionary) ? cfg.jargonDictionary : [],
        liveInterimPreview: cfg.liveInterimPreview !== false,
        audioFeedback: cfg.audioFeedback !== false,
        structuredPromptVoice: cfg.structuredPromptVoice !== false,
        showDictationModeButton: cfg.showDictationModeButton !== false,
        showDictationButton: cfg.showDictationButton !== false,
        showMessageButton: cfg.showMessageButton !== false,
        dictationMode: cfg.dictationMode || 'clean',
        dictationPrompts: cfg.dictationPrompts || {},
        vadEngine: cfg.vadEngine || 'silero',
        streamingWs: cfg.streamingWs !== false,
        voiceMacros: Array.isArray(cfg.voiceMacros) ? cfg.voiceMacros : [],
        providerHealth,
        providerKinds,
        privacy: {
          dictation: chainKinds(cfg.dictation.chain, customKeys),
          message: chainKinds(cfg.message.chain, customKeys),
          dictationHasCloud: chainHasCloud(cfg.dictation.chain, customKeys),
          messageHasCloud: chainHasCloud(cfg.message.chain, customKeys),
        },
        costSummary: typeof statsTracker.getCostSummary === 'function' ? statsTracker.getCostSummary() : null,
        failoverTimeline: typeof statsTracker.getFailoverTimeline === 'function' ? statsTracker.getFailoverTimeline(10) : [],
        redactionStats: typeof statsTracker.getRedactionStats === 'function' ? statsTracker.getRedactionStats() : null,
        recentRedactions: typeof statsTracker.getRedactions === 'function' ? statsTracker.getRedactions(5) : [],
        providerStats: statsTracker.get(), productivity: typeof statsTracker.getProductivity === 'function' ? statsTracker.getProductivity(cfg) : null,
        recentDiagnostics: typeof statsTracker.getDiagnostics === 'function' ? statsTracker.getDiagnostics() : [],
      })
    },
  }), 'dsh-voice: /status route')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/dsh-voice/polish',
    handler: async (req, res) => {
      if (req.method !== 'POST') { writeMethodNotAllowed(res, 'POST', { ok: false, error: { code: 'method', message: 'POST only' } }); return }
      if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
      const cfg = live()
      const parsed = await readJsonObject(req, res, 1024 * 1024)
      if (!parsed.ok) return
      const payload = parsed.payload
      const text = typeof payload.text === 'string' ? payload.text.trim() : ''
      if (!text) { writeJson(res, 400, { ok: false, error: { code: 'empty', message: 'text required' } }); return }
      const subMode = payload.subMode || payload.dictationMode || cfg.dictationMode || 'clean'
      const prompt = typeof payload.prompt === 'string' ? payload.prompt : null
      const activeFile = cfg.attachActiveFileContext === true ? sanitizeActiveFilePath(payload.activeFile) : ''
      const selection = cfg.attachActiveFileContext === true ? sanitizeVoiceSelection(payload.selection, 500) : ''
      const previousTail = cfg.sessionCohesion !== false && typeof payload.previousTail === 'string' ? payload.previousTail.slice(0, 400) : ''
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), cfg.timeoutMs)
      try {
        const out = await polishText(text, { polish: true, subMode, prompt, activeFile, selection, previousTail }, controller.signal)
        writeJson(res, 200, { ok: true, text: out, subMode })
      } catch (e) {
        writeJson(res, 502, { ok: false, error: { code: 'polish', message: String(e && e.message || e) } })
      } finally { clearTimeout(timer) }
    },
  }), 'dsh-voice: /polish route')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/dsh-voice/diagnostics/export',
    handler: async (req, res) => {
      if (req.method !== 'GET') { writeMethodNotAllowed(res, 'GET', { ok: false, error: { code: 'method', message: 'GET only' } }); return }
      if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
      const report = typeof statsTracker.exportAnonymizedReport === 'function'
        ? statsTracker.exportAnonymizedReport({ version: packageVersion, environment: 'production', cfg: live() })
        : { summary: statsTracker.get(), recentDiagnostics: [] }
      writeJson(res, 200, { ok: true, report })
    },
  }), 'dsh-voice: /diagnostics/export route')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/dsh-voice/benchmark',
    handler: async (req, res) => {
      if (req.method !== 'POST') { writeMethodNotAllowed(res, 'POST', { ok: false, error: { code: 'method', message: 'POST only' } }); return }
      if (!isTrustedCaller(req, { loopbackOnly: true })) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }

      const cfg = live()
      const effectiveProvider = resolveSensevoiceProvider(cfg)
      const cpus = os.cpus() || []
      const numCores = cpus.length || 1
      const cpuModel = (cpus[0] && cpus[0].model) || 'unknown'
      const platformInfo = `${process.platform}-${process.arch}`
      const isAlive = await sensevoiceAlive()

      if (!isAlive) {
        writeJson(res, 200, {
          ok: true,
          running: false,
          provider: effectiveProvider,
          cpuCores: numCores,
          cpuModel,
          platform: platformInfo,
          message: 'Local ASR server is not running. Hardware detected.',
        })
        return
      }

      const sampleSec = 1.0
      const wavBuf = createSyntheticWav(sampleSec, 16000)
      const tStart = Date.now()
      let latencyMs = 0
      let recognizedText = ''

      try {
        const url = String(cfg.sensevoiceUrl || 'http://127.0.0.1:6006/api/v1/asr').trim()
        const form = new FormData()
        form.append('file', new Blob([wavBuf], { type: 'audio/wav' }), 'benchmark.wav')
        const r = await fetch(url, { method: 'POST', body: form, signal: AbortSignal.timeout(10000) })
        latencyMs = Date.now() - tStart
        if (r.ok) {
          try {
            const data = await r.json()
            recognizedText = String(data?.text || data?.transcript || '').trim()
          } catch { /* json parse error */ void 0 }
        }
      } catch {
        // Network error during benchmark: report the elapsed time without a transcript.
        latencyMs = Date.now() - tStart
      }

      const rtf = Math.round((latencyMs / (sampleSec * 1000)) * 1000) / 1000
      let rating = 'Fast'
      if (rtf < 0.15) rating = 'Ultra-fast'
      else if (rtf < 0.45) rating = 'Fast'
      else if (rtf <= 1.0) rating = 'Real-time'
      else rating = 'Slow'

      writeJson(res, 200, {
        ok: true,
        running: true,
        provider: effectiveProvider,
        latencyMs,
        rtf,
        sampleSec,
        rating,
        cpuCores: numCores,
        cpuModel,
        platform: platformInfo,
      })
    },
  }), 'dsh-voice: /benchmark route')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/dsh-voice/transcribe',
    handler: async (req, res) => {
      if (req.method !== 'POST') { writeMethodNotAllowed(res, 'POST', { ok: false, error: { code: 'method', message: 'POST only' } }); return }
      if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
      const cfg = live()
      const maxBodyBytes = Math.ceil((cfg.maxFileBytes * 4) / 3) + 64 * 1024
      const parsed = await readJsonObject(req, res, maxBodyBytes)
      if (!parsed.ok) return
      const payload = parsed.payload

      const dataBase64 = typeof payload.dataBase64 === 'string' ? payload.dataBase64 : ''
      if (!dataBase64) { writeJson(res, 400, { ok: false, error: { code: 'no-audio', message: 'no audio data' } }); return }
      const claimedMime = typeof payload.mimeType === 'string' && payload.mimeType ? payload.mimeType.slice(0, 100) : 'audio/webm'
      const baseModeCfg = payload.mode === 'message' ? cfg.message : cfg.dictation
      const previousTail = cfg.sessionCohesion !== false && typeof payload.previousTail === 'string' ? payload.previousTail.slice(0, 400) : ''
      const activeFile = cfg.attachActiveFileContext === true ? sanitizeActiveFilePath(payload.activeFile) : ''
      const selection = cfg.attachActiveFileContext === true ? sanitizeVoiceSelection(payload.selection, 500) : ''
      const clientChain = Array.isArray(payload.chain)
        ? payload.chain
          .filter((e) => e && typeof e === 'object' && typeof e.provider === 'string')
          .slice(0, 16)
        : null
      let modeCfg = clientChain ? { ...baseModeCfg, chain: clientChain } : baseModeCfg
      if (cfg.twoPassRefine === true && payload.refine === true) {
        const refineCustomKeys = (Array.isArray(cfg.customProviders) ? cfg.customProviders : [])
          .map((c) => String((c && c.key) || '').trim()).filter(Boolean)
        const refineChain = Array.isArray(cfg.refineChain) ? cfg.refineChain : []
        const selected = selectRefineChain({
          modeChain: modeCfg.chain, refineChain, refine: true,
          localOnly: cfg.localOnly === true, customKeys: refineCustomKeys,
        })
        if (selected.length) modeCfg = { ...modeCfg, chain: selected }
      }
      const subMode = payload.subMode || payload.dictationMode || cfg.dictationMode || 'clean'
      const translateTo = subMode === 'verbatim' ? 'off' : normalizeTranslateTo(payload.translateTo, cfg.translateTo)
      modeCfg = { ...modeCfg, translateTo, subMode }

      let bytes
      try { bytes = Buffer.from(dataBase64, 'base64') } catch { /* invalid base64 is handled by the decode check below */ bytes = null }
      if (!bytes || bytes.length === 0) {
        writeJson(res, 400, { ok: false, error: { code: 'decode', message: 'failed to decode audio' } }); return
      }
      if (bytes.length > cfg.maxFileBytes) {
        writeJson(res, 413, { ok: false, error: { code: 'too-large', message: `audio is ${bytes.length} bytes, max ${cfg.maxFileBytes}` } }); return
      }
      const detectedVideo = sniffVideoFormat(bytes)
      if (detectedVideo && cfg.allowVideoExtraction === false) {
        writeJson(res, 400, { ok: false, error: { code: 'VIDEO_EXTRACTION_DISABLED', message: 'video extraction is disabled' } }); return
      }
      const mime = detectedVideo || claimedMime

      if ((modeCfg.chain || []).some((e) => e.provider === 'local-whisper') && !(await whisperAlive())) {
        await startWhisper()
      }
      if ((modeCfg.chain || []).some((e) => e.provider === 'sensevoice') && !(await sensevoiceAlive())) {
        await startSensevoice()
      }

      const reqStart = Date.now()
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), cfg.timeoutMs)
      let out = null
      let polishTookMs = 0
      try {
        out = await transcribeMedia({
          transcribe, modeCfg, bytes, mime, cfg: { ...cfg, ffmpegBin: cfg.ffmpegBin },
          signal: controller.signal, contextWords: payload.contextWords,
          options: { diarize: payload.diarize === true, previousTail },
        })
        if (payload.mode === 'message' && modeCfg.sessionCommands === true) {
          const cmd = sessionCommand(out.text)
          if (cmd) {
            if (typeof statsTracker.recordDiagnostic === 'function') {
              statsTracker.recordDiagnostic({
                mode: payload.mode || 'dictation',
                subMode: 'command',
                mimeType: mime,
                audioBytes: bytes.length,
                provider: out.provider,
                success: true,
                totalTookMs: Date.now() - reqStart,
                sttMs: out.tookMs || 0,
                vadMs: Number(payload.vadMs) || 0,
              })
            }
            writeJson(res, 200, { ok: true, command: cmd, provider: out.provider, tookMs: out.tookMs }); return
          }
        }
        const deduped = previousTail ? dedupeBoundaryOverlap(previousTail, out.text) : ''
        const rawText = previousTail ? deduped : out.text
        let text = rawText; let fillersRemoved = 0; if (subMode !== 'verbatim') { const cf = cleanFillerWordsWithStats(text); text = cf.text; fillersRemoved = cf.removed }
        if (cfg.spokenFormatting === true && subMode !== 'verbatim') {
          text = applySpokenFormatting(text)
        }

        // Dictation modes & polish (#264): verbatim skips LLM entirely (0 LLM calls); Live Translate uses native STT or LLM post-translate (#487)
        const wantsTranslation = translateTo !== 'off' && subMode !== 'verbatim'
        if (subMode !== 'verbatim' && (modeCfg.polish === true || payload.polish === true || wantsTranslation)) {
          const polishStart = Date.now()
          text = await polishText(text, {
            ...modeCfg, subMode, translateTo, translationDone: out.translated === true,
            provider: out.provider, prompt: payload.prompt, activeFile, selection, previousTail,
          }, controller.signal)
          polishTookMs = Date.now() - polishStart
        }
        // Voice action macros (#167, #491)
        let macroTrigger = '', macroAutoSend = false, macroAutoSendConfirm = false
        if (Array.isArray(cfg.voiceMacros) && cfg.voiceMacros.length > 0) {
          const macroDiag = testVoiceMacros(text, cfg.voiceMacros, { mode: subMode })
          if (macroDiag.matched) {
            text = macroDiag.output; macroTrigger = macroDiag.trigger
            macroAutoSend = macroDiag.autoSend === true; macroAutoSendConfirm = macroDiag.needsConfirm === true
          }
        }

        if (cfg.techJargonCorrection !== false) {
          text = applyJargonDictionary(text, cfg.jargonDictionary)
        }
        let action = null
        if (cfg.voiceActions !== false) {
          const actionRes = extractVoiceActions(text)
          if (actionRes.action) {
            text = actionRes.text
            action = actionRes.action
          }
        }
        if (cfg.enableVoiceNotesSearch === true && text && !action) {
          appendVoiceNote({ text, mode: subMode, at: new Date().toISOString() })
        }
        const totalTookMs = Date.now() - reqStart
        // Server-side duration is authoritative; a larger client value is ignored (#411).
        const serverAudioMs = estimateAudioMsFromBytes(bytes.length, mime)
        const clientAudioMs = Number(payload.audioMs)
        const audioMs = Number.isFinite(clientAudioMs) && clientAudioMs > 0 ? Math.min(clientAudioMs, serverAudioMs) : serverAudioMs
        const customKeys = (Array.isArray(cfg.customProviders) ? cfg.customProviders : [])
          .map((c) => String((c && c.key) || '').trim()).filter(Boolean)
        const usedKind = providerKind(out.provider, customKeys)
        const usedModel = chainModel(modeCfg.chain, out.provider)
        const cost = cfg.costTracking === false
          ? { usd: 0, priced: false }
          : estimateCostUsd({ provider: out.provider, model: usedModel, kind: usedKind, audioMs })
        if (typeof statsTracker.recordDiagnostic === 'function') {
          statsTracker.recordDiagnostic({
            mode: payload.mode || 'dictation',
            subMode,
            mimeType: mime,
            audioBytes: bytes.length,
            audioMs,
            provider: out.provider,
            providerKind: usedKind,
            model: usedModel,
            costUsd: cost.usd,
            costPriced: cost.priced,
            success: true,
            totalTookMs,
            sttMs: out.tookMs || 0,
            polishMs: polishTookMs,
            vadMs: Number(payload.vadMs) || 0,
            chainAttempts: Array.isArray(out && out.chainAttempts) ? out.chainAttempts : [],
            redaction: out && out.redaction ? out.redaction : undefined,
            chunksCount: Number(out && out.chunksCount) || 1,
            wordCount: text ? text.split(/\s+/).filter(Boolean).length : 0, fillersRemoved, productivityEnabled: cfg.productivityStatsEnabled !== false,
            clipping: Boolean(payload.clipping),
            lowVolume: Boolean(payload.lowVolume),
          })
        }
        // Normalize diarized segments through the same jargon pass as `text` (#471)
        // and build SRT/Markdown exports server-side so the client has no duplicate
        // formatters and every transcript-export helper has a production caller (#470).
        let segments = Array.isArray(out.segments) && out.segments.length > 0
          ? out.segments.map((segment) => {
              if (!segment || typeof segment !== 'object') return segment
              const segText = typeof segment.text === 'string' ? segment.text : ''
              return cfg.techJargonCorrection !== false
                ? { ...segment, text: applyJargonDictionary(segText, cfg.jargonDictionary) }
                : { ...segment }
            })
          : null
        const speakerNames = payload.speakerNames && typeof payload.speakerNames === 'object' && !Array.isArray(payload.speakerNames) ? payload.speakerNames : null
        const baseSegments = segments || (payload.diarize === true
          ? [{ speaker: '', startMs: 0, endMs: 0, text: String(text || '') }]
          : null)
        const exportSegments = baseSegments ? applySpeakerNames(baseSegments, speakerNames) : null
        const exports = exportSegments
          ? {
              segments: exportSegments,
              diarized: segments ? (out.diarized === true || out.provider === 'deepgram') : false,
              ...(out.diarizationHint ? { diarizationHint: String(out.diarizationHint) } : {}),
              ...(Number(out.chunksCount) > 1 ? { chunksCount: Number(out.chunksCount) } : {}),
              srt: formatSrt(exportSegments, speakerNames),
              markdown: formatMarkdownTranscript(exportSegments, speakerNames),
              plain: transcriptToPlainText(exportSegments, speakerNames),
            }
          : {}
        const summarizeMode = payload.summarize === 'meeting' || payload.summarize === 'brief' ? payload.summarize : 'off'
        let meetingNotes = ''
        let meetingNotesError = ''
        if (summarizeMode !== 'off') {
          if (typeof summarizeMeeting !== 'function') meetingNotesError = 'meeting notes are unavailable'
          else {
            const mm = await summarizeMeeting({ text, segments: exportSegments || [], mode: summarizeMode, signal: controller.signal })
            meetingNotes = mm && mm.notes ? String(mm.notes) : ''
            meetingNotesError = mm && mm.error ? String(mm.error) : ''
          }
        }
        const lowConfidenceWords = computeLowConfidenceWords(Array.isArray(out.words) ? out.words : [], cfg, redactText)
        writeJson(res, 200, {
          ok: true, text, rawText, subMode, action, provider: out.provider, tookMs: out.tookMs, polishTookMs, totalTookMs,
          lowConfidenceWords,
          ...(translateTo !== 'off' ? { translateTo, translated: out.translated === true || (subMode !== 'verbatim' && text !== rawText) } : {}),
          ...(macroTrigger ? { macroTrigger, macroAutoSend, macroAutoSendConfirm } : {}),
          ...(Number(out.chunksCount) > 1 ? { chunksCount: Number(out.chunksCount) } : {}),
          ...(out.diarizationHint ? { diarizationHint: String(out.diarizationHint) } : {}),
          ...exports,
          ...(summarizeMode !== 'off' ? { summarize: summarizeMode } : {}),
          ...(meetingNotes ? { meetingNotes } : {}),
          ...(meetingNotesError ? { meetingNotesError } : {}),
        })
      } catch (e) {
        if (e && (e.code === 'NO_AUDIO_STREAM' || e.code === 'VIDEO_EXTRACTION_DISABLED')) {
          writeJson(res, 400, { ok: false, error: { code: e.code, message: String(e.message || e) } })
          return
        }
        const failedAttempts = Array.isArray(e && e.attempts) ? e.attempts : []
        const serverAudioMs = estimateAudioMsFromBytes(bytes.length, mime)
        let attemptsCostUsd = 0
        let attemptsCostPriced = false
        for (const attempt of failedAttempts.slice(0, 16)) {
          if (!attempt || typeof attempt !== 'object') continue
          const one = estimateAttemptCostUsd(attempt.provider, chainModel(modeCfg.chain, attempt.provider), serverAudioMs)
          if (one.priced) attemptsCostPriced = true
          attemptsCostUsd += one.usd || 0
        }
        if (typeof statsTracker.recordDiagnostic === 'function') {
          statsTracker.recordDiagnostic({
            mode: payload.mode || 'dictation',
            subMode: payload.subMode || 'clean',
            mimeType: mime,
            audioBytes: bytes.length,
            audioMs: serverAudioMs,
            provider: (out && out.provider) || 'unknown',
            costUsd: attemptsCostUsd,
            costPriced: attemptsCostPriced,
            success: false,
            totalTookMs: Date.now() - reqStart,
            vadMs: Number(payload.vadMs) || 0,
            chainAttempts: failedAttempts,
            error: String(e && e.message || e),
            clipping: Boolean(payload.clipping),
            lowVolume: Boolean(payload.lowVolume),
          })
        }
        writeJson(res, 502, {
          ok: false,
          error: {
            code: 'chain',
            domainCode: (e && e.code) || 'CHAIN_EXHAUSTED',
            isRetryable: Boolean(e && e.isRetryable),
            ...(Array.isArray(e && e.attempts) ? { attempts: e.attempts } : {}),
            message: String(e && e.message || e),
          },
        })
      } finally {
        clearTimeout(timer)
      }
    },
  }), 'dsh-voice: /transcribe route')

  healthService.registerRoutes(ctx, live)

  registerModelAssetRoutes(ctx, { live })

  registerStreamUpgrade(ctx, { live, transcribe, extractVoiceActions, whisperAlive, sensevoiceAlive, ensureWhisper, ensureSensevoice, resolveKey, statsTracker, WebSocketImpl: deps.WebSocketImpl, companion })
}
