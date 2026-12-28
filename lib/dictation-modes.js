import { sanitizeActiveFilePath, sanitizeVoiceSelection } from './normalize.js'
// lib/dictation-modes.js — Dictation post-processing modes (#264, #321)

export const DICTATION_MODES = ['verbatim', 'clean', 'task', 'note', 'bug']
// Legacy alias kept for existing importers; single source is DICTATION_MODES (#423).
export const ALL_DICTATION_MODES = DICTATION_MODES

export const DEFAULT_DICTATION_PROMPTS = {
  clean: 'Fix the punctuation and spelling of this dictated text and remove filler words ("um", "uh", etc.). Keep the original language, technical terms, and meaning intact without adding facts. Reply with the clean text only:\n\n{text}',
  task: 'Convert the following dictated request into a clear, structured agent task with: Problem/Goal, Expected Outcome, Constraints, Acceptance Criteria. Do not invent details not mentioned in the dictation. Keep technical identifiers intact. Reply with the structured task only:\n\n{text}',
  note: 'Extract key points, main ideas, and action items from the following dictation. Only include action items that were explicitly mentioned. Keep original terminology intact. Reply with the structured note only:\n\n{text}',
  bug: 'Convert the following dictated problem into a concise, actionable bug report with: Problem Summary, Observed Behavior / Error, Steps to Reproduce, Expected Behavior. Keep technical identifiers, paths, and error codes verbatim. Reply with the structured bug report only:\n\n{text}',
}

/**
 * Resolve prompt instruction for a dictation sub-mode.
 * @param {string} mode 'verbatim' | 'clean' | 'task' | 'note' | 'bug'
 * @param {Record<string, string>} [customPrompts]
 * @param {string} text Dictated text to format
 * @returns {string|null} null for verbatim (0 LLM calls), prompt string for LLM modes
 */
export function formatDictationContext(context = {}) {
  const mode = String(context.mode || context.subMode || '').toLowerCase()
  const lines = []
  const tail = typeof context.previousTail === 'string' ? context.previousTail.trim().slice(0, 400) : ''
  if (tail) lines.push('Previous dictation context: ' + tail)
  if (mode === 'task' || mode === 'bug') {
    const file = sanitizeActiveFilePath(context.activeFile)
    const selection = sanitizeVoiceSelection(context.selection, 500).trim()
    if (file) lines.push('Active file: ' + file)
    if (selection) lines.push('Selected code:\n```\n' + selection.replace(/```/g, '`\u200b``') + '\n```')
  }
  return lines.join('\n')
}

export function resolveDictationPrompt(mode, customPrompts, text, context = {}) {
  const m = ALL_DICTATION_MODES.includes(mode) ? mode : 'clean'
  if (m === 'verbatim') return null
  const template = (customPrompts && typeof customPrompts[m] === 'string' && customPrompts[m].trim())
    ? customPrompts[m]
    : DEFAULT_DICTATION_PROMPTS[m]
  if (!template) return text
  const base = template.includes('{text}') ? template.replaceAll('{text}', text) : template + '\n\n' + text
  const ctx = formatDictationContext({ ...context, mode: m })
  return ctx ? base + '\n\n' + ctx : base
}
