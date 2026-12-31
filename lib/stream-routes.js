// WebSocket streaming route: RFC 6455 upgrade plus interim/final transcription.
import { isTrustedCaller, isLoopback, getVoiceSessionToken, verifyVoiceSessionToken, hasSameOrigin } from './http-util.js'
import { handleWsUpgrade } from './ws-framer.js'
import { interimPlan } from './stream-policy.js'
import { createLocalStreamTranscriber } from './local-stream.js'
import { createCloudLiveStream, chooseCloudLiveProvider, resolveCloudLiveModel } from './cloud-stream.js'
import { redactText } from './redact.js'
import { toPcm16 } from './wav.js'
import { estimateAudioMsFromBytes } from './pricing.js'
import { cleanFillerWordsWithStats } from './normalize.js'

export function buildStreamFinal(text) {
  return cleanFillerWordsWithStats(String(text || '').trim())
}

export function recordStreamDiagnostic(statsTracker, cfg, info = {}) {
  if (!statsTracker || typeof statsTracker.recordDiagnostic !== 'function') return
  const text = String(info.text || '')
  statsTracker.recordDiagnostic({
    mode: info.mode || 'dictation',
    subMode: 'clean',
    mimeType: info.mimeType || 'audio/webm',
    audioBytes: Math.max(0, Number(info.audioBytes) || 0),
    audioMs: estimateAudioMsFromBytes(info.audioBytes, info.mimeType),
    provider: info.provider || 'unknown',
    success: true,
    totalTookMs: Math.max(0, Number(info.tookMs) || 0),
    sttMs: Math.max(0, Number(info.sttMs) || 0),
    wordCount: text ? text.split(/\s+/).filter(Boolean).length : 0,
    fillersRemoved: Math.max(0, Math.floor(Number(info.fillersRemoved) || 0)),
    productivityEnabled: !cfg || cfg.productivityStatsEnabled !== false,
    stream: true,
  })
}

// Browser WebSocket cannot set custom headers, so the page sends the session token
// in the subprotocol list: "dsh-voice, dsh-voice-token.<token>" (#433).
export function tokenFromSubprotocol(headerValue) {
  const parts = String(headerValue || '').split(',').map((s) => s.trim())
  const entry = parts.find((p) => p.startsWith('dsh-voice-token.'))
  return entry ? entry.slice('dsh-voice-token.'.length) : ''
}

export async function selectLocalStreamEntries(entries, {
  whisperAlive,
  sensevoiceAlive,
  ensureWhisper = null,
  ensureSensevoice = null,
  isClosed = () => false,
} = {}) {
  const alive = []
  for (const entry of Array.isArray(entries) ? entries : []) {
    if (!entry) continue
    if (entry.provider === 'local-whisper') {
      let up = false
      try { up = await whisperAlive() } catch { up = false }
      if (!up && typeof ensureWhisper === 'function') {
        try { up = Boolean(await ensureWhisper()) } catch { up = false }
      }
      if (up) alive.push(entry)
    } else if (entry.provider === 'sensevoice') {
      let up = false
      try { up = await sensevoiceAlive() } catch { up = false }
      if (!up && typeof ensureSensevoice === 'function') {
        try { up = Boolean(await ensureSensevoice()) } catch { up = false }
      }
      if (up) alive.push(entry)
    }
    if (isClosed()) return []
  }
  return alive
}

