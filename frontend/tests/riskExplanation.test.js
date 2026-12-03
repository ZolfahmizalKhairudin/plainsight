import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bandFor, explainScore, legacyScoreOf, roundHalfEven, scoreOf, v4ScoreOf } from '../src/services/riskExplanation.js'

const flag = (risk, title = risk) => ({ id: title, title, risk })
const many = (risk, n) => Array.from({ length: n }, (_, i) => flag(risk, `${risk}${i}`))
const v5 = (flags, risk_score) => ({ flags, risk_score, review: { scoring_version: 'evidence-v5' } })
const v4 = (flags, risk_score) => ({ flags, risk_score, review: { scoring_version: 'evidence-v4' } })

// Expected values come from backend/services/risk_scoring.py aggregate() (evidence-v5);
// the same cases are pinned in backend/tests/test_precision.py.
test('v5: shares of the remaining room, stopped at the strongest finding’s band', () => {
  assert.equal(scoreOf([]), 0)
  assert.equal(scoreOf([flag('low')]), 15)
  assert.equal(scoreOf([flag('medium')]), 35)
  assert.equal(scoreOf([flag('high')]), 60)
  assert.equal(scoreOf([flag('medium'), flag('medium')]), 58)
  assert.equal(scoreOf(many('medium', 3)), 59)
  assert.equal(scoreOf([flag('medium'), flag('medium'), flag('low')]), 59)
  assert.equal(scoreOf([flag('medium'), ...many('low', 4)]), 59)
  assert.equal(scoreOf(many('low', 3)), 34)
  assert.equal(scoreOf(many('low', 7)), 34)
  assert.equal(scoreOf([flag('low'), flag('high'), flag('medium')]), 78)
  assert.equal(scoreOf([flag('high'), flag('medium'), flag('medium')]), 83)
  assert.equal(scoreOf([flag('high'), flag('ok')]), 60)
  assert.equal(scoreOf(many('high', 8)), 99)
})

test('the overall level is never higher than the most serious finding', () => {
  for (const risk of ['low', 'medium', 'high']) {
    for (let n = 1; n <= 12; n++) assert.equal(bandFor(scoreOf(many(risk, n))).level, risk, `${n} × ${risk}`)
  }
})

test('the earlier methods are still available for older reports', () => {
  assert.equal(v4ScoreOf(many('medium', 3)), 73)
  assert.equal(v4ScoreOf(many('low', 7)), 68)
  assert.equal(legacyScoreOf([flag('high')]), 70)
  assert.equal(legacyScoreOf([flag('medium'), flag('high')]), 78)
})

test('rounding matches Python: halves go to the even number', () => {
  assert.equal(roundHalfEven(94.5), 94)
  assert.equal(roundHalfEven(93.5), 94)
  assert.equal(roundHalfEven(54.4), 54)
  assert.equal(roundHalfEven(54.6), 55)
})

test('the bands match the backend thresholds', () => {
  assert.equal(bandFor(0).level, 'ok')
  assert.equal(bandFor(14).level, 'ok')
  assert.equal(bandFor(15).level, 'low')
  assert.equal(bandFor(35).level, 'medium')
  assert.equal(bandFor(59).level, 'medium')
  assert.equal(bandFor(60).level, 'high')
})

test('v5 explanation: strongest first, with each step of the running total', () => {
  const why = explainScore(v5([flag('medium', 'Deposit'), flag('ok', 'Fine'), flag('high', 'Liability')], 74))
  assert.equal(why.method, 'v5')
  assert.equal(why.matches, true)
  assert.equal(why.band.level, 'high')
  assert.equal(why.ceiling, null)
  assert.deepEqual(
    why.parts.map(p => [p.flag.title, Math.round(p.before), Math.round(p.points), Math.round(p.after)]),
    [
      ['Liability', 0, 60, 60],
      ['Deposit', 60, 14, 74],
    ]
  )
  assert.equal(why.withoutStrongest, 35)
})

test('v5 explanation says when the ceiling stopped the score', () => {
  const why = explainScore(v5([flag('medium', 'A'), flag('medium', 'B'), flag('medium', 'C')], 59))
  assert.equal(why.matches, true)
  assert.equal(why.band.level, 'medium')
  assert.deepEqual(why.ceiling, { uncapped: 73, limit: 59 })
})

test('v4 reports keep their saved score and their own arithmetic', () => {
  const why = explainScore(v4([flag('medium', 'A'), flag('medium', 'B'), flag('medium', 'C')], 73))
  assert.equal(why.method, 'v4')
  assert.equal(why.matches, true)
  assert.equal(why.band.level, 'high')
  assert.equal(why.ceiling, null)
})

test('older reports keep the earlier arithmetic', () => {
  const tagged = explainScore({ risk_score: 78, flags: [flag('medium', 'Deposit'), flag('high', 'Termination')], review: { scoring_version: 'evidence-v3' } })
  assert.equal(tagged.method, 'v3')
  assert.equal(tagged.matches, true)
  assert.deepEqual(tagged.parts.map(p => p.points), [70, 8])
  // Without a version, a score that only fits the earlier method is read as v3.
  const untagged = explainScore({ risk_score: 70, flags: [flag('high')] })
  assert.equal(untagged.method, 'v3')
})

test('scores that fit no method are not claimed to add up', () => {
  const why = explainScore({ risk_score: 61, flags: [flag('medium')] })
  assert.equal(why.method, 'unknown')
  assert.equal(why.matches, false)
  assert.equal(why.band.level, 'high')
})
