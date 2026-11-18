import PressButton from './PressButton'
import { useEffect, useState } from 'react'
import api from '../services/api'
import './UsernameInput.css'

const validUsername = value => /^[a-z0-9_]{3,30}$/.test(value)
const hint = '3–30 lowercase letters, numbers or underscores.'

export default function UsernameInput({ id, value = '', onChange, currentUsername = '', disabled = false, ...props }) {
  const [result, setResult] = useState(null)
  const [retry, setRetry] = useState(0)
  const current = currentUsername.toLowerCase()
  const valid = validUsername(value)
  const own = valid && value === current
  const status = !value
    ? 'empty'
    : !valid
      ? 'invalid'
      : own
        ? 'current'
        : result?.value === value
          ? result.status
          : 'checking'
  useEffect(() => {
    if (!value || !valid || own || disabled) return
    const controller = new AbortController()
    let active = true
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get('/auth/username-availability', {
          params: { username: value },
          signal: controller.signal,
          timeout: 12000,
        })
        if (!active) return
        if (data.username !== value || typeof data.available !== 'boolean' || data.valid !== true)
          throw new Error('Invalid availability response')
        setResult({ value, status: data.available ? 'available' : 'taken' })
      } catch (error) {
        if (active && !controller.signal.aborted) setResult({ value, status: 'error' })
      }
    }, 450)
    return () => {
      active = false
      clearTimeout(timer)
      controller.abort()
    }
  }, [value, valid, own, disabled, retry])
  const yes = status === 'available' || status === 'current'
  const no = status === 'taken' || status === 'invalid'
  const label =
    status === 'available'
      ? 'Username available'
      : status === 'current'
        ? 'Your current username'
        : status === 'taken'
          ? 'Username already taken'
          : status === 'invalid'
            ? hint
            : status === 'checking'
              ? 'Checking availability…'
              : status === 'error'
                ? 'Could not check availability.'
                : hint
  function tryAgain() {
    setResult(null)
    setRetry(n => n + 1)
  }
  return (
    <>
      <div className={`username-field${yes ? ' username-field--available' : no ? ' username-field--unavailable' : ''}`}>
        <input
          {...props}
          id={id}
          className="input"
          type="text"
          maxLength={30}
          minLength={3}
          pattern="[a-z0-9_]{3,30}"
          autoCapitalize="none"
          spellCheck={false}
          autoComplete="username"
          value={value}
          onChange={e => {
            setResult(null)
            onChange(e)
          }}
          disabled={disabled}
          aria-invalid={no || undefined}
          aria-describedby={`${id}-availability`}
        />
        <span className="username-field__icon" aria-hidden="true">
          {yes ? (
            <svg
              viewBox="0 0 24 24"
              width="19"
              height="19"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m5 12 4 4L19 6" />
            </svg>
          ) : no ? (
            <svg
              viewBox="0 0 24 24"
              width="19"
              height="19"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            >
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          ) : status === 'checking' && !disabled ? (
            <span className="username-field__spinner" />
          ) : null}
        </span>
      </div>
      <p
        id={`${id}-availability`}
        className={`form-hint username-feedback${yes ? ' username-feedback--available' : no ? ' username-feedback--unavailable' : ''}`}
        role="status"
        aria-live="polite"
      >
        {label}
        {status === 'error' && (
          <>
            {' '}
            <PressButton className="username-feedback__retry" type="button" onClick={tryAgain} disabled={disabled}>
              Retry
            </PressButton>
          </>
        )}
      </p>
    </>
  )
}
