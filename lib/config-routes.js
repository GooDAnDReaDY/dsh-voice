// lib/config-routes.js — Host route for plugin configuration persistence over network.
// Solves DSH network limitation where client-side persistence is blocked in non-loopback environments (Gitea #149).

import { writeJson, readBody, writeMethodNotAllowed, isLoopback, isTrustedCaller, rotateVoiceSessionToken, getVoiceSessionToken } from './http-util.js'
import { bestEffort } from './best-effort.js'
import { readFileSync } from 'node:fs'
import {
  createExportProfile, hasPrototypePollution, mergeConfigSettings, diffConfigSettings, CONFIG_PRESETS,
} from './config-compat.js'

// Settings that redirect secrets, binaries or safety switches (#406).
// They may only be changed by a loopback caller (the local UI or the LAN bridge).
export const SENSITIVE_CONFIG_KEYS = [
  'customProviders', 'deepgramBaseUrl', 'whisperUrl', 'sensevoiceUrl', 'polishBaseUrl',
  'localOnly', 'dailyBudgetUsd', 'monthlyBudgetUsd', 'budgetWarnPercent', 'budgetFallbackMode',
  'inboxDir', 'inboxEnabled', 'companionEnabled',
  'redactPII', 'whisperBin', 'sensevoiceBin', 'ffmpegBin',
  'ttsBaseUrl', 'ttsProviders', 'ttsKeyEnv', 'externalTriggerEnabled',
]

function pluginVersion() {
  try {
    return String(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version || '')
  } catch { /* ignore */ return '' }
}

function queryParam(req, name) {
  try { return new URL(String(req.url || '/'), 'http://127.0.0.1').searchParams.get(name) } catch { /* ignore */ return null }
}

