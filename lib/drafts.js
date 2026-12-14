// LLM prompt builders for voice-to-draft actions and selected-text editing.

export const DRAFT_KINDS = ['issue', 'commit', 'checklist', 'bug']

const DRAFT_PROMPTS = {
  issue: 'Turn the dictation into a Gitea issue draft in Markdown. '
    + 'Start with "## Title" followed by one concise title, then "## Body" with context, steps to reproduce (if any), expected and actual behavior. '
    + 'Do not invent facts. Dictation:\n\n{text}',
  commit: 'Turn the dictation into one Conventional Commits message in Markdown. '
    + 'Use "type(scope): summary" as the first line, then an optional short body with bullet points. '
    + 'Do not invent changes. Dictation:\n\n{text}',
  checklist: 'Turn the dictation into a Markdown checklist. '
    + 'Use "- [ ] " items, keep each item actionable and short, and preserve every explicit requirement. Dictation:\n\n{text}',
  bug: 'Turn the dictation into a structured bug report in Markdown with "## Summary", "## Steps", "## Expected", "## Actual", and "## Notes". '
    + 'Do not invent steps. Dictation:\n\n{text}',
}

export const EDIT_INSTRUCTIONS = {
  shorter: 'Make the text shorter while preserving all facts and technical terms.',
  formal: 'Rewrite the text in a formal, neutral tone.',
  translate_en: 'Translate the text into English, preserving code identifiers.',
  translate_ru: 'Translate the text into Russian, preserving code identifiers.',
}

export function buildDraftPrompt(kind) {
  return DRAFT_PROMPTS[kind] || null
}

export function instructionForAction(action) {
  const key = String(action || '').replace(/^edit_/, '')
  return EDIT_INSTRUCTIONS[key] || null
}
