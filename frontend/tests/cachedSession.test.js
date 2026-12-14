import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cachedSession } from '../src/services/cachedSession.js'

const NOW = 1_800_000_000
const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url')
const token = claims => `${b64({ alg: 'HS256' })}.${b64(claims)}.signature`
const user = JSON.stringify({ id: 7, name: 'Test User' })

test('a stored user with an unexpired token for the same account is shown straight away', () => {
  assert.deepEqual(cachedSession(token({ sub: '7', exp: NOW + 3600, session_exp: NOW + 7200 }), user, NOW), { id: 7, name: 'Test User' })
})

test('no cached session without a token or a stored user', () => {
  assert.equal(cachedSession(null, user, NOW), null)
  assert.equal(cachedSession(token({ sub: '7', exp: NOW + 3600 }), null, NOW), null)
})

test('an expired or nearly expired token must be checked with the server first', () => {
  assert.equal(cachedSession(token({ sub: '7', exp: NOW - 1 }), user, NOW), null)
  assert.equal(cachedSession(token({ sub: '7', exp: NOW + 10 }), user, NOW), null)
  assert.equal(cachedSession(token({ sub: '7', exp: NOW + 3600, session_exp: NOW - 1 }), user, NOW), null)
})

test('a token for another account, or malformed values, are never trusted', () => {
  assert.equal(cachedSession(token({ sub: '8', exp: NOW + 3600 }), user, NOW), null)
  assert.equal(cachedSession('not-a-jwt', user, NOW), null)
  assert.equal(cachedSession(token({ sub: '7', exp: NOW + 3600 }), '{broken', NOW), null)
  assert.equal(cachedSession(token({ sub: '7' }), user, NOW), null)
})
