// The document being edited: limits, an empty document, change detection and tab recovery.

export const LIMIT = 100000
export const emptyDocument = () => ({
  id: null,
  title: '',
  text: '',
  original_text: '',
  source_name: 'Pasted document',
  revision: null,
  warnings: [],
})
export const fingerprint = value => JSON.stringify([value.title, value.text])
export const blank = fingerprint(emptyDocument())
export const characterCount = value => Array.from(value).length

/** Unsaved edits backed up in this browser tab, if they are recent, valid and for this page. */
export function recoveryFor(owner, params) {
  try {
    const item = JSON.parse(sessionStorage.getItem(`plainsight.editor.${owner}`))
    const doc = item?.document
    if (item?.owner !== owner || Date.now() - item.at > 7 * 86400000 || params.get('analysis')) return null
    if (params.get('document') && String(doc?.id) !== params.get('document')) return null
    if (!doc || !['title', 'text', 'original_text'].every(key => typeof doc[key] === 'string')) return null
    if (
      characterCount(doc.title) > 200 ||
      characterCount(doc.text) > LIMIT ||
      characterCount(doc.original_text) > LIMIT
    )
      return null
    if (
      doc.id !== null &&
      (!Number.isSafeInteger(doc.id) || doc.id < 1 || !Number.isSafeInteger(doc.revision) || doc.revision < 1)
    )
      return null
    if (
      typeof doc.source_name !== 'string' ||
      doc.source_name.length > 255 ||
      !Array.isArray(doc.warnings) ||
      !doc.warnings.every(value => typeof value === 'string')
    )
      return null
    if (typeof item.saved !== 'string' || item.saved.length > LIMIT * 3) return null
    return item
  } catch {
    return null
  }
}
