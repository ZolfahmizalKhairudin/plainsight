import { sectionTitle } from '../../services/agreementSections'

// Plain-text version of a draft, used for download, print and e-mail.
export const textOf = doc => {
  const parts = [
    doc.title,
    'DRAFT — FOR REVIEW',
    ...doc.sections.flatMap((section, i) => [`${i + 1}. ${sectionTitle(section.heading, i)}`, section.body]),
  ]
  if (doc.missing_details?.length) parts.push('DETAILS TO COMPLETE — REVIEW NOTES', ...doc.missing_details)
  if (doc.quality) {
    parts.push('REVIEW CHECKS — NOT PART OF THE AGREED TERMS')
    if (doc.quality.ai_review === 'stale')
      parts.push('The wording changed after the last review. Recheck the current draft.')
    parts.push(...doc.quality.issues.flatMap(issue => [issue.level.toUpperCase() + ': ' + issue.title, issue.detail]))
  }
  if (doc.suggestions?.length)
    parts.push(
      'OPTIONAL SUGGESTIONS — NOT PART OF THE AGREED TERMS',
      ...doc.suggestions.flatMap(item => [item.title, item.reason, item.proposed_clause || ''])
    )
  parts.push('This is a draft for review. It is not a signed or legally approved agreement.')
  return parts.join('\n\n') + '\n'
}

/** Opens the draft in a print window. Returns false if the browser blocked the pop-up. */
export function printDraft(draft) {
  const win = window.open('', '_blank', 'width=850,height=900')
  if (!win) return false
  win.opener = null
  win.document.write(
    '<!doctype html><html><head><title>Agreement draft</title><style>body{font:12pt Georgia,serif;line-height:1.6;margin:40px}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}@page{margin:20mm}</style></head><body><pre id="draft"></pre></body></html>'
  )
  win.document.close()
  win.document.getElementById('draft').textContent = textOf(draft)
  win.focus()
  win.print()
  return true
}
