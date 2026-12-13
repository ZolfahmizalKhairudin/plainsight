/** Splits text into paragraphs, keeping each one's position in code points (the unit evidence offsets use). */
function paragraphsOf(text) {
  const points = Array.from(text)
  const paragraphs = []
  let start = 0
  for (let i = 0; i <= points.length; i++) {
    const breakHere = i === points.length || (points[i] === '\n' && points[i + 1] === '\n')
    if (!breakHere) continue
    const body = points.slice(start, i)
    if (body.join('').trim()) paragraphs.push({ start, end: i, points: body })
    if (i === points.length) break
    while (points[i] === '\n') i++
    start = i
    i--
  }
  return paragraphs
}

export const spanOf = flag => {
  const evidence = flag.evidence
  return Number.isInteger(evidence?.start) && Number.isInteger(evidence?.end) && evidence.end > evidence.start
    ? [evidence.start, evidence.end]
    : null
}

/**
 * Rows of the marked page: each paragraph of the agreement with the findings that start in it.
 * Findings the text cannot place (or every finding, when the text is unavailable) get a row of their own wording.
 */
export function markedRows(text, flags) {
  const placed = new Set()
  const rows = []
  if (text) {
    for (const paragraph of paragraphsOf(text)) {
      const own = flags
        .filter(flag => {
          const span = spanOf(flag)
          return span && span[0] >= paragraph.start && span[0] < paragraph.end
        })
        .sort((a, b) => spanOf(a)[0] - spanOf(b)[0])
      own.forEach(flag => placed.add(flag.id))
      rows.push({ key: `p-${paragraph.start}`, paragraph, flags: own })
    }
  }
  for (const flag of flags) {
    if (placed.has(flag.id)) continue
    const points = Array.from(flag.text || flag.title || '')
    rows.push({
      key: `f-${flag.id}`,
      paragraph: { start: 0, end: points.length, points },
      flags: [{ ...flag, evidence: { start: 0, end: points.length } }],
    })
  }
  return rows
}
