// lib/updater.js — Host-side one-click updater for @goodandready/dsh-voice
// Implements canonical DSH plugin-updater specification.

import { spawn } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isLoopback } from './http-util.js';
import { resolveDshHome } from './kit/dsh-home.js';

const UPDATE_HEADER = 'x-dsh-plugin-update';
const UPDATE_TIMEOUT_MS = 10 * 60_000;
const VERSION_CACHE_MS = 5 * 60_000;
let latestCache;

function header(request, name) {
  const value = request?.headers?.[name];
  return Array.isArray(value) ? value[0] : value;
}

function parseIPv4(ip) {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let num = 0;
  for (const p of parts) {
    if (!/^\d+$/.test(p)) return null;
    const n = Number(p);
    if (n < 0 || n > 255) return null;
    num = (num << 8) | n;
  }
  return (num >>> 0);
}

function parseIPv6(ip) {
  const str = ip.toLowerCase();
  if (str.includes('.')) {
    const lastColon = str.lastIndexOf(':');
    if (lastColon === -1) return null;
    const v4Part = str.slice(lastColon + 1);
    const v4Num = parseIPv4(v4Part);
    if (v4Num === null) return null;
    const v6Prefix = str.slice(0, lastColon);
    const hiHex = ((v4Num >>> 16) & 0xffff).toString(16);
    const loHex = (v4Num & 0xffff).toString(16);
    return parseIPv6(v6Prefix + ':' + hiHex + ':' + loHex);
  }
  const parts = str.split('::');
  if (parts.length > 2) return null;
  let groups = [];
  if (parts.length === 2) {
    const left = parts[0] ? parts[0].split(':') : [];
    const right = parts[1] ? parts[1].split(':') : [];
    const missing = 8 - (left.length + right.length);
    if (missing < 1) return null;
    groups = [...left, ...Array(missing).fill('0'), ...right];
  } else {
    groups = str.split(':');
  }
  if (groups.length !== 8) return null;
  let hi = 0n;
  for (let i = 0; i < 8; i++) {
    if (!/^[0-9a-f]{1,4}$/.test(groups[i])) return null;
    hi = (hi << 16n) | BigInt(parseInt(groups[i], 16));
  }
  return hi;
}

export function isPrivateLan(value) {
  const address = value?.toLowerCase().replace(/^\[|\]$/g, '').trim();
  if (!address) return false;
  const slashIdx = address.indexOf('/');
  const ipPart = slashIdx !== -1 ? address.slice(0, slashIdx) : address;

  const ipv4 = ipPart.startsWith('::ffff:') ? ipPart.slice(7) : ipPart;

  const v4Num = parseIPv4(ipv4);
  if (v4Num !== null) {
    if ((v4Num >>> 24) === 10) return true;
    if ((v4Num >>> 20) === ((172 << 4) | 1)) return true;
    if ((v4Num >>> 16) === ((192 << 8) | 168)) return true;
    if ((v4Num >>> 16) === ((169 << 8) | 254)) return true;
    return false;
  }

  const v6Num = parseIPv6(ipPart);
  if (v6Num !== null) {
    // fc00::/7 ULA (covers fc00::/8 and fd00::/8)
    const first7Bits = Number(v6Num >> 121n);
    if (first7Bits === 0b1111110) return true;
    // fe80::/10 Link-Local
    const first10Bits = Number(v6Num >> 118n);
    if (first10Bits === 0b1111111010) return true;
    return false;
  }

  return false;
}

export function isTrustedUpdateRequest(request) {
  if (header(request, UPDATE_HEADER) !== '1') return false;
  const remote = request.socket?.remoteAddress;
  if (!isLoopback(remote) && !isPrivateLan(remote)) return false;
  const site = header(request, 'sec-fetch-site');
  if (site !== undefined && site !== 'same-origin') return false;
  const origin = header(request, 'origin');
  const host = header(request, 'host');
  if (host === undefined) return false;
  if (origin === undefined) {
    const cookie = String(request.headers?.cookie || '');
    return cookie.includes('dsh-desktop-session=') && isLoopback(remote);
  }
  try {
    const url = new URL(origin);
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      (isLoopback(url.hostname) || isPrivateLan(url.hostname)) &&
      url.host === host
    );
  } catch {
    /* malformed origin header: fail closed */
    return false;
  }
}

