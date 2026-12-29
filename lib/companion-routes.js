// LAN companion microphone: pairing, sessions, SSE delivery and mobile page (#484).
import crypto from 'node:crypto'
import os from 'node:os'
import { writeJson, writeMethodNotAllowed, isTrustedCaller, readJsonObject } from './http-util.js'
import { generateQRSvg } from './qr-svg.js'
import { renderCompanionPage } from './companion-page.js'

export const PAIRING_TTL_MS = 2 * 60 * 1000
export const COMPANION_IDLE_MS = 30 * 60 * 1000
export function randomCompanionToken() { return crypto.randomBytes(32).toString('base64url') }

export function createCompanionService({ now = () => Date.now(), random = randomCompanionToken, sseIntervalMs = 20000 } = {}) {
  const pairings = new Map()
  const sessions = new Map()
  const listeners = new Set()
  function prune() {
    const t = now()
    for (const [k, p] of pairings) if (p.expiresAt <= t || p.used) pairings.delete(k)
    for (const [k, s] of sessions) if (s.expiresAt <= t || s.revoked) sessions.delete(k)
  }
  function createPairing() {
    prune()
    const token = random()
    pairings.set(token, { createdAt: now(), expiresAt: now() + PAIRING_TTL_MS, used: false })
    return token
  }
  function exchange(pairingToken) {
    prune()
    const p = pairings.get(String(pairingToken || ''))
    if (!p || p.used || p.expiresAt <= now()) return null
    p.used = true
    const token = random()
    const t = now()
    sessions.set(token, { createdAt: t, lastActivity: t, expiresAt: t + COMPANION_IDLE_MS, revoked: false, scope: 'audio-stream' })
    return token
  }
  function verify(token) {
    prune()
    const s = sessions.get(String(token || ''))
    if (!s || s.revoked || s.expiresAt <= now()) { if (s) sessions.delete(String(token)); return false }
    s.lastActivity = now()
    s.expiresAt = s.lastActivity + COMPANION_IDLE_MS
    return true
  }
  function revoke(token = null) {
    if (token) { sessions.delete(String(token)); return true }
    for (const s of sessions.values()) s.revoked = true
    sessions.clear()
    pairings.clear()
    return true
  }
  function status() {
    prune()
    const active = Array.from(sessions.values()).filter((s) => !s.revoked && s.expiresAt > now())
    return { active: active.length > 0, sessions: active.length, expiresAt: active.length ? Math.max(...active.map((s) => s.expiresAt)) : 0, pendingPairing: pairings.size }
  }
  function subscribe(res) {
    const entry = { res, timer: null }
    entry.drop = () => {
      listeners.delete(entry)
      try { clearInterval(entry.timer) } catch { /* already cleared */ void 0 }
    }
    listeners.add(entry)
    entry.timer = setInterval(() => {
      try { res.write(': ping\n\n') } catch { entry.drop() }
    }, sseIntervalMs)
    if (entry.timer && typeof entry.timer.unref === 'function') entry.timer.unref()
    return entry.drop
  }
  function broadcast(payload) {
    const data = 'data: ' + JSON.stringify(payload || {}) + '\n\n'
    for (const entry of Array.from(listeners)) {
      try { entry.res.write(data) } catch { entry.drop() }
    }
  }
  return { createPairing, exchange, verify, revoke, status, subscribe, broadcast }
}

function lanAddress() {
  try {
    const nets = os.networkInterfaces()
    let fallback = ''
    for (const name of Object.keys(nets || {})) {
      for (const net of (nets[name] || [])) {
        if (!net || net.internal) continue
        if (net.family === 'IPv4' || net.family === 4) {
          if (!/^169\.254\./.test(net.address)) return net.address
          if (!fallback) fallback = net.address
        }
      }
    }
    return fallback
  } catch { /* no interfaces available */ return '' }
}

export function buildCompanionUrl(req, token) {
  const port = Number((req && req.socket && req.socket.localPort) || 0) || 3080
  const lan = lanAddress()
  const hostHeader = String((req && req.headers && req.headers.host) || '').split(':')[0]
  const host = lan || (hostHeader && hostHeader !== '127.0.0.1' && hostHeader !== 'localhost' ? hostHeader : '127.0.0.1')
  return 'http://' + host + ':' + port + '/dsh-voice/companion?p=' + encodeURIComponent(token)
}

