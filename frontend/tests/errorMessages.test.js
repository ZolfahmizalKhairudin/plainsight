import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TROUBLE, connectionMessage, getErrorMessage } from '../src/services/errorMessages.js'

const offline = value => Object.defineProperty(globalThis, 'navigator', { value: { onLine: !value }, configurable: true })
const noAnswer = (code) => ({ request: {}, code })

test('no answer: offline, slow or unreachable, never "server" or "backend"', () => {
  offline(true)
  assert.equal(getErrorMessage(noAnswer()), 'You’re offline. Check your internet connection and try again.')
  offline(false)
  assert.match(getErrorMessage(noAnswer('ECONNABORTED')), /taking longer than usual/)
  assert.equal(getErrorMessage(noAnswer()), connectionMessage())
  for (const message of [connectionMessage(), connectionMessage(true), TROUBLE]) assert.doesNotMatch(message, /server|backend/i)
})

test('a server failure without its own message reads as temporary trouble', () => {
  assert.equal(getErrorMessage({ response: { status: 502, data: '<html>Bad gateway</html>' } }), TROUBLE)
  assert.equal(getErrorMessage({ response: { status: 400, data: {} } }, 'Fallback'), 'Fallback')
  assert.equal(getErrorMessage({ response: { status: 503, data: { detail: 'Email isn’t available right now.' } } }), 'Email isn’t available right now.')
})

test('form errors name the field in words', () => {
  const error = { response: { status: 422, data: { detail: [{ loc: ['body', 'start_date'], msg: 'Value error, Use a real date' }, { loc: ['body', 'parties', 0, 'name'], msg: 'Field required' }] } } }
  assert.equal(getErrorMessage(error), 'Start date: Use a real date; Name: Field required')
})