function validProfileName(value) {
  return typeof value === 'string' && value !== '' && value !== '.' && value !== '..'
    && !value.includes('/') && !value.includes('\\') && !/[\0-\x1f\x7f]/.test(value);
}

function profileNameFromArgv(argv) {
  for (let index = 2; index < argv.length; index += 1) {
    if (argv[index] === '--profile') return argv[index + 1];
    if (argv[index]?.startsWith('--profile=')) return argv[index].slice('--profile='.length);
  }
  return argv[2] === 'web' ? 'web' : undefined;
}

function findDshCliEntry() {
  const value = process.argv[1];
  if (value === undefined || value === '') return undefined;
  const entry = value.startsWith('file:') ? fileURLToPath(value) : resolve(process.cwd(), value);
  if (!existsSync(entry)) return undefined;
  for (let directory = dirname(entry); ; directory = dirname(directory)) {
    const manifestPath = resolve(directory, 'package.json');
    if (existsSync(manifestPath)) {
      try {
        const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
        const bin = typeof manifest.bin === 'string'
          ? manifest.bin
          : typeof manifest.bin === 'object' && manifest.bin !== null
            ? manifest.bin.dsh
            : undefined;
        if (manifest.name === '@deepseek-ai/dsh' && typeof bin === 'string'
          && !isAbsolute(bin) && resolve(directory, bin) === resolve(entry)) return entry;
      } catch { /* Continue searching parent package directories. */ void 0 }
    }
    const parent = dirname(directory);
    if (parent === directory) return undefined;
  }
}

export function resolveUpdateTarget({ env = process.env, argv = process.argv } = {}) {
  const rawDir = typeof env?.DSH_PROFILE_DIR === 'string' ? env.DSH_PROFILE_DIR.trim() : '';
  const selected = profileNameFromArgv(Array.isArray(argv) ? argv : []);
  const home = resolveDshHome(env || {});
  const profileDir = rawDir
    ? resolve(rawDir)
    : resolve(home, 'profiles', validProfileName(selected) ? selected : 'web');
  if (rawDir && validProfileName(selected) && basename(profileDir) !== selected) {
    const error = new Error(`Profile name "${selected}" does not match DSH_PROFILE_DIR "${profileDir}".`);
    error.code = 'PROFILE_CONFLICT';
    throw error;
  }
  const profileName = validProfileName(selected)
    ? selected
    : validProfileName(basename(profileDir)) ? basename(profileDir) : 'web';
  const cliEntry = findDshCliEntry();
  return cliEntry === undefined ? { profileName, profileDir } : { profileName, profileDir, cliEntry };
}

function runtime() {
  return resolveUpdateTarget();
}

export function parseSemver(value) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(value);
  if (match === null) return undefined;
  return {
    core: [Number(match[1]), Number(match[2]), Number(match[3])],
    prerelease: match[4]?.split('.') ?? [],
  };
}

function comparePrerelease(left, right) {
  if (left.length === 0 || right.length === 0) return left.length === right.length ? 0 : left.length === 0 ? 1 : -1;
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    const a = left[index];
    const b = right[index];
    if (a === undefined || b === undefined) return a === b ? 0 : a === undefined ? -1 : 1;
    if (a === b) continue;
    const aNumeric = /^\d+$/.test(a);
    const bNumeric = /^\d+$/.test(b);
    if (aNumeric && bNumeric) {
      const aNumber = BigInt(a);
      const bNumber = BigInt(b);
      if (aNumber !== bNumber) return aNumber > bNumber ? 1 : -1;
      continue;
    }
    if (aNumeric !== bNumeric) return aNumeric ? -1 : 1;
    return a > b ? 1 : -1;
  }
  return 0;
}

