import PressButton from '../components/PressButton'
import useSentFeedback from '../services/useSentFeedback'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api, { getErrorMessage } from '../services/api'
import { useAuth } from '../AuthContext'
import { alertDialog } from '../services/dialogs'
import VerificationDialog from '../components/VerificationDialog'
import PasswordInput from '../components/PasswordInput'
import './AccountPages.css'

export default function ForgotPassword() {
  const { logout } = useAuth()
  const { sent, markSent } = useSentFeedback()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [challenge, setChallenge] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [otpError, setOtpError] = useState('')
  const [open, setOpen] = useState(false)
  const [resendAt, setResendAt] = useState(0)

  async function requestCode(e) {
    e?.preventDefault()
    if (busy || sent) return false
    setBusy(true)
    setError('')
    setOtpError('')
    try {
      const { data } = await api.post('/auth/forgot-password', { email })
      setChallenge(data.challenge_id)
      setResendAt(Date.now() + 60000)
      setOpen(true)
      markSent()
      return true
    } catch (err) {
      const message = getErrorMessage(err, 'Could not request a reset code')
      open ? setOtpError(message) : setError(message)
      return false
    } finally {
      setBusy(false)
    }
  }
  async function verify(code) {
    if (busy) return false
    if (password !== confirm) {
      setOtpError('Passwords do not match.')
      return false
    }
    setBusy(true)
    setOtpError('')
    try {
      await api.post('/auth/reset-password', { challenge_id: challenge, code, password })
      setOpen(false)
      setPassword('')
      setConfirm('')
      logout()
      await alertDialog('Password reset successfully. Sign in with your new password.')
      navigate('/login')
      return true
    } catch (err) {
      setOtpError(getErrorMessage(err, 'Could not reset password'))
      return false
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="auth-page">
      <div className="card auth-card animate-fade-in">
        <div className="auth-card__header">
          <h1 className="auth-card__title">Forgot password?</h1>
          <p className="auth-card__sub">We’ll send a verification code to your account email.</p>
        </div>
        {error && (
          <div className="alert alert--error" role="alert">
            {error}
          </div>
        )}
        <form onSubmit={requestCode}>
          <div className="form-group">
            <label className="label" htmlFor="reset-email">
              Account email
            </label>
            <input
              id="reset-email"
              type="email"
              className="input"
              value={email}
              disabled={busy}
              onChange={e => {
                setEmail(e.target.value)
                setChallenge('')
              }}
              required
              autoFocus
            />
          </div>
          <PressButton type="submit" className="btn btn--primary btn--full btn--lg" disabled={busy || sent}>
            {busy ? 'Please wait…' : sent ? 'Sent' : 'Send reset code'}
          </PressButton>
          {challenge && (
            <PressButton
              type="button"
              className="btn btn--ghost btn--full forgot-password__resend"
              disabled={busy}
              onClick={() => {
                setOtpError('')
                setOpen(true)
              }}
            >
              Enter existing code
            </PressButton>
          )}
        </form>
        <VerificationDialog
          open={open}
          title="Reset your password"
          email={email}
          message={
            <>
              If an account exists for <strong>{email}</strong>, a six-digit code will arrive shortly. Enter it and
              choose a new password.
            </>
          }
          busy={busy}
          error={otpError}
          resendAt={resendAt}
          autoVerifyReady={password.length >= 8 && password === confirm}
          onVerify={verify}
          onResend={requestCode}
          onClose={() => setOpen(false)}
        >
          <div className="form-group forgot-password__code">
            <label className="label" htmlFor="new-password">
              New password
            </label>
            <PasswordInput
              textToggle
              id="new-password"
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              value={password}
              disabled={busy}
              onChange={e => setPassword(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="label" htmlFor="reset-confirm">
              Confirm new password
            </label>
            <PasswordInput
              textToggle
              id="reset-confirm"
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              value={confirm}
              disabled={busy}
              onChange={e => setConfirm(e.target.value)}
              required
            />
          </div>
        </VerificationDialog>
        <p className="auth-card__footer">
          <Link to="/login">Back to sign in</Link>
        </p>
      </div>
    </div>
  )
}
