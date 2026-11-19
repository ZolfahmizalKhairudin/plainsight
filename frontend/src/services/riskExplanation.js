// Explains an overall risk score using the same rules as backend/services/risk_scoring.py:
// the strongest finding sets the base, the next three distinct findings add 20%, 10% and 5%
// of their weight, and the total stops at 95. Keep these numbers in step with the backend.

export const WEIGHTS = { high: 70, medium: 40, low: 20 }
export const SHARES = [1, 0.2, 0.1, 0.05]
export const CAP = 95
export const BANDS = [
  { level: 'ok', label: 'No scored issues', from: 0, to: 14 },
  { level: 'low', label: 'Low', from: 15, to: 34 },
  { level: 'medium', label: 'Medium', from: 35, to: 59 },
  { level: 'high', label: 'High', from: 60, to: 100 },
]
const RISK_ORDER = { high: 0, medium: 1, low: 2 }

export const bandFor = score => BANDS.find(band => score >= band.from && score <= band.to) || BANDS[0]

// Python's round(): halves go to the even number (94.5 -> 94), unlike Math.round.
export function roundHalfEven(value) {
  const floor = Math.floor(value)
  const rest = value - floor
  if (rest > 0.5) return floor + 1
  if (rest < 0.5) return floor
  return floor % 2 === 0 ? floor : floor + 1
}

/** Score from a list of findings, with the backend's order of additions and rounding. */
export function scoreOf(flags) {
  const weights = flags
    .map(flag => WEIGHTS[flag.risk] || 0)
    .filter(Boolean)
    .sort((a, b) => b - a)
  if (!weights.length) return 0
  let extra = 0
  for (let i = 1; i < Math.min(weights.length, SHARES.length); i++) extra += weights[i] * SHARES[i]
  return Math.min(CAP, roundHalfEven(weights[0] + extra))
}

/**
 * The findings behind a score, strongest first, with what each one adds.
 * `matches` is false when the saved score came from an older scoring method,
 * so the page can show the findings without claiming the arithmetic.
 */
export function explainScore(analysis) {
  const scored = (analysis.flags || [])
    .filter(flag => WEIGHTS[flag.risk])
    .map((flag, index) => ({ flag, index }))
    .sort((a, b) => RISK_ORDER[a.flag.risk] - RISK_ORDER[b.flag.risk] || a.index - b.index)
    .map(({ flag }) => flag)

  const parts = scored.map((flag, index) => {
    const share = SHARES[index] ?? 0
    return { flag, weight: WEIGHTS[flag.risk], share, points: WEIGHTS[flag.risk] * share }
  })
  const total = scoreOf(scored)
  const score = analysis.risk_score ?? total
  return {
    score,
    band: bandFor(score),
    parts,
    matches: total === score,
    withoutStrongest: scored.length ? scoreOf(scored.slice(1)) : 0,
  }
}