export function isNewerVersion(currentValue, candidateValue) {
  const current = parseSemver(currentValue);
  const candidate = parseSemver(candidateValue);
  if (current === undefined || candidate === undefined) return false;
  for (let index = 0; index < 3; index += 1) {
    if (candidate.core[index] !== current.core[index]) return candidate.core[index] > current.core[index];
  }
  return comparePrerelease(candidate.prerelease, current.prerelease) > 0;
}

async function latestVersion(packageName, registry) {
  if (latestCache?.packageName === packageName && latestCache.registry === registry && Date.now() < latestCache.expiresAt) return latestCache.version;
  try {
    const response = await fetch(`${registry.replace(/\/$/, '')}/${encodeURIComponent(packageName)}/latest`, {
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) return undefined;
    const value = await response.json();
    if (typeof value.version !== 'string' || value.version === '') return undefined;
    latestCache = { packageName, registry, version: value.version, expiresAt: Date.now() + VERSION_CACHE_MS };
    return value.version;
  } catch {
    /* registry unreachable or malformed: caller treats latest as unknown */
    return undefined;
  }
}

async function currentVersion(manifestUrl) {
  const value = JSON.parse(await readFile(manifestUrl, 'utf8'));
  if (typeof value.version !== 'string' || value.version === '') throw new Error('Cannot read current plugin version.');
  return value.version;
}

export async function getUpdateStatus(options, target = runtime()) {
  const current = await currentVersion(options.manifestUrl);
  const latest = await latestVersion(options.packageName, options.registry ?? 'https://registry.npmjs.org');
  return {
    packageName: options.packageName,
    currentVersion: current,
    ...(latest === undefined ? {} : { latestVersion: latest }),
    latestCheckFailed: latest === undefined,
    updateAvailable: latest !== undefined && isNewerVersion(current, latest),
    profileName: target.profileName,
    canAutoUpdate: target.cliEntry !== undefined,
  };
}

export function readLockPid(lockPath) {
  if (!existsSync(lockPath)) return null;
  try {
    const raw = readFileSync(lockPath, 'utf8').trim();
    if (/^\d+$/.test(raw)) {
      return parseInt(raw, 10);
    }
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.pid === 'number') {
      return parsed.pid;
    }
  } catch { /* ignore unparseable lock file */ void 0 }
  return null;
}

export function isProcessAlive(pid) {
  if (!pid || typeof pid !== 'number' || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    /* ESRCH = no such process; EPERM = exists but owned by another user */
    return e && e.code === 'EPERM';
  }
}

export function checkProfileLock(profileDir) {
  const lockPath = resolve(profileDir, 'package.json.lock');
  try {
    statSync(lockPath);
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      return { locked: false };
    }
    return { locked: true, pid: null, error: err?.code || 'EUNKNOWN' };
  }
  const pid = readLockPid(lockPath);
  const alive = pid ? isProcessAlive(pid) : null;
  return { locked: true, pid, alive };
}

export function formatLockDiagnostic(lockStatus) {
  if (!lockStatus?.locked) return null;
  if (lockStatus.error) {
    return `Profile lock check failed with error ${lockStatus.error}. Filesystem inspection required (do not remove lockfile).`;
  }
  if (lockStatus.pid) {
    const aliveSuffix = lockStatus.alive === true
      ? ' (process is running)'
      : lockStatus.alive === false
        ? ' (process is not running)'
        : '';
    return `Profile is locked by process (PID ${lockStatus.pid}${aliveSuffix}). Follow documented controlled operator recovery procedure if the process terminated abnormally.`;
  }
  return 'Profile is locked by an existing lockfile. Follow documented controlled operator recovery procedure if the process terminated abnormally.';
}

