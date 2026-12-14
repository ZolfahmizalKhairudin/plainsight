import test from 'node:test'
import assert from 'node:assert/strict'
import { inkfolkAvatarUrl } from '../src/services/inkfolkAvatar.js'

test('builds a still folk-style SVG seeded only by the user ID', () => {
  const url = new URL(inkfolkAvatarUrl(42, 96))
  assert.equal(url.origin, 'https://ink-folk.vercel.app')
  assert.equal(url.pathname, '/api/v1/folk/svg')
  assert.equal(url.searchParams.get('seed'), 'plainsight-42')
  assert.equal(url.searchParams.get('size'), '96')
  assert.equal(url.searchParams.get('shape'), 'square')
  assert.equal(url.searchParams.get('motion'), 'false')
})

test('the same user always gets the same avatar, different users different ones', () => {
  assert.equal(inkfolkAvatarUrl(7), inkfolkAvatarUrl(7))
  assert.notEqual(inkfolkAvatarUrl(7), inkfolkAvatarUrl(8))
})

test('keeps size inside the range Inkfolk accepts', () => {
  assert.equal(new URL(inkfolkAvatarUrl(1, 4)).searchParams.get('size'), '16')
  assert.equal(new URL(inkfolkAvatarUrl(1, 9000)).searchParams.get('size'), '2048')
  assert.equal(new URL(inkfolkAvatarUrl(1)).searchParams.get('size'), '128')
})

test('no user ID means no avatar URL, so initials show', () => {
  assert.equal(inkfolkAvatarUrl(undefined), null)
  assert.equal(inkfolkAvatarUrl(null), null)
})
