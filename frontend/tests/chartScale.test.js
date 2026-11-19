import { test } from 'node:test'
import assert from 'node:assert/strict'
import { niceScale, tickEvery } from '../src/services/chartScale.js'

test('axis ticks are clean whole numbers that cover the largest value', () => {
  assert.deepEqual(niceScale(0).ticks, [0, 1])
  assert.deepEqual(niceScale(3).ticks, [0, 1, 2, 3])
  assert.deepEqual(niceScale(7).ticks, [0, 2, 4, 6, 8])
  assert.deepEqual(niceScale(18).ticks, [0, 5, 10, 15, 20])
  assert.deepEqual(niceScale(230).ticks, [0, 100, 200, 300])
  for (const value of [1, 9, 41, 99, 1234]) {
    const { top, ticks } = niceScale(value)
    assert.ok(top >= value, `top ${top} covers ${value}`)
    assert.ok(ticks.length >= 2 && ticks.length <= 6, `${ticks.length} ticks for ${value}`)
    assert.ok(ticks.every(Number.isInteger))
  }
})

test('date labels are spaced so no more than the limit show', () => {
  assert.equal(tickEvery(7), 1)
  assert.equal(tickEvery(30), 4)
  assert.equal(tickEvery(90), 12)
  assert.equal(tickEvery(30, 4), 8)
})
