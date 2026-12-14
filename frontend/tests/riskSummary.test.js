import { test } from 'node:test'
import assert from 'node:assert/strict'
import { summarizeRisk } from '../src/services/riskSummary.js'

const flag = (risk, category = 'liability', title = `${risk}-${category}`) => ({ id: title, title, risk, category })
const report = (flags, categories = { liability: 0, payment: 0, ip: 0, confidentiality: 0, termination: 0 }) => ({ flags, categories })

test('the overall level is the most serious finding, with counts per level', () => {
  const s = summarizeRisk(report([flag('low'), flag('high', 'payment'), flag('medium'), flag('high', 'ip', 'second high')]))
  assert.equal(s.level, 'high')
  assert.deepEqual(s.counts, { high: 2, medium: 1, low: 1 })
  assert.equal(s.total, 4)
  assert.deepEqual(s.top.map(f => f.title), ['high-payment', 'second high'])
})

test('many minor findings stay low, and no findings means no scored issues', () => {
  assert.equal(summarizeRisk(report([flag('low'), flag('low', 'payment'), flag('low', 'ip')])).level, 'low')
  const none = summarizeRisk(report([]))
  assert.equal(none.level, 'ok')
  assert.equal(none.total, 0)
  assert.deepEqual(none.top, [])
})

test('questions and unknown ratings are not counted', () => {
  const s = summarizeRisk(report([flag('ok'), flag('question'), flag('medium')]))
  assert.equal(s.level, 'medium')
  assert.equal(s.total, 1)
})

test('every category is listed in report order with its own level and count', () => {
  const s = summarizeRisk(report([flag('medium', 'payment'), flag('high', 'payment', 'p2'), flag('low', 'termination')]))
  assert.deepEqual(s.categories, [
    { category: 'liability', level: 'ok', count: 0 },
    { category: 'payment', level: 'high', count: 2 },
    { category: 'ip', level: 'ok', count: 0 },
    { category: 'confidentiality', level: 'ok', count: 0 },
    { category: 'termination', level: 'low', count: 1 },
  ])
})

test('a report without a categories map still lists the categories its findings use', () => {
  const s = summarizeRisk({ flags: [flag('medium', 'payment')] })
  assert.deepEqual(s.categories, [{ category: 'payment', level: 'medium', count: 1 }])
})
