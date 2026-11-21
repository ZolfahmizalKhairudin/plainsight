import test from 'node:test'
import assert from 'node:assert/strict'
import { addNotice, createNotice, MAX_NOTICES } from '../src/services/notify.js'

test('createNotice keeps known tones and gives errors more time', () => {
  assert.equal(createNotice('Saved.').tone, 'success')
  assert.equal(createNotice('Oops', 'error').duration > createNotice('Saved.').duration, true)
  assert.equal(createNotice('Hm', 'weird').tone, 'info')
})

test('addNotice drops repeats and keeps the newest few', () => {
  let list = []
  for (let i = 0; i < MAX_NOTICES + 2; i++) list = addNotice(list, createNotice(`Item ${i}`))
  assert.equal(list.length, MAX_NOTICES)
  assert.equal(list.at(-1).message, `Item ${MAX_NOTICES + 1}`)
  list = addNotice(list, createNotice(`Item ${MAX_NOTICES + 1}`))
  assert.equal(list.filter(n => n.message === `Item ${MAX_NOTICES + 1}`).length, 1)
})
