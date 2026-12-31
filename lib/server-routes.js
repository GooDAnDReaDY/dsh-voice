// HTTP and WebSocket route registration with explicit RouteDeps contract (#304)
import { registerHostRoutes } from './host-routes.js'
import { registerPluginUpdater } from './updater.js'
import { registerSensevoiceInstaller } from './sensevoice-installer.js'
import { registerConfigRoutes } from './config-routes.js'
import { sessionCommand } from './transcribe-core.js'
import { applyJargonDictionary, extractVoiceActions } from './normalize.js'
import { KNOWN_KEYS } from './providers.js'
import { BaseConfig } from './schema.js'
import { createGlossaryStore } from './glossary-store.js'
import { registerGlossaryRoutes } from './glossary-routes.js'
import { registerDraftRoutes } from './draft-routes.js'
import { createLearningStore } from './correction-learner.js'
import { registerLearningRoutes } from './learning-routes.js'
import { registerTranscriptExportRoutes } from './transcript-export-routes.js'
import { registerInboxRoutes } from './inbox-routes.js'
import { registerMeetingRoutes } from './meeting-routes.js'
import { createCompanionService, registerCompanionRoutes } from './companion-routes.js'
import { registerDaemonRoutes } from './daemon-routes.js'
import { registerModelAdvisorRoutes } from './model-advisor-routes.js'
import { registerSelfCheckRoutes } from './self-check-routes.js'
import { registerBenchmarkAccuracyRoutes } from './benchmark-accuracy-routes.js'
import { registerMacroRoutes } from './macros-routes.js'
import { registerTtsRoutes } from './tts-routes.js'
import { registerTriggerRoutes } from './trigger-routes.js'
import { registerProductivityRoutes } from './productivity-routes.js'

export function registerServerRoutes(ctx, deps) {
  const {
    NS = 'dsh-voice',
    live,
    daemons,
    statsTracker,
    resolveKey,
    transcribe,
    polishText,
    breaker,
    summarizeMeeting,
    getSettingsService,
    getScope,
    updateConfig,
    triggerAutostart,
    manifestUrl = new URL('../package.json', import.meta.url),
  } = deps

  const companion = createCompanionService()

  registerHostRoutes(ctx, {
    live,
    daemons,
    statsTracker,
    resolveKey,
    transcribe,
    polishText,
    breaker,
    summarizeMeeting,
    companion,
    sessionCommand,
    extractVoiceActions,
    applyJargonDictionary,
    KNOWN_KEYS,
    manifestUrl,
  })

  ctx.effect(() => registerPluginUpdater(ctx, {
    endpoint: '/api/dsh-voice/update',
    packageName: '@goodandready/dsh-voice',
    manifestUrl,
  }), 'dsh-voice: updater route')

  ctx.effect(() => registerSensevoiceInstaller(ctx, {
    liveConfig: live,
    isAlive: daemons.sensevoiceAlive,
    updateConfig,
    startSensevoice: daemons.startSensevoice,
    startWhisper: daemons.startWhisper,
  }), 'dsh-voice: sensevoice installer route')

  ctx.effect(() => registerConfigRoutes(ctx, {
    NS,
    live,
    getSettingsService,
    getScope,
    validateConfig: (val) => BaseConfig(structuredClone(val)),
    triggerAutostart,
  }), 'dsh-voice: config route')

  registerGlossaryRoutes(ctx, { store: createGlossaryStore(), live })
  registerDraftRoutes(ctx, { live, polishText })
  const getRevision = () => {
    try {
      const rows = getSettingsService?.()?.describe?.()
      const row = Array.isArray(rows) ? rows.find((r) => r && r.ns === NS) : null
      return typeof row?.revision === 'number' ? row.revision : undefined
    } catch (err) {
      ctx.logger?.debug?.('[dsh-voice] settings revision read failed: %s', err?.message || err)
      return undefined
    }
  }
  registerLearningRoutes(ctx, {
    store: createLearningStore({ getThreshold: () => (live() || {}).learningThreshold }),
    live,
    updateConfig,
    getRevision,
  })
  registerTranscriptExportRoutes(ctx)
  registerMeetingRoutes(ctx, { live, summarizeMeeting })
  registerInboxRoutes(ctx, { live, transcribe })
  registerCompanionRoutes(ctx, { live, companion })
  registerDaemonRoutes(ctx, { live, daemons })
  registerModelAdvisorRoutes(ctx, { live })
  registerSelfCheckRoutes(ctx, { live, daemons, statsTracker, resolveKey })
  registerBenchmarkAccuracyRoutes(ctx, { live, transcribe, statsTracker })
  registerMacroRoutes(ctx, { live })
  registerTtsRoutes(ctx, { live, resolveKey, statsTracker })
  registerTriggerRoutes(ctx, { live })
  registerProductivityRoutes(ctx, { live, statsTracker })
}
