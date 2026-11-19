import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bandFor, explainScore, roundHalfEven, scoreOf } from '../src/services/riskExplanation.js'

const flag = (risk, title = risk) => ({ id: title, title, risk })

// Expected values come from backend/services/risk_scoring.py aggregate().
test('scores follow the backend rules: strongest finding, then 20%, 10% and 5%', () => {
  assert.equal(scoreOf([]), 0)
  assert.equal(scoreOf([flag('high')]), 70)
  assert.equal(scoreOf([flag('medium'), flag('high')]), 78)
  assert.equal(scoreOf([flag('medium'), flag('medium'), flag('medium'), flag('medium')]), 54)
  // A fifth finding adds nothing, and findings marked ok never count.
  assert.equal(scoreOf([flag('medium'), flag('medium'), flag('medium'), flag('medium'), flag('high'), flag('ok')]), 84)
  assert.equal(scoreOf([flag('high'), flag('high'), flag('high'), flag('high')]), 94)
  assert.equal(scoreOf([flag('high'), flag('high'), flag('high')]), 91)
  assert.equal(scoreOf([flag('low'), flag('low'), flag('low'), flag('low')]), 27)
  assert.equal(scoreOf([flag('high'), flag('low'), flag('low'), flag('low')]), 77)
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

test('the explanation lists findings strongest first with their points', () => {
  const analysis = { risk_score: 54, flags: [flag('medium', 'A'), flag('ok', 'Fine'), flag('medium', 'B'), flag('medium', 'C'), flag('medium', 'D')] }
  const why = explainScore(analysis)
  assert.equal(why.band.label, 'Medium')
  assert.equal(why.matches, true)
  assert.deepEqual(why.parts.map(p => [p.flag.title, p.points]), [['A', 40], ['B', 8], ['C', 4], ['D', 2]])
  assert.equal(why.withoutStrongest, 52)
})

test('a high finding is listed first even when it appears later', () => {
  const why = explainScore({ risk_score: 78, flags: [flag('medium', 'Deposit'), flag('high', 'Termination')] })
  assert.equal(why.parts[0].flag.title, 'Termination')
  assert.equal(why.parts[0].points, 70)
  assert.equal(why.withoutStrongest, 40)
})

test('scores saved by an older method are not claimed to add up', () => {
  const why = explainScore({ risk_score: 61, flags: [flag('medium')] })
  assert.equal(why.matches, false)
  assert.equal(why.band.level, 'high')
})