export function registerStreamUpgrade(ctx, { live, transcribe, extractVoiceActions, whisperAlive, sensevoiceAlive, ensureWhisper = null, ensureSensevoice = null, resolveKey, statsTracker, WebSocketImpl, companion = null }) {
  if (typeof ctx.webServer.registerUpgrade !== 'function') return

  ctx.effect(() => {
    const unreg = ctx.webServer.registerUpgrade({
      path: '/dsh-voice/ws/stream',
      handler: (req, socket, head) => {
        const companionCfg = (typeof live === 'function' ? live() : null) || {}
        const earlyToken = req.headers['x-dsh-voice-token'] || tokenFromSubprotocol(req.headers['sec-websocket-protocol']) || new URL(req.url || '/', 'http://127.0.0.1').searchParams.get('token')
        const isCompanion = Boolean(companion && companionCfg.companionEnabled === true && earlyToken && companion.verify(earlyToken) && !verifyVoiceSessionToken(earlyToken))
        if (!isCompanion) {
        if (!isTrustedCaller(req)) {
          socket.write('HTTP/1.1 403 Forbidden\r\n\r\n')
          socket.destroy()
          return
        }
        const url = new URL(req.url || '/', 'http://127.0.0.1')
        const token = req.headers['x-dsh-voice-token']
          || tokenFromSubprotocol(req.headers['sec-websocket-protocol'])
          || url.searchParams.get('token')
        const expected = getVoiceSessionToken()
        const remote = req.socket?.remoteAddress || req.connection?.remoteAddress || ''
        if (!isLoopback(remote)) {
          if (!token || !verifyVoiceSessionToken(token)) {
            socket.write('HTTP/1.1 403 Forbidden\r\n\r\n')
            socket.destroy()
            return
          }
        } else if (!hasSameOrigin(req) && (!token || !verifyVoiceSessionToken(token))) {
          socket.write('HTTP/1.1 403 Forbidden\r\n\r\n')
          socket.destroy()
          return
        }
        if (expected && token && !verifyVoiceSessionToken(token)) {
          socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n')
          socket.destroy()
          return
        }

        }
        handleWsUpgrade(req, socket, head, (ws) => {
          let streamChunks = []
          let streamBytes = 0
          let receivedBytes = 0
          let streamMime = 'audio/webm'
          let streamMode = 'dictation'
          let lastCloudAt = 0
          let localStream = null
          let cloudLive = null
          let cloudLivePromise = null
          let initPromise = null
          let closed = false

          const stopLocalStream = () => {
            if (localStream) {
              localStream.stop()
              localStream = null
            }
          }
          const abortCloudLive = () => {
            if (cloudLive) {
              cloudLive.abort()
              cloudLive = null
            }
            cloudLivePromise = null
          }

          // Local streaming (#457): incremental interim windows over the alive local engines.
          const maybeStartLocalStream = async (cfg, baseModeCfg) => {
            if (closed || localStream || cloudLive || cloudLivePromise || (cfg.localStreaming !== true && cfg.twoPassRefine !== true)) return false
            const LOCAL_ENGINES = new Set(['local-whisper', 'sensevoice'])
            const entries = (baseModeCfg.chain || []).filter((e) => e && LOCAL_ENGINES.has(e.provider))
            const alive = await selectLocalStreamEntries(entries, {
              whisperAlive, sensevoiceAlive, ensureWhisper, ensureSensevoice, isClosed: () => closed,
            })
            if (closed || alive.length === 0) return false
            const localModeCfg = { ...baseModeCfg, chain: alive, polish: false }
            const stream = createLocalStreamTranscriber({
              transcribe: (modeCfg, buf, mime, signal) => transcribe(modeCfg, buf, mime, signal),
              getModeCfg: () => localModeCfg,
              getMime: () => streamMime,
              intervalMs: cfg.localStreamIntervalMs,
              onInterim: ({ text, provider, kind }) => {
                if (!closed) ws.send(JSON.stringify({ type: 'interim', text, provider, kind }))
              },
              onError: (err) => {
                ctx.logger?.debug?.('[dsh-voice:stream] local streaming interim failed: %s', err?.message || err)
              },
            })
            if (closed) {
              stream.stop()
              return false
            }
            localStream = stream
            for (const chunk of streamChunks) stream.push(chunk)
            stream.start()
            return true
          }

          // Cloud live streaming (#453, #488): one upstream WebSocket instead of repeated HTTP chunks.
          const maybeStartCloudLive = async (cfg, baseModeCfg) => {
            // localOnly is a hard privacy boundary: never open a cloud live socket (#462).
            if (closed || localStream || cloudLive || cloudLivePromise || cfg.cloudStreaming !== true || cfg.localOnly === true) return false
            let blocked = false
            try {
              if (typeof statsTracker?.getBudgetStatus === 'function') {
                const budget = statsTracker.getBudgetStatus(cfg)
                if (budget && budget.exceeded && cfg.budgetFallbackMode !== 'warn') blocked = true
              } else {
                const spent = typeof statsTracker?.getTodayCostUsd === 'function' ? statsTracker.getTodayCostUsd() : 0
                const budget = Number(cfg.dailyBudgetUsd) || 0
                if (budget > 0 && spent >= budget && cfg.budgetFallbackMode !== 'warn') blocked = true
              }
            } catch { /* budget probe is best-effort */ void 0 }
            if (blocked) return false
            const chosen = await chooseCloudLiveProvider(baseModeCfg.chain, cfg.cloudStreamingProvider, {
              cfg, customProviders: cfg.customProviders || [], resolveKey,
            })
            if (closed || !chosen) return false
            let keywords = ''
            try {
              const raw = Array.isArray(cfg.vocabulary) ? cfg.vocabulary.join(', ') : ''
              keywords = (cfg.redactPII !== false && !cfg.localOnly) ? redactText(raw).text : raw
            } catch { /* redaction failed: send no keywords rather than raw PII */ keywords = '' }
            if (closed) return false
            const kindName = chosen.kind
            const providerKey = chosen.providerKey
            const entry = (baseModeCfg.chain || []).find((e) => e && e.provider === providerKey)
            const model = resolveCloudLiveModel({ kind: kindName, entry, chosen })
            let settled = false
            let resolveLive = null
            const livePromise = new Promise((resolve) => { resolveLive = resolve })
            const settle = (value) => {
              if (settled) return
              settled = true
              resolveLive(value)
            }
            try {
              const liveStream = createCloudLiveStream({
                provider: providerKey,
                adapter: kindName,
                apiKey: chosen.apiKey,
                model,
                language: baseModeCfg.language || '',
                keywords,
                baseUrl: kindName === 'deepgram' ? (cfg.deepgramBaseUrl || '') : '',
                wsUrl: chosen.spec ? chosen.spec.wsUrl : '',
                customProviders: cfg.customProviders,
                convertPcm16: kindName === 'openai' ? (buf) => toPcm16(buf, cfg.ffmpegBin || 'ffmpeg') : null,
                WebSocketImpl,
                onInterim: (text) => {
                  if (!closed) ws.send(JSON.stringify({ type: 'interim', text, provider: providerKey, kind: 'cloud-live' }))
                },
                onFinal: (info) => { settle(info) },
                onError: (err) => {
                  ctx.logger?.debug?.('[dsh-voice:stream] cloud live streaming failed: %s', err?.message || err)
                  settle(null)
                },
              })
              if (closed) {
                liveStream.abort()
                settle(null)
                return false
              }
              cloudLive = liveStream
              cloudLivePromise = livePromise
              for (const chunk of streamChunks) liveStream.pushAudio(chunk)
              return true
            } catch (err) {
              ctx.logger?.debug?.('[dsh-voice:stream] cloud live streaming unavailable: %s', err?.message || err)
              cloudLive = null
              cloudLivePromise = null
              settle(null)
              return false
            }
          }

          const pushChunk = (chunk) => {
            const maxBytes = Number(live().maxFileBytes) || 25 * 1024 * 1024
            if (streamBytes + chunk.length > maxBytes) {
              streamChunks = []
              streamBytes = 0
              ws.send(JSON.stringify({ type: 'error', error: 'audio too large', ok: false }))
              return false
            }
            streamChunks.push(chunk)
            streamBytes += chunk.length
            receivedBytes += chunk.length
            if (localStream) localStream.push(chunk)
            if (cloudLive) cloudLive.pushAudio(chunk)
            return true
          }
          ws.on('message', async (data, isBinary) => {
            if (isBinary && Buffer.isBuffer(data)) {
              pushChunk(data)
            } else if (typeof data === 'string') {
              try {
                const msg = JSON.parse(data)
                if (msg.type === 'init') {
                  if (!initPromise) {
                    streamMime = msg.mimeType || 'audio/webm'
                    streamMode = msg.mode || 'dictation'
                  }
                  if (!closed) ws.send(JSON.stringify({ type: 'ready' }))
                  if (!initPromise) {
                    // Repeated init must not spawn a second live stream (#463).
                    initPromise = (async () => {
                      const cfg = live()
                      const baseModeCfg = streamMode === 'message' ? cfg.message : cfg.dictation
                      const localStarted = await maybeStartLocalStream(cfg, baseModeCfg)
                      if (!localStarted && !closed) {
                        await maybeStartCloudLive(cfg, baseModeCfg)
                      }
                    })()
                  }
                  try {
                    await initPromise
                  } catch (err) {
                    ctx.logger?.debug?.('[dsh-voice:stream] live stream init failed: %s', err?.message || err)
                  }
                  if (!closed) {
                    ws.send(JSON.stringify({
                      type: 'stream-mode',
                      local: Boolean(localStream),
                      cloud: Boolean(cloudLive),
                      provider: cloudLive ? cloudLive.provider : null,
                    }))
                  }
                } else if (msg.type === 'chunk' && msg.dataBase64) {
                  pushChunk(Buffer.from(msg.dataBase64, 'base64'))
                } else if (msg.type === 'interim') {
                  // The live streams push their own interim frames; do not run the
                  // legacy single-chunk request alongside them (#464).
                  if (localStream || cloudLive || cloudLivePromise) return
                  if (streamChunks.length > 0) {
                    const latestChunk = streamChunks[streamChunks.length - 1]
                    if (latestChunk && latestChunk.length > 3000) {
                      const cfg = live()
                      const baseModeCfg = streamMode === 'message' ? cfg.message : cfg.dictation
                      // Server-side engines only: browser-webgpu runs in the page and is a
                      // stub on the host, so it must not count as a live local engine (#418).
                      const LOCAL_ENGINES = new Set(['local-whisper', 'sensevoice'])
                      const localEntries = (baseModeCfg.chain || []).filter((entry) => LOCAL_ENGINES.has(entry.provider))

                      let localAlive = false
                      for (const entry of localEntries) {
                        if (entry.provider === 'local-whisper' && (await whisperAlive())) { localAlive = true; break }
                        if (entry.provider === 'sensevoice' && (await sensevoiceAlive())) { localAlive = true; break }
                      }

                      const plan = interimPlan({
                        chain: baseModeCfg.chain,
                        localAlive,
                        cloudInterim: cfg.cloudInterim === true,
                        localOnly: cfg.localOnly === true,
                        now: Date.now(),
                        lastCloudAt,
                        intervalMs: cfg.cloudInterimIntervalMs,
                      })
                      if (plan) {
                        lastCloudAt = plan.cloudAt
                        const interimModeCfg = { ...baseModeCfg, chain: plan.chain, polish: false }
                        const controller = new AbortController()
                        const timer = setTimeout(() => controller.abort(), plan.kind === 'cloud' ? 8000 : 5000)
                        try {
                          const interimOut = await transcribe(interimModeCfg, latestChunk, streamMime, controller.signal)
                          if (interimOut && interimOut.text) {
                            ws.send(JSON.stringify({
                              type: 'interim',
                              text: interimOut.text,
                              provider: interimOut.provider || 'unknown',
                              kind: plan.kind,
                            }))
                          }
                        } catch (err) {
                          ctx.logger?.debug?.('[dsh-voice:stream] interim transcription failed: %s', err?.message || err)
                        } finally {
                          clearTimeout(timer)
                        }
                      }
                    }
                  }
                } else if (msg.type === 'finish') {
                  stopLocalStream()
                  if (cloudLive) {
                    const liveStream = cloudLive
                    const livePromise = cloudLivePromise
                    cloudLive = null
                    cloudLivePromise = null
                    try { liveStream.finish() } catch { /* finish errors surface through the promise */ void 0 }
                    const info = livePromise ? await livePromise : null
                    if (info && String(info.text || '').trim().length > 0) {
                      const reqStart = Date.now()
                      const liveCfg = live()
                      const cf = buildStreamFinal(info.text)
                      let text = cf.text
                      let action = null
                      if (extractVoiceActions && liveCfg.voiceActions !== false) {
                        const act = extractVoiceActions(text)
                        if (act.action) { action = act.action; text = act.text }
                      }
                      const bytesCount = receivedBytes
                      streamChunks = []
                      streamBytes = 0
                      ws.send(JSON.stringify({
                        type: 'final', text, action,
                        provider: info.provider || liveStream.provider, ok: true, stream: true,
                      }))
                      if (isCompanion && companion && text) companion.broadcast({ text, action, provider: info.provider || liveStream.provider, stream: true })
                      recordStreamDiagnostic(statsTracker, liveCfg, {
                        text, fillersRemoved: cf.removed, mode: streamMode, mimeType: streamMime, audioBytes: bytesCount,
                        provider: info.provider || liveStream.provider, tookMs: Date.now() - reqStart, sttMs: Date.now() - reqStart,
                      })
                      return
                    }
                    // The live stream returned no text: fall back to the regular HTTP path.
                  }
                  const buf = Buffer.concat(streamChunks)
                  streamChunks = []
                  streamBytes = 0
                  if (buf.length < 600) {
                    ws.send(JSON.stringify({ type: 'final', text: '', ok: true }))
                    return
                  }
                  const cfg = live()
                  const modeCfg = streamMode === 'message' ? cfg.message : cfg.dictation
                  const controller = new AbortController()
                  const timer = setTimeout(() => controller.abort(), cfg.timeoutMs || 25000)
                  const reqStart = Date.now()
                  try {
                    const finalOut = await transcribe(modeCfg, buf, streamMime, controller.signal)
                    let text = finalOut && finalOut.text ? finalOut.text : ''
                    const cf = buildStreamFinal(text)
                    text = cf.text
                    let action = null
                    if (extractVoiceActions && cfg.voiceActions !== false) {
                      const act = extractVoiceActions(text)
                      if (act.action) { action = act.action; text = act.text }
                    }
                    ws.send(JSON.stringify({
                      type: 'final', text, action,
                      provider: (finalOut && finalOut.provider) || 'unknown', ok: true,
                    }))
                    if (isCompanion && companion && text) companion.broadcast({ text, action, provider: (finalOut && finalOut.provider) || 'unknown' })
                    recordStreamDiagnostic(statsTracker, cfg, {
                      text, fillersRemoved: cf.removed, mode: streamMode, mimeType: streamMime, audioBytes: buf.length,
                      provider: (finalOut && finalOut.provider) || 'unknown', tookMs: Date.now() - reqStart, sttMs: Number(finalOut && finalOut.tookMs) || 0,
                    })
                  } catch (err) {
                    ws.send(JSON.stringify({
                      type: 'error',
                      error: String(err && err.message ? err.message : err), ok: false,
                    }))
                  } finally {
                    clearTimeout(timer)
                  }
                }
              } catch (err) {
                ctx.logger?.debug?.('[dsh-voice:stream] malformed WebSocket message: %s', err?.message || err)
              }
            }
          })
          ws.on('close', () => {
            closed = true
            stopLocalStream()
            abortCloudLive()
          })
        })
      },
    })
    return () => { if (typeof unreg === 'function') unreg() }
  }, 'dsh-voice: /dsh-voice/ws/stream upgrade route')
}
