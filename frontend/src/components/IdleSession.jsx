import PressButton from './PressButton'
import { useEffect, useRef, useState } from 'react'
import api from '../services/api'
import './IdleSession.css'

function expires(token) {
  try {
    return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000
  } catch {
    return 0
  }
}
export default function IdleSession({ logout, onSignOut }) {
  const dialog = useRef(null)
  const [seconds, setSeconds] = useState(1800)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const warn = useRef(false)
  const renew = useRef(null)
  useEffect(() => {
    let alive = true,
      pending = false,
      lastSent = 0,
      trailing
    const finish = () => {
      if (alive) logout()
    }
    const check = () => {
      const remaining = Math.ceil((expires(localStorage.getItem('token') || '') - Date.now()) / 1000)
      if (remaining <= 0) {
        finish()
        return
      }
      warn.current = remaining <= 60
      // The countdown is only shown in the last minute. Holding the value at 61 before then
      // keeps the once-a-second check from re-rendering anything.
      setSeconds(Math.min(remaining, 61))
    }
    const heartbeat = async () => {
      if (pending) return false
      const token = localStorage.getItem('token')
      if (!token || expires(token) <= Date.now()) {
        finish()
        return false
      }
      pending = true
      lastSent = Date.now()
      try {
        const result = await api.get('/auth/me', { headers: { 'X-User-Activity': '1' } })
        if (!alive || localStorage.getItem('token') !== token) return false
        const next = result.headers['x-session-token']
        if (!next) throw new Error('No session renewal received')
        localStorage.setItem('token', next)
        setError('')
        check()
        return true
      } catch {
        if (alive) setError('Could not extend your session. Check your connection and try again.')
        return false
      } finally {
        pending = false
      }
    }
    renew.current = heartbeat
    const activity = e => {
      if (!e.isTrusted || warn.current || document.visibilityState !== 'visible') return
      if (Date.now() - lastSent >= 15000) {
        heartbeat()
        return
      }
      clearTimeout(trailing)
      trailing = setTimeout(() => {
        if (!warn.current) heartbeat()
      }, 15000)
    }
    const wake = () => check()
    const storage = e => {
      if (e.key === 'token') check()
    }
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart']
    events.forEach(name => window.addEventListener(name, activity, { passive: true, capture: true }))
    window.addEventListener('storage', storage)
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('focus', wake)
    check()
    const interval = setInterval(check, 1000)
    return () => {
      alive = false
      clearInterval(interval)
      clearTimeout(trailing)
      events.forEach(name => window.removeEventListener(name, activity, true))
      window.removeEventListener('storage', storage)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('focus', wake)
    }
  }, [logout])
  const warning = seconds <= 60
  useEffect(() => {
    const el = dialog.current
    if (warning && !el.open) el.showModal()
    if (!warning && el.open) el.close()
  }, [warning])
  return (
    <dialog className="idle-dialog" ref={dialog} aria-labelledby="idle-title" onCancel={e => e.preventDefault()}>
      <h2 className="idle-dialog__title" id="idle-title">
        Your session is ending
      </h2>
      <p>You’ll be signed out in {seconds} seconds. Stay signed in to continue and save your draft.</p>
      {error && <p role="alert">{error}</p>}
      <div className="idle-dialog__actions">
        <PressButton
          className="btn btn--primary"
          disabled={busy}
          autoFocus
          onClick={async () => {
            setBusy(true)
            await renew.current?.()
            setBusy(false)
          }}
        >
          {busy ? 'Connecting…' : 'Stay signed in'}
        </PressButton>
        <PressButton className="btn btn--ghost" onClick={onSignOut}>
          Sign out
        </PressButton>
      </div>
    </dialog>
  )
}
