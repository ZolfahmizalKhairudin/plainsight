import { test } from 'node:test'
import assert from 'node:assert/strict'
import { keyOf, placeholdersIn, reviewChecklist } from '../src/pages/create-agreement/reviewChecklist.js'

const draft = {
  sections: [
    { heading: 'Parties', body: 'Between [PARTY ONE NAME] and [PARTY TWO NAME].' },
    { heading: 'Goods', body: 'Sony XM5, RM650, cash on delivery.' },
    { heading: 'Signatures', body: '[PARTY ONE NAME] signs on [START DATE].' },
  ],
  missing_details: ['Party One Name', 'Party Two Name', 'Start Date', 'Specific COD meeting location and time', 'Start Date'],
  quality: {
    issues: [
      { code: 'placeholders', level: 'review', title: 'Complete named placeholders', detail: '[PARTY ONE NAME]' },
      { code: 'x', level: 'error', title: 'Price differs from brief', detail: '…' },
      { code: 'y', level: 'review', title: 'Review acceptance / returns', detail: '…' },
      { code: 'z', level: 'info', title: 'Confirm payment', detail: 'RM650' },
    ],
  },
}

test('keyOf treats bracketed, spaced and underscored names alike', () => {
  assert.equal(keyOf('[PARTY ONE NAME]'), keyOf('Party One Name'))
  assert.equal(keyOf('party_one_name'), 'party one name')
})

test('each placeholder is listed once with every section that uses it', () => {
  const blanks = placeholdersIn(draft.sections)
  assert.deepEqual(
    blanks.map(b => [b.label, b.sections]),
    [
      ['[PARTY ONE NAME]', [0, 2]],
      ['[PARTY TWO NAME]', [0]],
      ['[START DATE]', [2]],
    ]
  )
})

test('notes already covered by a placeholder are not repeated, and issues are grouped', () => {
  const list = reviewChecklist(draft)
  assert.deepEqual(list.undecided, ['Specific COD meeting location and time'])
  assert.equal(list.groups.error.length, 1)
  assert.equal(list.groups.review.length, 1) // the generic placeholder check is folded into the blanks
  assert.equal(list.groups.info.length, 1)
  assert.equal(list.open, 1 + 1 + 3 + 1)
})

test('an empty draft has nothing open', () => {
  assert.equal(reviewChecklist({ sections: [], missing_details: [] }).open, 0)
})