async function installExact(target, packageSpec, options) {
  if (target.cliEntry === undefined) throw new Error('Automatic update is unavailable in this runtime.');
  const lockCheck = checkProfileLock(target.profileDir);
  if (lockCheck.locked) {
    const err = new Error(formatLockDiagnostic(lockCheck));
    if (lockCheck.error) err.code = lockCheck.error;
    throw err;
  }
  await new Promise((resolvePromise, reject) => {
    const child = spawn(process.execPath, [
      target.cliEntry, 'plugin', '--profile', target.profileName, 'add',
      packageSpec,
      `--registry=${options.registry ?? 'https://registry.npmjs.org/'}`,
    ], {
      cwd: target.profileDir,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, NO_COLOR: '1' },
    });
    let detail = '';
    let timedOut = false;
    let killTimer = null;
    child.stdout?.on('data', chunk => { detail = (detail + String(chunk)).slice(-4_000); });
    child.stderr?.on('data', chunk => { detail = (detail + String(chunk)).slice(-4_000); });
    const timeoutTimer = setTimeout(() => {
      timedOut = true;
      try { child.kill('SIGTERM'); } catch { /* ignore */ void 0 }
      killTimer = setTimeout(() => {
        try { child.kill('SIGKILL'); } catch { /* ignore */ void 0 }
      }, 1000);
    }, UPDATE_TIMEOUT_MS);
    child.once('error', error => {
      clearTimeout(timeoutTimer);
      if (killTimer) clearTimeout(killTimer);
      reject(error);
    });
    child.once('exit', code => {
      clearTimeout(timeoutTimer);
      if (killTimer) clearTimeout(killTimer);
      if (timedOut) {
        reject(new Error('Update timed out; use the normal DSH update flow.'));
      } else if (code === 0) {
        resolvePromise();
      } else {
        reject(new Error(detail.trim() || `Update exited with code ${String(code)}.`));
      }
    });
  });
}

function json(response, statusCode, value) {
  response.writeHead(statusCode, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  response.end(JSON.stringify(value));
}

export function registerPluginUpdater(ctx, options) {
  const host = ctx;
  let installing = false;
  return host.webServer.register({
    kind: 'exact',
    path: options.endpoint,
    handler: async (request, response) => {
      try {
        const target = runtime();
        if (request.method === 'GET' || request.method === 'HEAD') {
          const payload = await getUpdateStatus(options, target);
          response.writeHead(200, {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store',
          });
          response.end(request.method === 'HEAD' ? undefined : JSON.stringify(payload));
          return;
        }
        if (request.method !== 'POST') {
          response.writeHead(405, { allow: 'GET, HEAD, POST' });
          response.end();
          return;
        }
        if (!isTrustedUpdateRequest(request)) {
          json(response, 403, { error: 'Rejected non-local or cross-origin update request.' });
          return;
        }
        const lockStatus = checkProfileLock(target.profileDir);
        if (installing || lockStatus.locked) {
          json(response, 409, {
            error: lockStatus.locked
              ? formatLockDiagnostic(lockStatus)
              : 'This plugin is already updating.',
            code: lockStatus.error,
            locked: Boolean(lockStatus.locked),
            pid: lockStatus.pid ?? null,
          });
          return;
        }
        installing = true;
        try {
          const before = await getUpdateStatus(options, target);
          if (before.latestVersion === undefined) {
            json(response, 503, { error: 'The latest version is temporarily unavailable.' });
            return;
          }
          if (!before.updateAvailable) {
            json(response, 200, before);
            return;
          }
          await installExact(target, `${options.packageName}@${before.latestVersion}`, options);
          json(response, 200, {
            ...before,
            updatedVersion: before.latestVersion,
            restartRequired: true,
          });
        } finally {
          installing = false;
        }
      } catch (error) {
        if (error && error.code === 'PROFILE_CONFLICT') {
          json(response, 409, { error: String(error.message || 'Profile conflict'), code: 'PROFILE_CONFLICT' });
          return;
        }
        ctx.logger?.warn?.(`plugin updater failed: ${String(error)}`);
        json(response, 503, { error: 'Plugin update failed; see server logs.' });
      }
    },
  });
}
