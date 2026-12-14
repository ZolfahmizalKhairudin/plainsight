import { test } from 'node:test'
import assert from 'node:assert/strict'
import { firstPage } from '../src/routes/firstPage.js'

test('home shows the landing page to guests and the member home to members', () => {
  assert.equal(firstPage('/', false), 'Landing')
  assert.equal(firstPage('/', true), 'MemberHome')
})

test('sign-in pages send members home and private pages send guests to sign in', () => {
  assert.equal(firstPage('/login', false), 'Login')
  assert.equal(firstPage('/login', true), 'MemberHome')
  assert.equal(firstPage('/signup', false), 'Signup')
  assert.equal(firstPage('/results', false), 'Login')
  assert.equal(firstPage('/admin/users/3/edit', false), 'Login')
})

test('open pages load for everyone', () => {
  for (const signedIn of [true, false]) {
    assert.equal(firstPage('/forgot-password', signedIn), 'ForgotPassword')
    assert.equal(firstPage('/verify-email-change', signedIn), 'VerifyEmailChange')
    assert.equal(firstPage('/privacy', signedIn), 'Privacy')
    assert.equal(firstPage('/terms', signedIn), 'Terms')
  }
})

test('every member route maps to its page', () => {
  const routes = {
    '/analyse': 'Analyse',
    '/compare': 'Compare',
    '/results': 'Results',
    '/results/42': 'ResultDetail',
    '/results/42/chat': 'ContractChat',
    '/agreements': 'CreateAgreement',
    '/editor': 'DocumentEditor',
    '/profile': 'Profile',
    '/settings': 'Settings',
    '/admin': 'AdminDashboard',
    '/admin/users': 'AdminUsers',
    '/admin/users/7/edit': 'AdminEditUser',
    '/admin/analyses': 'AdminAnalyses',
    '/admin/agreements': 'SavedAgreements',
    '/admin/documents': 'AdminDocuments',
  }
  for (const [path, page] of Object.entries(routes)) assert.equal(firstPage(path, true), page, path)
})

test('trailing slashes are ignored and unknown paths load nothing early', () => {
  assert.equal(firstPage('/results/', true), 'Results')
  assert.equal(firstPage('/nowhere', true), null)
  assert.equal(firstPage('/results/1/2/3', true), null)
})
