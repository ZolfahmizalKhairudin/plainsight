// Explains an overall risk score with the same rules as backend/services/risk_scoring.py.
//
// Scoring v4 (evidence-v4): findings are taken strongest first, and each one takes a share
// of the room still left below 100: high 60%, medium 35%, low 15%. One finding alone lands
// exactly on its own band; every further finding raises the score by less. The score stops at 99.
// Reports saved before v4 (evidence-v3) used: strongest finding in full, then 20%, 10% and 5%
// of the next three weights, capped at 95. Keep these numbers in step with the backend.

export const VERSION = 'evidence-v4'
export const STRENGTH = { high: 0.6, medium: 0.35, low: 0.15 }
export const CAP = 99
export const BANDS = [
  { level: 'ok', label: 'No scored issues', from: 0, to: 14 },
  { level: 'low', label: 'Low', from: 15, to: 34 },
  { level: 'medium', label: 'Medium', from: 35, to: 59 },
  { level: 'high', label: 'High', from: 60, to: 100 },
]
/** What each level means, taken from the review instructions the AI follows. */
export const MEANING = {
  high: 'Material exposure: this wording could cost you significantly if it applies.',
  medium: 'A meaningful imbalance or unclear wording worth negotiating.',
  low: 'A minor point to clarify before signing.',
}
const RISK_ORDER = { high: 0, medium: 1, low: 2 }

export const LEGACY = { version: 'evidence-v3', weights: { high: 70, medium: 40, low: 20 }, shares: [1, 0.2, 0.1, 0.05], cap: 95 }

export const bandFor = score => BANDS.find(band => score >= band.from && score <= band.to) || BANDS[0]

// Python's round(): halves go to the even number (94.5 -> 94), unlike Math.round.
export function roundHalfEven(value) {
  const floor = Math.floor(value)
  const rest = value - floor
  if (rest > 0.5) return floor + 1
  if (rest < 0.5) return floor
  return floor % 2 === 0 ? floor : floor + 1
}

const strongestFirst = flags =>
  flags
    .map((flag, index) => ({ flag, index }))
    .sort((a, b) => RISK_ORDER[a.flag.risk] - RISK_ORDER[b.flag.risk] || a.index - b.index)
    .map(({ flag }) => flag)

/** v4 score from a list of findings, in the backend's order and rounding. */
export function scoreOf(flags) {
  const shares = flags
    .map(flag => STRENGTH[flag.risk] || 0)
    .filter(Boolean)
    .sort((a, b) => b - a)
  if (!shares.length) return 0
  let room = 100
  for (const share of shares) room -= room * share
  return Math.min(CAP, roundHalfEven(100 - room))
}

/** The pre-v4 score, kept so older reports can still be explained. */
export function legacyScoreOf(flags) {
  const weights = flags
    .map(flag => LEGACY.weights[flag.risk] || 0)
    .filter(Boolean)
    .sort((a, b) => b - a)
  if (!weights.length) return 0
  let extra = 0
  for (let i = 1; i < Math.min(weights.length, LEGACY.shares.length); i++) extra += weights[i] * LEGACY.shares[i]
  return Math.min(LEGACY.cap, roundHalfEven(weights[0] + extra))
}

/**
 * The findings behind a score, strongest first, with what each one adds.
 * method is 'v4', 'v3' or 'unknown'; matches is false when the saved score cannot be
 * rebuilt from the findings, so the page lists them without claiming the arithmetic.
 */
export function explainScore(analysis) {
  const scored = strongestFirst((analysis.flags || []).filter(flag => STRENGTH[flag.risk]))
  const version = analysis.review?.scoring_version || analysis.scoring_version
  const score = analysis.risk_score ?? scoreOf(scored)

  // Reports saved without a version are matched against each method's arithmetic.
  let method = 'unknown'
  if (version === VERSION) method = 'v4'
  else if (version === LEGACY.version) method = 'v3'
  else if (!version && scoreOf(scored) === score) method = 'v4'
  else if (!version && legacyScoreOf(scored) === score) method = 'v3'

  let parts
  if (method === 'v3') {
    parts = scored.map((flag, index) => {
      const share = LEGACY.shares[index] ?? 0
      const weight = LEGACY.weights[flag.risk]
      return { flag, share, points: weight * share, before: null, after: null }
    })
  } else {
    let room = 100
    parts = scored.map(flag => {
      const share = STRENGTH[flag.risk]
      const before = 100 - room
      const points = room * share
      room -= points
      return { flag, share, points, before, after: 100 - room }
    })
  }
  const total = method === 'v3' ? legacyScoreOf(scored) : scoreOf(scored)
  const rest = scored.slice(1)
  return {
    score,
    band: bandFor(score),
    method,
    parts,
    matches: method !== 'unknown' && total === score,
    strongest: scored[0] || null,
    withoutStrongest: method === 'v3' ? legacyScoreOf(rest) : scoreOf(rest),
  }
}
