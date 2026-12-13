import test from 'node:test'
import assert from 'node:assert/strict'
import { markedRows } from '../src/pages/results/markedRows.js'

const text = 'TITLE\n\nFirst clause 😀 here.\n\n\nSecond clause ends'

test('splits the agreement into paragraphs and places each finding in its own', () => {
  const start = Array.from(text).join('').indexOf('Second')
  const flag = { id: 'a', risk: 'high', evidence: { start: Array.from(text.slice(0, start)).length, end: Array.from(text).length } }
  const rows = markedRows(text, [flag])
  assert.equal(rows.length, 3)
  assert.deepEqual(rows.map(r => r.flags.length), [0, 0, 1])
  assert.equal(rows[2].paragraph.points.join(''), 'Second clause ends')
})

test('a finding the text cannot place gets a row of its own wording', () => {
  const rows = markedRows(null, [{ id: 'b', risk: 'low', text: 'Late fee of 10%' }])
  assert.equal(rows.length, 1)
  assert.equal(rows[0].paragraph.points.join(''), 'Late fee of 10%')
})
