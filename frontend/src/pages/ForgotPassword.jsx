import { useState } from 'react'
import { Link } from 'react-router-dom'
import api, { getErrorMessage } from '../services/api'
import { useAuth } from '../AuthContext'

export default function ForgotPassword() {
  const { logout } = useAuth()
  const [email, setEmail] = useState('')
  const [challenge, setChallenge] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [done, setDone] = useState(false)
  const [resendAt, setResendAt] = useState(0)

  async function requestCode() {
    setBusy(true); setError('')
    try {
      const { data } = await api.post('/auth/forgot-password', { email })
      setChallenge(data.challenge_id); setCode(''); setNotice(data.message); setResendAt(Date.now() + 60000)
    } catch (err) { setError(getErrorMessage(err, 'Could not request a reset code')) }
    finally { setBusy(false) }
  }
  async function submit(e) {
    e.preventDefault()
    if (busy) return
    if (!challenge) return requestCode()
    if (password !== confirm) return setError('Passwords do not match.')
    setBusy(true); setError('')
    try {
      const { data } = await api.post('/auth/reset-password', { challenge_id: challenge, code, password })
      logout(); setDone(true); setPassword(''); setConfirm(''); setCode(''); setNotice(data.message)
    } catch (err) { setError(getErrorMessage(err, 'Could not reset password')) }
    finally { setBusy(false) }
  }
  return <div className="auth-page"><div className="card auth-card animate-fade-in">
    <div className="auth-card__header"><h1 className="auth-card__title">Forgot password?</h1><p className="auth-card__sub">Reset your password using a code sent to your email.</p></div>
    {error && <div className="alert alert--error" role="alert">{error}</div>}
    {notice && <div className="alert" role="status">{notice}</div>}
    {!done && <form onSubmit={submit}>
      <div className="form-group"><label className="label" htmlFor="reset-email">Account email</label><input id="reset-email" type="email" className="input" value={email} disabled={!!challenge || busy} onChange={e => setEmail(e.target.value)} required autoFocus /></div>
      {challenge && <>
        <div className="form-group"><label className="label" htmlFor="reset-code">Verification code</label><input id="reset-code" className="input" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} required /><p className="form-hint">Six digits. Expires in 10 minutes.</p></div>
        <div className="form-group"><label className="label" htmlFor="new-password">New password</label><input id="new-password" type="password" className="input" autoComplete="new-password" minLength={8} maxLength={72} value={password} onChange={e => setPassword(e.target.value)} required /></div>
        <div className="form-group"><label className="label" htmlFor="reset-confirm">Confirm new password</label><input id="reset-confirm" type="password" className="input" autoComplete="new-password" minLength={8} maxLength={72} value={confirm} onChange={e => setConfirm(e.target.value)} required /></div>
      </>}
      <button className="btn btn--primary btn--full btn--lg" disabled={busy}>{busy ? 'Please wait…' : challenge ? 'Reset password' : 'Send reset code'}</button>
      {challenge && <div style={{display:'flex', gap:8, marginTop:12}}>
        <button type="button" className="btn btn--ghost" disabled={busy} onClick={() => Date.now() < resendAt ? setError('Please wait one minute before resending.') : requestCode()}>Resend code</button>
        <button type="button" className="btn btn--ghost" disabled={busy} onClick={() => { setChallenge(''); setCode(''); setNotice(''); setError('') }}>Change email</button>
      </div>}
    </form>}
    <p className="auth-card__footer"><Link to="/login">Back to sign in</Link></p>
  </div></div>
}
