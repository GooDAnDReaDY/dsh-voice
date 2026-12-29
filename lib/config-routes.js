// lib/config-routes.js — Host route for plugin configuration persistence over network.
// Solves DSH network limitation where client-side persistence is blocked in non-loopback environments (Gitea #149).

import { writeJson, readBody, writeMethodNotAllowed, isLoopback, isTrustedCaller, rotateVoiceSessionToken, getVoiceSessionToken } from './http-util.js'
import { bestEffort } from './best-effort.js'

// Settings that redirect secrets, binaries or safety switches (#406).
// They may only be changed by a loopback caller (the local UI or the LAN bridge).
export const SENSITIVE_CONFIG_KEYS = [
  'customProviders', 'deepgramBaseUrl', 'whisperUrl', 'sensevoiceUrl', 'polishBaseUrl',
  'localOnly', 'dailyBudgetUsd', 'monthlyBudgetUsd', 'budgetWarnPercent', 'budgetFallbackMode',
  'inboxDir', 'inboxEnabled', 'companionEnabled',
  'redactPII', 'whisperBin', 'sensevoiceBin', 'ffmpegBin',
]

export function registerConfigRoutes(ctx, {
  NS,
  live,
  getSettingsService,
  getScope,
  validateConfig,
  triggerAutostart,
}) {
  return ctx.webServer.register({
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
}