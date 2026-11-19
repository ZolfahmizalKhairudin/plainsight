import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildCommands, filterCommands, isTyping, matchScore } from '../src/services/commands.js'

const sizes = [
  { id: 'default', label: 'Default' },
  { id: 'large', label: 'Large' },
]

test('guests see sign-in pages and no member or admin pages', () => {
  const titles = buildCommands({ user: null, theme: 'light', textSizes: sizes }).map(c => c.title)
  assert.ok(titles.includes('Sign in'))
  assert.ok(!titles.includes('History'))
  assert.ok(!titles.includes('Admin dashboard'))
  assert.ok(!titles.includes('Sign out'))
})

test('members see their pages and recent work; only admins see administration', () => {
  const recent = [{ id: 'recent:1', title: 'Lease.pdf', to: '/results/1' }]
  const member = buildCommands({ user: { is_admin: false }, theme: 'dark', textSizes: sizes, recent })
  assert.ok(member.some(c => c.title === 'History' && c.to === '/results'))
  assert.ok(member.some(c => c.title === 'Lease.pdf' && c.group === 'Recent work'))
  assert.ok(!member.some(c => c.group === 'Administration'))
  assert.equal(member.find(c => c.id === 'theme:dark').hint, 'Current')
  const admin = buildCommands({ user: { is_admin: true }, theme: 'dark', textSizes: sizes })
  assert.ok(admin.some(c => c.to === '/admin/users'))
})

test('matches rank prefix, then word start, then contains, then letters in order', () => {
  assert.ok(matchScore('History', 'his') > matchScore('Analyse a document', 'doc'))
  assert.ok(matchScore('Analyse a document', 'doc') > matchScore('Settings', 'tin'))
  assert.ok(matchScore('Settings', 'tin') > matchScore('Create an agreement', 'crag'))
  assert.ok(matchScore('Create an agreement', 'crag') > 0)
  assert.equal(matchScore('Profile', 'xyz'), 0)
})

test('filtering keeps every command for an empty query and puts the best match first', () => {
  const all = buildCommands({ user: { is_admin: false }, theme: 'light', textSizes: sizes })
  assert.equal(filterCommands(all, '  ').length, all.length)
  assert.equal(filterCommands(all, 'hist')[0].title, 'History')
  assert.equal(filterCommands(all, 'dark')[0].id, 'theme:dark')
  assert.deepEqual(filterCommands(all, 'qqqq'), [])
  // Loose letter matches count for titles, not for hint text.
  assert.ok(!filterCommands(all, 'shah').some(c => c.title === 'Compare versions'))
  assert.equal(filterCommands(all, 'zoom')[0].group, 'Preferences')
})

test('shortcuts ignore keys typed into fields', () => {
  assert.equal(isTyping({ tagName: 'INPUT' }), true)
  assert.equal(isTyping({ tagName: 'DIV', isContentEditable: true }), true)
  assert.equal(isTyping({ tagName: 'BUTTON' }), false)
  assert.equal(isTyping(null), false)
})
