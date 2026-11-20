import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PAGE_SKELETONS, skeletonFor } from '../src/routes/skeletonLayout.js'
import { firstPage } from '../src/routes/firstPage.js'

test('every page the router can load has a skeleton shape', () => {
  const paths = ['/', '/login', '/signup', '/forgot-password', '/verify-email-change', '/analyse', '/compare', '/results',
    '/results/7', '/results/7/chat', '/agreements', '/editor', '/profile', '/settings', '/admin', '/admin/users',
    '/admin/analyses', '/admin/agreements', '/admin/documents', '/admin/users/3/edit']
  for (const path of paths)
    for (const signedIn of [true, false]) {
      const page = firstPage(path, signedIn)
      if (page) assert.ok(PAGE_SKELETONS[page], `${page} (${path}) has no skeleton`)
    }
})

test('pages load into an outline of themselves', () => {
  assert.deepEqual(skeletonFor('/results/7', true), { layout: 'report', admin: false })
  assert.deepEqual(skeletonFor('/results/7/chat', true), { layout: 'chat', admin: false })
  assert.deepEqual(skeletonFor('/', true), { layout: 'home', admin: false })
  assert.deepEqual(skeletonFor('/', false), { layout: 'landing', admin: false })
  assert.deepEqual(skeletonFor('/settings', false), { layout: 'auth', admin: false })
})

test('admin pages keep the console frame while they load', () => {
  assert.deepEqual(skeletonFor('/admin', true), { layout: 'dashboard', admin: true })
  assert.deepEqual(skeletonFor('/admin/documents/', true), { layout: 'table', admin: true })
  assert.deepEqual(skeletonFor('/admin/users/3/edit', true), { layout: 'fields', admin: true })
})

test('unknown addresses fall back to a plain list', () => {
  assert.deepEqual(skeletonFor('/nowhere', true), { layout: 'rows', admin: false })
})
