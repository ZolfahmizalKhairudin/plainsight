// What the risk section shows: a level and counts, not a 0-100 number.
// The overall level is the most serious supported finding (the same rule the backend's
// risk_level follows), so it never claims more precision than the review has.
const ORDER = ['high', 'medium', 'low']
const RANK = { high: 3, medium: 2, low: 1 }

const strongest = flags => flags.reduce((best, f) => (RANK[f.risk] > (RANK[best] || 0) ? f.risk : best), 'ok')

export function summarizeRisk(analysis) {
  const flags = (analysis.flags || []).filter(f => RANK[f.risk])
  const counts = Object.fromEntries(ORDER.map(risk => [risk, flags.filter(f => f.risk === risk).length]))
  const level = strongest(flags)
  const names = Object.keys(analysis.categories || {})
  for (const f of flags) if (f.category && !names.includes(f.category)) names.push(f.category)
  const categories = names.map(category => {
    const own = flags.filter(f => f.category === category)
    return { category, level: strongest(own), count: own.length }
  })
  return { level, counts, total: flags.length, top: flags.filter(f => f.risk === level), categories }
}
