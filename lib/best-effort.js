/**
 * Run a non-critical side effect; never throw.
 * Logs at debug when a logger is provided; errors from the logger itself propagate
 * to the caller of log() only if the logger throws (logger is expected not to throw).
 *
 * @param {string} label - Context identifier for telemetry / diagnostics
 * @param {Function} fn - Operation to execute
 * @param {object} [logger] - Optional logger instance
 */
export function bestEffort(label, fn, logger) {
  const log = (err) => {
    if (logger && typeof logger.debug === 'function') {
      logger.debug(`[dsh-voice:bestEffort] ${label}:`, err?.message || err)
    }
  }

  try {
    const result = fn()
    if (result && typeof result.then === 'function') {
      return result.then(
        (value) => value,
        (err) => {
          log(err)
          return undefined
        }
      )
    }
    return result
  } catch (err) {
    log(err)
    return undefined
  }
}
