// Section numbers come from array order. Keep titles separate from those numbers.
export function sectionTitle(heading, index = -1) {
  let value = String(heading || '').trim()
  for (let pass = 0; pass < 3; pass++) {
    const before = value
    value = value.replace(
      /^(?:(?:section|clause|seksyen|klausa|bahagian)\s+\d+(?:\.\d+)*[.):]?\s+|\d+(?:\.\d+)*[.)]\s+|\d+(?:\.\d+)+\s+)/i,
      ''
    )
    const bare = value.match(/^(\d+)\s+(.+)$/)
    if (bare && Number(bare[1]) === index + 1) value = bare[2]
    if (before === value) break
  }
  return value
}

export function normalizeAgreement(document) {
  return {
    ...document,
    sections: document.sections.map((section, i) => ({ ...section, heading: sectionTitle(section.heading, i) })),
  }
}

export function isSignatureSection(section) {
  return /\b(?:signatures?|signing|signatories|execution|witness(?:es)?|attestation|tandatangan|penandatanganan|saksi)\b/i.test(
    sectionTitle(section.heading)
  )
}

const relatedTopics = [
  [/\b(?:deposit|cagaran)\b/i, /\b(?:deposit|rent|rental|payment|fees?|sewa|bayaran|cagaran)\b/i],
  [/\b(?:payment|fees?|rent|rental|bayaran|sewa)\b/i, /\b(?:payment|fees?|rent|rental|bayaran|sewa)\b/i],
  [
    /\b(?:confidentiality|confidential|disclosure|kerahsiaan)\b/i,
    /\b(?:confidentiality|confidential|disclosure|kerahsiaan)\b/i,
  ],
  [/\b(?:notice|notices|notis)\b/i, /\b(?:notice|notices|termination|notis|penamatan)\b/i],
  [/\b(?:termination|penamatan)\b/i, /\b(?:termination|duration|penamatan|tempoh)\b/i],
  [/\b(?:liability|indemnity|indemnification)\b/i, /\b(?:liability|indemnity|indemnification|warranties|warranty)\b/i],
  [/\b(?:ownership|intellectual property)\b/i, /\b(?:ownership|intellectual property)\b/i],
  [/\b(?:dispute|disputes|pertikaian)\b/i, /\b(?:dispute|disputes|resolution|governing law|pertikaian)\b/i],
]

export function insertBeforeSignatures(sections, section, matchTopic = false) {
  // Also repair earlier drafts where an added clause was left after signatures.
  const content = sections.filter(item => !isSignatureSection(item))
  const signatures = sections.filter(isSignatureSection)
  if (isSignatureSection(section)) return [...content, ...signatures, section]
  let position = content.length
  const topic = matchTopic && relatedTopics.find(([pattern]) => pattern.test(sectionTitle(section.heading)))
  if (topic) {
    for (let i = content.length - 1; i >= 0; i--) {
      if (topic[1].test(sectionTitle(content[i].heading))) {
        position = i + 1
        break
      }
    }
  }
  return [...content.slice(0, position), section, ...content.slice(position), ...signatures]
}

export function moveAgreementSection(sections, from, to) {
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 0 ||
    to < 0 ||
    from >= sections.length ||
    to >= sections.length ||
    from === to
  )
    return sections
  const reordered = [...sections]
  const [section] = reordered.splice(from, 1)
  reordered.splice(to, 0, section)
  return reordered
}