export function registerConfigRoutes(ctx, {
  NS,
  live,
  getSettingsService,
  getScope,
  validateConfig,
  triggerAutostart,
}) {
  const extraUnregs = []
  const regExtra = (options) => {
    const unreg = ctx.webServer.register(options)
    if (typeof unreg === 'function') extraUnregs.push(unreg)
  }

  regExtra({
    kind: 'exact', path: '/dsh-voice/config/presets',
    handler: async (req, res) => {
      if (req.method !== 'GET') { writeMethodNotAllowed(res, 'GET', { ok: false, error: { code: 'method', message: 'GET only' } }); return }
      if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
      writeJson(res, 200, { ok: true, presets: CONFIG_PRESETS })
    },
  })

  regExtra({
    kind: 'exact', path: '/dsh-voice/config/export',
    handler: async (req, res) => {
      if (req.method !== 'GET') { writeMethodNotAllowed(res, 'GET', { ok: false, error: { code: 'method', message: 'GET only' } }); return }
      if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
      const includeLocalUrls = ['1', 'true', 'yes'].includes(String(queryParam(req, 'includeLocalUrls') || '').toLowerCase())
      if (includeLocalUrls) {
        const remote = req.socket?.remoteAddress || req.connection?.remoteAddress || ''
        if (!isLoopback(remote)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden-local-urls', message: 'local URLs may only be exported to loopback' } }); return }
      }
      const profile = createExportProfile({
        settings: live() || {},
        pluginVersion: pluginVersion(),
        includeLocalUrls,
      })
      writeJson(res, 200, { ok: true, ...profile })
    },
  })

  regExtra({
    kind: 'exact', path: '/dsh-voice/config/import',
    handler: async (req, res) => {
      if (req.method !== 'POST') { writeMethodNotAllowed(res, 'POST', { ok: false, error: { code: 'method', message: 'POST only' } }); return }
      if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
      let raw
      try {
        raw = await readBody(req, 256 * 1024)
      } catch (e) {
        if (e && (e.statusCode === 413 || e.message === 'body too large')) {
          writeJson(res, 413, { ok: false, error: { code: 'too-large', message: 'profile must be 256 KB or smaller' } })
          return
        }
        writeJson(res, 400, { ok: false, error: { code: 'body', message: String(e?.message || e) } })
        return
      }
      let payload
      try { payload = JSON.parse(raw.toString('utf8') || '{}') } catch {
        writeJson(res, 400, { ok: false, error: { code: 'json', message: 'invalid json' } }); return
      }
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        writeJson(res, 400, { ok: false, error: { code: 'body', message: 'body must be a JSON object' } }); return
      }
      if (hasPrototypePollution(payload)) {
        writeJson(res, 400, { ok: false, error: { code: 'pollution', message: 'prototype pollution keys are not allowed' } }); return
      }
      const rawSettings = payload.settings !== undefined
        ? payload.settings
        : (payload.profile && typeof payload.profile === 'object' ? payload.profile.settings : null)
      if (!rawSettings || typeof rawSettings !== 'object' || Array.isArray(rawSettings)) {
        writeJson(res, 400, { ok: false, error: { code: 'settings', message: 'settings object is required' } }); return
      }
      if (hasPrototypePollution(rawSettings)) {
        writeJson(res, 400, { ok: false, error: { code: 'pollution', message: 'prototype pollution keys are not allowed' } }); return
      }
      const declaredVersion = payload.schemaVersion !== undefined
        ? payload.schemaVersion
        : (payload.profile && typeof payload.profile === 'object' ? payload.profile.schemaVersion : undefined)
      if (declaredVersion !== undefined && Number(declaredVersion) !== 1) {
        writeJson(res, 400, { ok: false, error: { code: 'schema-version', message: 'unsupported profile schemaVersion' } }); return
      }
      const mode = payload.mode === 'replace' ? 'replace' : (payload.mode === 'merge' || payload.mode === undefined ? 'merge' : null)
      if (!mode) { writeJson(res, 400, { ok: false, error: { code: 'mode', message: 'mode must be merge or replace' } }); return }
      const dryRun = payload.dryRun === true
      const current = live() || {}
      let validated
      try {
        const merged = mergeConfigSettings(current, rawSettings, mode)
        validated = validateConfig ? validateConfig(structuredClone(merged)) : merged
      } catch (err) {
        writeJson(res, 400, { ok: false, error: { code: 'validation', message: String(err?.message || err) } }); return
      }
      const diff = diffConfigSettings(current, validated)
      const changed = Object.keys(diff)
      const changedTop = new Set(changed.map((p) => String(p).split('.')[0]))
      const sensitive = SENSITIVE_CONFIG_KEYS.filter((key) => changedTop.has(key) || Object.prototype.hasOwnProperty.call(rawSettings, key))
      if (sensitive.length > 0) {
        const remote = req.socket?.remoteAddress || req.connection?.remoteAddress || ''
        if (!isLoopback(remote)) {
          writeJson(res, 403, { ok: false, error: { code: 'forbidden-sensitive', message: 'sensitive settings require a loopback caller' } }); return
        }
      }
      if (dryRun) {
        writeJson(res, 200, { ok: true, dryRun: true, mode, changed, diff })
        return
      }
      const settingsService = getSettingsService?.()
      const scope = getScope?.()
      if (!settingsService && !scope) {
        writeJson(res, 503, { ok: false, error: { code: 'unavailable', message: 'settings service not ready' } }); return
      }
      try {
        let saved = false
        if (settingsService) {
          let currentRev
          try { currentRev = settingsService.describe?.()?.find?.((r) => r.ns === NS)?.revision } catch { /* ignore */ void 0 }
          const expectedRevision = typeof payload.expectedRevision === 'number' ? payload.expectedRevision : currentRev
          if (typeof expectedRevision === 'number' && typeof currentRev === 'number' && expectedRevision !== currentRev) {
            writeJson(res, 409, { ok: false, error: { code: 'conflict', message: `Settings revision conflict: expected ${expectedRevision}, current is ${currentRev}`, currentRevision: currentRev } })
            return
          }
          if (typeof settingsService.replace === 'function') { await settingsService.replace(NS, validated, expectedRevision); saved = true }
          else if (typeof settingsService.update === 'function') { await settingsService.update(NS, validated, expectedRevision); saved = true }
        }
        if (!saved && scope) {
          if (typeof scope.replace === 'function') { await scope.replace(validated); saved = true }
          else if (typeof scope.patch === 'function') { await scope.patch(validated); saved = true }
          else if (typeof scope.set === 'function') {
            for (const [k, v] of Object.entries(validated)) { await scope.set(k, v); saved = true }
          }
        }
        if (!saved) { writeJson(res, 503, { ok: false, error: { code: 'unavailable', message: 'failed to persist settings' } }); return }
        if (typeof triggerAutostart === 'function') triggerAutostart()
        rotateVoiceSessionToken()
        let newRev
        try { newRev = settingsService?.describe?.()?.find?.((r) => r.ns === NS)?.revision } catch { /* ignore */ void 0 }
        writeJson(res, 200, { ok: true, dryRun: false, mode, changed, diff, config: live(), revision: newRev, sessionToken: getVoiceSessionToken() })
      } catch (err) {
        writeJson(res, 500, { ok: false, error: { code: 'save', message: String(err?.message || err) } })
      }
    },
  })


  const mainReg = ctx.webServer.register({
    kind: 'exact',
    path: '/dsh-voice/config',
    handler: async (req, res) => {
      // 1. Method check: only GET, PUT, POST allowed
      if (req.method !== 'GET' && req.method !== 'PUT' && req.method !== 'POST') {
        writeMethodNotAllowed(res, 'GET, PUT, POST', { ok: false, error: { code: 'method', message: 'GET, PUT, or POST only' } })
        return
      }

      // 2. Security check: loopback or same-origin
      if (!isTrustedCaller(req)) {
        writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } })
        return
      }

      // 3. GET: return live configuration snapshot with revision
      if (req.method === 'GET') {
        let rev
        try {
          const settingsService = getSettingsService?.()
          rev = settingsService?.describe?.()?.find?.((r) => r.ns === NS)?.revision
        } catch (revErr) {
          bestEffort('readRevision', () => { throw revErr }, ctx?.logger)
        }
        writeJson(res, 200, { ok: true, config: live(), revision: rev })
        return
      }

      // 4. PUT / POST: check settings service availability
      const settingsService = getSettingsService?.()
      const scope = getScope?.()
      if (!settingsService && !scope) {
        writeJson(res, 503, { ok: false, error: { code: 'unavailable', message: 'settings service not ready' } })
        return
      }

      // 5. Read request body
      let raw
      try {
        raw = await readBody(req, 1024 * 1024)
      } catch (e) {
        if (e && (e.statusCode === 413 || e.message === 'body too large')) {
          writeJson(res, 413, { ok: false, error: { code: 'too-large', message: 'payload too large' } })
          return
        }
        writeJson(res, 400, { ok: false, error: { code: 'body', message: e.message } })
        return
      }

      // 6. Parse JSON payload
      let payload
      try {
        payload = JSON.parse(raw.toString('utf8') || '{}')
      } catch {
        writeJson(res, 400, { ok: false, error: { code: 'json', message: 'invalid json' } })
        return
      }

      const rawConfig = payload && typeof payload.config === 'object' && payload.config !== null
        ? payload.config
        : payload
      const expectedRevision = (typeof payload?.expectedRevision === 'number')
        ? payload.expectedRevision
        : ((typeof payload?.revision === 'number') ? payload.revision : undefined)

      if (!rawConfig || typeof rawConfig !== 'object' || Array.isArray(rawConfig)) {
        writeJson(res, 400, { ok: false, error: { code: 'body', message: 'body must be a JSON object' } })
        return
      }

      // Sensitive fields are loopback-only and their changes are logged (#406).
      const remote = req.socket?.remoteAddress || req.connection?.remoteAddress || ''
      const currentConfig = live() || {}
      const changedSensitive = SENSITIVE_CONFIG_KEYS.filter((key) => (
        Object.prototype.hasOwnProperty.call(rawConfig, key) &&
        JSON.stringify(rawConfig[key]) !== JSON.stringify(currentConfig[key])
      ))
      if (changedSensitive.length > 0) {
        if (!isLoopback(remote)) {
          writeJson(res, 403, { ok: false, error: { code: 'forbidden-sensitive', message: 'sensitive settings require a loopback caller' } })
          return
        }
        ctx.logger?.info?.(`[dsh-voice:config] sensitive settings changed: ${changedSensitive.join(', ')} (remote=${remote})`)
      }

      // 7. Validate and merge configuration
      let merged
      try {
        const current = live() || {}
        const candidate = {
          ...current,
          ...rawConfig,
          dictation: { ...(current.dictation || {}), ...(rawConfig.dictation || {}) },
          message: { ...(current.message || {}), ...(rawConfig.message || {}) },
        }
        merged = validateConfig ? validateConfig(candidate) : candidate
      } catch (err) {
        writeJson(res, 400, { ok: false, error: { code: 'validation', message: String(err?.message || err) } })
        return
      }

      // 8. Persist to host settings
      try {
        let saved = false
        if (settingsService) {
          let currentRev
          try {
            currentRev = settingsService.describe?.()?.find?.((r) => r.ns === NS)?.revision
          } catch (revErr) {
            bestEffort('readRevision', () => { throw revErr }, ctx?.logger)
          }

          if (typeof expectedRevision === 'number' && typeof currentRev === 'number' && expectedRevision !== currentRev) {
            writeJson(res, 409, {
              ok: false,
              error: {
                code: 'conflict',
                message: `Settings revision conflict: expected ${expectedRevision}, current is ${currentRev}`,
                currentRevision: currentRev,
              },
            })
            return
          }

          const targetRev = (typeof expectedRevision === 'number') ? expectedRevision : currentRev

          if (typeof settingsService.replace === 'function') {
            await settingsService.replace(NS, merged, targetRev)
            saved = true
          } else if (typeof settingsService.update === 'function') {
            await settingsService.update(NS, merged, targetRev)
            saved = true
          }
        }

        if (!saved && scope) {
          if (typeof scope.replace === 'function') {
            await scope.replace(merged)
            saved = true
          } else if (typeof scope.patch === 'function') {
            await scope.patch(merged)
            saved = true
          } else if (typeof scope.set === 'function') {
            const entries = Object.entries(merged)
            for (const [k, v] of entries) {
              await scope.set(k, v)
            }
            if (entries.length > 0) saved = true
          }
        }

        if (!saved) {
          writeJson(res, 503, { ok: false, error: { code: 'unavailable', message: 'failed to persist settings' } })
          return
        }

        if (typeof triggerAutostart === 'function') {
          triggerAutostart()
        }

        rotateVoiceSessionToken()
        let newRev
        try {
          newRev = settingsService?.describe?.()?.find?.((r) => r.ns === NS)?.revision
        } catch (revErr) {
          bestEffort('readRevision', () => { throw revErr }, ctx?.logger)
        }
        writeJson(res, 200, { ok: true, config: live(), revision: newRev, sessionToken: getVoiceSessionToken() })
      } catch (err) {
        writeJson(res, 500, { ok: false, error: { code: 'save', message: String(err?.message || err) } })
      }
    },
  })


  return () => {
    if (typeof mainReg === 'function') mainReg()
    for (const unreg of extraUnregs) unreg()
  }
}