// WebSocket streaming route: RFC 6455 upgrade plus interim/final transcription.
import { isTrustedCaller, isLoopback, getVoiceSessionToken, verifyVoiceSessionToken, hasSameOrigin } from './http-util.js'
import { handleWsUpgrade } from './ws-framer.js'
import { interimPlan } from './stream-policy.js'

export function registerStreamUpgrade(ctx, { live, transcribe, extractVoiceActions, whisperAlive, sensevoiceAlive }) {
  if (typeof ctx.webServer.registerUpgrade !== 'function') return

  ctx.effect(() => {
    const unreg = ctx.webServer.registerUpgrade({
      path: '/dsh-voice/ws/stream',
      handler: (req, socket, head) => {
        if (!isTrustedCaller(req)) {
          socket.write('HTTP/1.1 403 Forbidden\r\n\r\n')
          socket.destroy()
          return
        }
        const url = new URL(req.url || '/', 'http://127.0.0.1')
        const token = req.headers['x-dsh-voice-token'] || url.searchParams.get('token')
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

        handleWsUpgrade(req, socket, head, (ws) => {
          let streamChunks = []
          let streamMime = 'audio/webm'
          let streamMode = 'dictation'
          let lastCloudAt = 0
          ws.on('message', async (data, isBinary) => {
            if (isBinary && Buffer.isBuffer(data)) {
              streamChunks.push(data)
            } else if (typeof data === 'string') {
              try {
                const msg = JSON.parse(data)
                if (msg.type === 'init') {
                  streamMime = msg.mimeType || 'audio/webm'
                  streamMode = msg.mode || 'dictation'
                  ws.send(JSON.stringify({ type: 'ready' }))
                } else if (msg.type === 'chunk' && msg.dataBase64) {
                  streamChunks.push(Buffer.from(msg.dataBase64, 'base64'))
                } else if (msg.type === 'interim') {
                  if (streamChunks.length > 0) {
                    const latestChunk = streamChunks[streamChunks.length - 1]
                    if (latestChunk && latestChunk.length > 3000) {
                      const cfg = live()
                      const baseModeCfg = streamMode === 'message' ? cfg.message : cfg.dictation
                      const LOCAL_ENGINES = new Set(['local-whisper', 'sensevoice', 'browser-webgpu'])
                      const localEntries = (baseModeCfg.chain || []).filter((entry) => LOCAL_ENGINES.has(entry.provider))

                      let localAlive = false
                      for (const entry of localEntries) {
                        if (entry.provider === 'local-whisper' && (await whisperAlive())) { localAlive = true; break }
                        if (entry.provider === 'sensevoice' && (await sensevoiceAlive())) { localAlive = true; break }
                        if (entry.provider === 'browser-webgpu') { localAlive = true; break }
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
                        } catch (err) { /* ignore interim failure */ } finally {
                          clearTimeout(timer)
                        }
                      }
                    }
                  }
                } else if (msg.type === 'finish') {
                  const buf = Buffer.concat(streamChunks)
                  streamChunks = []
                  if (buf.length < 600) {
                    ws.send(JSON.stringify({ type: 'final', text: '', ok: true }))
                    return
                  }
                  const cfg = live()
                  const modeCfg = streamMode === 'message' ? cfg.message : cfg.dictation
                  const controller = new AbortController()
                  const timer = setTimeout(() => controller.abort(), cfg.timeoutMs || 25000)
                  try {
                    const finalOut = await transcribe(modeCfg, buf, streamMime, controller.signal)
                    let text = finalOut && finalOut.text ? finalOut.text : ''
                    let action = null
                    if (extractVoiceActions && cfg.voiceActions !== false) {
                      const act = extractVoiceActions(text)
                      if (act.action) { action = act.action; text = act.text }
                    }
                    ws.send(JSON.stringify({
                      type: 'final', text, action,
                      provider: finalOut.provider || 'unknown', ok: true,
                    }))
                  } catch (err) {
                    ws.send(JSON.stringify({
                      type: 'error',
                      error: String(err && err.message ? err.message : err), ok: false,
                    }))
                  } finally {
                    clearTimeout(timer)
                  }
                }
              } catch (err) { /* ignore parse error */ }
            }
          })
        })
      },
    })
    return () => { if (typeof unreg === 'function') unreg() }
  }, 'dsh-voice: /dsh-voice/ws/stream upgrade route')
}