export function registerCompanionRoutes(ctx, { live, companion = createCompanionService() } = {}) {
  const enabled = () => (live() || {}).companionEnabled === true
  const deny = (res) => writeJson(res, 404, { ok: false, error: { code: 'companion-disabled', message: 'companion microphone is disabled' } })
  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: '/dsh-voice/companion/pair', handler: async (req, res) => {
    if (req.method !== 'POST') { writeMethodNotAllowed(res, 'POST', { ok: false, error: { code: 'method', message: 'POST only' } }); return }
    if (!enabled()) { deny(res); return }
    if (!isTrustedCaller(req, { loopbackOnly: true })) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'pairing requires a loopback caller' } }); return }
    const parsed = await readJsonObject(req, res, 2048)
    if (!parsed.ok) return
    const token = companion.createPairing()
    const url = buildCompanionUrl(req, token)
    let qrSvg = ''
    try { qrSvg = generateQRSvg(url, { margin: 3, size: 240 }) } catch { /* qr is best-effort */ qrSvg = '' }
    writeJson(res, 200, { ok: true, url, qrSvg, expiresInSec: Math.floor(PAIRING_TTL_MS / 1000) })
  } }), 'dsh-voice: companion pair route')
  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: '/dsh-voice/companion/revoke', handler: async (req, res) => {
    if (req.method !== 'POST') { writeMethodNotAllowed(res, 'POST', { ok: false, error: { code: 'method', message: 'POST only' } }); return }
    if (!enabled()) { deny(res); return }
    if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
    const parsed = await readJsonObject(req, res, 2048)
    if (!parsed.ok) return
    const p = parsed.payload || {}
    const tok = typeof p.token === 'string' && p.token.trim() ? p.token.trim() : null
    companion.revoke(tok)
    writeJson(res, 200, { ok: true, revoked: tok ? 'one' : 'all', status: companion.status() })
  } }), 'dsh-voice: companion revoke route')
  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: '/dsh-voice/companion/status', handler: async (req, res) => {
    if (req.method !== 'GET') { writeMethodNotAllowed(res, 'GET', { ok: false, error: { code: 'method', message: 'GET only' } }); return }
    if (!enabled()) { deny(res); return }
    if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
    writeJson(res, 200, { ok: true, enabled: true, status: companion.status() })
  } }), 'dsh-voice: companion status route')
  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: '/dsh-voice/companion/events', handler: async (req, res) => {
    if (req.method !== 'GET') { writeMethodNotAllowed(res, 'GET', { ok: false, error: { code: 'method', message: 'GET only' } }); return }
    if (!enabled()) { deny(res); return }
    if (!isTrustedCaller(req)) { writeJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden source origin' } }); return }
    try {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' })
      res.write(': connected\n\n')
    } catch{ /* ignore */ void 0 }
    const off = companion.subscribe(res)
    const done = () => { try { off() } catch{ /* ignore */ void 0 } }
    if (typeof req.on === 'function') req.on('close', done)
    if (typeof res.on === 'function') res.on('close', done)
  } }), 'dsh-voice: companion events route')
  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: '/dsh-voice/companion', handler: async (req, res) => {
    if (req.method !== 'GET') { writeMethodNotAllowed(res, 'GET', { ok: false, error: { code: 'method', message: 'GET only' } }); return }
    if (!enabled()) { deny(res); return }
    try {
      const u = new URL(req.url || '/', 'http://127.0.0.1')
      const pairing = String(u.searchParams.get('p') || u.searchParams.get('pairing') || '')
      const html = renderCompanionPage({ pairing })
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY' })
      res.end(html)
    } catch { /* malformed request */ try { res.writeHead(400); res.end('bad request') } catch{ /* ignore */ void 0 } }
  } }), 'dsh-voice: companion page route')
  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: '/dsh-voice/companion/exchange', handler: async (req, res) => {
    if (req.method !== 'POST') { writeMethodNotAllowed(res, 'POST', { ok: false, error: { code: 'method', message: 'POST only' } }); return }
    if (!enabled()) { deny(res); return }
    const parsed = await readJsonObject(req, res, 2048)
    if (!parsed.ok) return
    const p = parsed.payload || {}
    const pairing = typeof p.pairing === 'string' ? p.pairing : (typeof p.token === 'string' ? p.token : '')
    const token = companion.exchange(pairing)
    if (!token) { writeJson(res, 403, { ok: false, error: { code: 'pairing', message: 'pairing token is invalid or expired' } }); return }
    writeJson(res, 200, { ok: true, token, wsPath: '/dsh-voice/ws/stream', expiresInSec: Math.floor(COMPANION_IDLE_MS / 1000) })
  } }), 'dsh-voice: companion exchange route')
  return companion
}
