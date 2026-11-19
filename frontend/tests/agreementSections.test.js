import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  insertBeforeSignatures,
  isSignatureSection,
  moveAgreementSection,
  normalizeAgreement,
  sectionTitle,
} from '../src/services/agreementSections.js'
import { textOf } from '../src/pages/create-agreement/draftText.js'

const section = heading => ({ heading, body: heading + ' body' })

test('section titles lose their numbering but keep the words', () => {
  assert.equal(sectionTitle('1. Payment'), 'Payment')
  assert.equal(sectionTitle('Clause 4.2: Termination'), 'Termination')
  assert.equal(sectionTitle('Seksyen 3 Bayaran'), 'Bayaran')
  assert.equal(sectionTitle('2 Deposit', 1), 'Deposit')
  // A bare number only goes when it matches the section's position.
  assert.equal(sectionTitle('30 Days Notice', 0), '30 Days Notice')
  assert.equal(sectionTitle('  Governing Law  '), 'Governing Law')
})

test('normalising an agreement cleans every heading', () => {
  const doc = normalizeAgreement({ title: 'Lease', sections: [section('1. Parties'), section('2. Rent')] })
  assert.deepEqual(
    doc.sections.map(s => s.heading),
    ['Parties', 'Rent']
  )
  assert.equal(doc.title, 'Lease')
})

test('signature sections are recognised in English and Malay', () => {
  assert.ok(isSignatureSection(section('Signatures')))
  assert.ok(isSignatureSection(section('5. Tandatangan')))
  assert.ok(!isSignatureSection(section('Payment')))
})

test('new clauses go before the signatures, next to related clauses when asked', () => {
  const sections = [section('Parties'), section('Rent'), section('Termination'), section('Signatures')]
  const plain = insertBeforeSignatures(sections, section('Notices'))
  assert.deepEqual(
    plain.map(s => s.heading),
    ['Parties', 'Rent', 'Termination', 'Notices', 'Signatures']
  )
  const related = insertBeforeSignatures(sections, section('Deposit'), true)
  assert.deepEqual(
    related.map(s => s.heading),
    ['Parties', 'Rent', 'Deposit', 'Termination', 'Signatures']
  )
})

test('a clause left after the signatures is moved back before them', () => {
  const broken = [section('Parties'), section('Signatures'), section('Late Fees')]
  const fixed = insertBeforeSignatures(broken, section('Notices'))
  assert.deepEqual(
    fixed.map(s => s.heading),
    ['Parties', 'Late Fees', 'Notices', 'Signatures']
  )
})

test('moving a section reorders without losing anything; bad moves change nothing', () => {
  const sections = [section('A'), section('B'), section('C')]
  assert.deepEqual(
    moveAgreementSection(sections, 0, 2).map(s => s.heading),
    ['B', 'C', 'A']
  )
  for (const [from, to] of [
    [0, 0],
    [-1, 1],
    [0, 3],
    [1.5, 0],
  ])
    assert.equal(moveAgreementSection(sections, from, to), sections)
})

test('the plain-text draft numbers sections and labels review notes', () => {
  const text = textOf({
    title: 'Tenancy Agreement',
    sections: [section('1. Parties'), section('Rent')],
    missing_details: ['Landlord address'],
    quality: { ai_review: 'stale', issues: [{ level: 'warning', title: 'No deposit', detail: 'Add a deposit.' }] },
  })
  assert.match(
    text,
    /^Tenancy Agreement\n\nDRAFT — FOR REVIEW\n\n1\. Parties\n\n1\. Parties body\n\n2\. Rent\n\nRent body/
  )
  assert.match(text, /DETAILS TO COMPLETE — REVIEW NOTES\n\nLandlord address/)
  assert.match(text, /The wording changed after the last review/)
  assert.match(text, /WARNING: No deposit\n\nAdd a deposit\./)
  assert.ok(text.endsWith('It is not a signed or legally approved agreement.\n'))
})
