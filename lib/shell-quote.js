// Platform-aware shell quoting for command strings passed to the host shell (#405, #26).

export function shellCommandPrefix(platform = process.platform) {
  return platform === 'win32' ? '& ' : ''
}

/**
 * Quote one value as a shell word.
 * POSIX: single quotes suppress every expansion ($(...), backticks, ;, &&, |, globbing),
 * with embedded apostrophes escaped as '\''.
 * PowerShell: single quotes suppress expansion too, with embedded apostrophes doubled ('').
 * Control characters are rejected because no config value legitimately has them.
 * @param {unknown} value
 * @param {NodeJS.Platform|string} [platform]
 * @returns {string}
 */
export function shellQuote(value, platform = process.platform) {
  const str = String(value ?? '')
  if (/[\u0000-\u001f\u007f]/.test(str)) {
    throw new Error('shellQuote: control characters are not allowed in command arguments')
  }
  if (platform === 'win32') return "'" + str.replace(/'/g, "''") + "'"
  return "'" + str.replace(/'/g, "'\\''") + "'"
}
