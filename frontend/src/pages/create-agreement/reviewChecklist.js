// Turns a draft's quality report, wording and missing-detail notes into one checklist:
// blanks to fill (each placeholder once, with the sections that use it), details still to
// decide, and review issues grouped by how much they matter.

const PLACEHOLDER = /\[([^\]\n]+)\]/g

// "[PARTY ONE NAME]", "Party One Name" and "party_one_name" all compare equal.
export const keyOf = text =>
  String(text || '')
    .toLowerCase()
    .replace(/[\[\]_\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** Each placeholder in the current wording, once, with the sections it appears in. */
export function placeholdersIn(sections = []) {
  const found = new Map()
  sections.forEach((section, index) => {
    for (const match of String(section.body || '').matchAll(PLACEHOLDER)) {
      const key = keyOf(match[1])
      const entry = found.get(key) || { label: `[${match[1].trim()}]`, sections: [] }
      if (!entry.sections.includes(index)) entry.sections.push(index)
      found.set(key, entry)
    }
  })
  return [...found.values()]
}

export function reviewChecklist(draft) {
  const blanks = placeholdersIn(draft?.sections)
  const blankKeys = new Set(blanks.map(blank => keyOf(blank.label)))
  // Notes from generation that a placeholder already covers are not repeated.
  const undecided = [...new Set((draft?.missing_details || []).map(item => String(item).trim()).filter(Boolean))].filter(
    item => !blankKeys.has(keyOf(item))
  )
  const groups = { error: [], review: [], info: [] }
  for (const issue of draft?.quality?.issues || []) {
    // The generic "complete named placeholders" check is shown as the blanks list instead.
    if (issue.code === 'placeholders') continue
    ;(groups[issue.level] || groups.review).push(issue)
  }
  return {
    blanks,
    undecided,
    groups,
    // What the tab badge counts: everything that needs action, not quick confirmations.
    open: groups.error.length + groups.review.length + blanks.length + undecided.length,
  }
}
