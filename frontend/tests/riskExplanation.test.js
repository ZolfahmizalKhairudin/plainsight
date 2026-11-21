import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bandFor, explainScore, legacyScoreOf, roundHalfEven, scoreOf } from '../src/services/riskExplanation.js'

const flag = (risk, title = risk) => ({ id: title, title, risk })
const v4 = (flags, risk_score) => ({ flags, risk_score, review: { scoring_version: 'evidence-v4' } })

// Expected values come from backend/services/risk_scoring.py aggregate() (evidence-v4);
// the same cases are pinned in backend/tests/test_precision.py.
test('v4: each finding takes a share of the room left below 100', () => {
  assert.equal(scoreOf([]), 0)
  assert.equal(scoreOf([flag('low')]), 15)
  assert.equal(scoreOf([flag('medium')]), 35)
  assert.equal(scoreOf([flag('high')]), 60)
  assert.equal(scoreOf([flag('medium'), flag('medium')]), 58)
  assert.equal(scoreOf([flag('medium'), flag('medium'), flag('medium')]), 73)
  assert.equal(scoreOf([flag('low'), flag('low'), flag('low')]), 39)
  assert.equal(scoreOf([flag('low'), flag('high'), flag('medium')]), 78)
  assert.equal(scoreOf([flag('high'), flag('high')]), 84)
  // Findings marked ok never count, and the score stops at 99.
  assert.equal(scoreOf([flag('high'), flag('ok')]), 60)
  assert.equal(scoreOf(Array.from({ length: 8 }, (_, i) => flag('high', `h${i}`))), 99)
})

test('one finding alone lands on its own band', () => {
  for (const risk of ['low', 'medium', 'high']) assert.equal(bandFor(scoreOf([flag(risk)])).level, risk)
})

test('the earlier method is still available for older reports', () => {
  assert.equal(legacyScoreOf([flag('high')]), 70)
  assert.equal(legacyScoreOf([flag('medium'), flag('high')]), 78)
  assert.equal(legacyScoreOf([flag('high'), flag('high'), flag('high'), flag('high')]), 94)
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

test('v4 explanation: strongest first, with each step of the running total', () => {
  const why = explainScore(v4([flag('medium', 'Deposit'), flag('ok', 'Fine'), flag('high', 'Liability')], 74))
  assert.equal(why.method, 'v4')
  assert.equal(why.matches, true)
  assert.equal(why.band.level, 'high')
  assert.deepEqual(
    why.parts.map(p => [p.flag.title, Math.round(p.before), Math.round(p.points), Math.round(p.after)]),
    [
      ['Liability', 0, 60, 60],
      ['Deposit', 60, 14, 74],
    ]
  )
  assert.equal(why.strongest.title, 'Liability')
  assert.equal(why.withoutStrongest, 35)
})

test('v4 explanation: several mediums together can reach high', () => {
  const why = explainScore(v4([flag('medium', 'A'), flag('medium', 'B'), flag('medium', 'C')], 73))
  assert.equal(why.band.level, 'high')
  assert.equal(why.strongest.risk, 'medium')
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
