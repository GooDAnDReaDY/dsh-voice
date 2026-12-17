// POSIX shell quoting for command strings passed to the host shell (#405).

/**
 * Quote one value as a POSIX shell word.
 * Single quotes suppress every expansion ($(...), backticks, ;, &&, |, globbing).
 * Control characters are rejected because no config value legitimately has them.
 * @param {unknown} value
 * @returns {string}
 */
export function shellQuote(value) {
  const str = String(value ?? '')
  if (/[\u0000-\u001f\u007f]/.test(str)) {
    throw new Error('shellQuote: control characters are not allowed in command arguments')
  }
  return "'" + str.replace(/'/g, "'\\''") + "'"
}
