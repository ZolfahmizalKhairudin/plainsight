import PressButton from '../components/PressButton'
import useSentFeedback from '../services/useSentFeedback'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { getErrorMessage } from '../services/api'
import GmailLink from '../components/GmailLink'
import './AccountPages.css'

export default function VerifyEmailChange() {
  const { sent, markSent } = useSentFeedback()
  const [params, setParams] = useState(() => {
    const value = new URLSearchParams(window.location.hash.slice(1))
    return { challenge_id: value.get('id'), token: value.get('token'), step: value.get('step') }
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  useEffect(() => {
    const readLink = () => {
      if (!window.location.hash) return
      const value = new URLSearchParams(window.location.hash.slice(1))
      setParams({ challenge_id: value.get('id'), token: value.get('token'), step: value.get('step') })
      setMessage('')
      setError('')
      // Remove the link secret from the visible URL/history after it has been read.
      history.replaceState(history.state, '', window.location.pathname + window.location.search)
    }
    readLink()
    window.addEventListener('hashchange', readLink)
    return () => window.removeEventListener('hashchange', readLink)
  }, [])
  const valid = params.challenge_id && params.token && ['old', 'new'].includes(params.step)
  async function verify() {
    if (busy || !valid || message) return false
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post(`/auth/email-change/link/${params.step === 'old' ? 'approve' : 'confirm'}`, {
        challenge_id: params.challenge_id,
        token: params.token,
      })
      setMessage(data.message)
      if (params.step === 'old') markSent()
      window.dispatchEvent(new Event('profile:email-updated'))
      return true
    } catch (err) {
      setError(getErrorMessage(err, 'Could not verify this link'))
      return false
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="auth-page">
      <div className="card auth-card animate-fade-in">
        <div className="auth-card__header">
          <h1 className="auth-card__title">
            {message && params.step === 'old'
              ? 'Check your new email'
              : params.step === 'old'
                ? 'Approve email change'
                : 'Verify new email'}
          </h1>
          <p className="auth-card__sub">
            {message && params.step === 'old'
              ? 'Open your new inbox and follow the verification link to finish changing your address.'
              : message || 'Confirm below to continue your requested email change.'}
          </p>
        </div>
        {!valid && (
          <div className="alert alert--error" role="alert">
            This link is incomplete. Open the original verification email again.
          </div>
        )}
        {error && (
          <div className="alert alert--error" role="alert">
            {error}
          </div>
        )}
        {valid && !message && (
          <>
            <p className="verify-email__lead">
              Only continue if you requested this change in Plainsight. Links expire after 10 minutes.
            </p>
            <PressButton type="button" className="btn btn--primary btn--full" disabled={busy} onClick={verify}>
              {busy ? 'Verifying…' : params.step === 'old' ? 'Approve email change' : 'Verify new email'}
            </PressButton>
          </>
        )}
        {message && params.step === 'old' && (
          <>
            <PressButton
              className={`btn btn--primary btn--full${sent ? ' email-action--sent' : ''}`}
              disabled
              aria-live="polite"
            >
              {sent ? 'Sent' : 'Approved'}
            </PressButton>
            <GmailLink />
          </>
        )}
        <p className="auth-card__footer">
          <Link to="/settings">Back to settings</Link> · <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  )
}
