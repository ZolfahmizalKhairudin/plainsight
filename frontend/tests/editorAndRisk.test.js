import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import {
  characterCount,
  emptyDocument,
  fingerprint,
  recoveryFor,
  blank,
} from '../src/pages/document-editor/editorDocument.js'
import { riskColors, riskLevel } from '../src/services/riskPresentation.js'

const store = new Map()
globalThis.sessionStorage = {
  getItem: key => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
}
beforeEach(() => store.clear())

const backup = (document, extra = {}) =>
  store.set(
    'plainsight.editor.7',
    JSON.stringify({ owner: 7, at: Date.now(), saved: blank, document: { ...emptyDocument(), ...document }, ...extra })
  )

test('character counts treat emoji as one character', () => {
  assert.equal(characterCount('abc'), 3)
  assert.equal(characterCount('👍🏽'), 2)
  assert.equal(characterCount('🙂'), 1)
})

test('only the title and text decide whether a document changed', () => {
  const doc = { ...emptyDocument(), title: 'Lease', text: 'Body' }
  assert.equal(fingerprint(doc), fingerprint({ ...doc, source_name: 'Other', warnings: ['x'] }))
  assert.notEqual(fingerprint(doc), fingerprint({ ...doc, text: 'Changed' }))
  assert.equal(fingerprint(emptyDocument()), blank)
})

test('a recent, valid backup for this user is recovered', () => {
  backup({ title: 'Draft', text: 'Unsaved words' })
  const item = recoveryFor(7, new URLSearchParams())
  assert.equal(item.document.text, 'Unsaved words')
})

test('backups are ignored when they are old, for someone else, or for another document', () => {
  backup({ text: 'x' }, { at: Date.now() - 8 * 86400000 })
  assert.equal(recoveryFor(7, new URLSearchParams()), null)
  backup({ text: 'x' }, { owner: 8 })
  assert.equal(recoveryFor(7, new URLSearchParams()), null)
  backup({ id: 3, revision: 1, text: 'x' })
  assert.equal(recoveryFor(7, new URLSearchParams('document=4')), null)
  assert.ok(recoveryFor(7, new URLSearchParams('document=3')))
  assert.equal(recoveryFor(7, new URLSearchParams('analysis=1')), null)
})

test('damaged or oversized backups are ignored rather than crashing', () => {
  store.set('plainsight.editor.7', '{not json')
  assert.equal(recoveryFor(7, new URLSearchParams()), null)
  backup({ text: 'x'.repeat(100001) })
  assert.equal(recoveryFor(7, new URLSearchParams()), null)
  backup({ id: -1, revision: 1 })
  assert.equal(recoveryFor(7, new URLSearchParams()), null)
  backup({ warnings: [1] })
  assert.equal(recoveryFor(7, new URLSearchParams()), null)
})

test('risk levels are read from the level or the label', () => {
  assert.equal(riskLevel('high'), 'high')
  assert.equal(riskLevel(null, 'MEDIUM RISK'), 'medium')
  assert.equal(riskLevel('ok'), 'ok')
  assert.equal(riskLevel(null, 'No scored issues'), 'ok')
  assert.equal(riskLevel('weird'), 'unknown')
  assert.deepEqual(riskColors('low'), {
    text: 'var(--risk-low-ink)',
    bg: 'var(--risk-low-soft)',
    border: 'var(--risk-low-edge)',
    left: 'var(--risk-low-ink)',
  })
})
