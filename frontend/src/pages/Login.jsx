import AppIcon from '../components/AppIcon'
import UsernameInput from '../components/UsernameInput'
import useSentFeedback from '../services/useSentFeedback'
import PasswordInput from '../components/PasswordInput'
import VerificationDialog from '../components/VerificationDialog'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api, { getErrorMessage } from '../services/api'
import { useAuth } from '../AuthContext'

export function Login() {
  const { login } = useAuth()
  const navigate  = useNavigate()
  const [form, setForm]   = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async e => {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      await login(form.email, form.password)
      navigate('/')
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid username, email or password'))
    } finally { setLoading(false) }
  }

  return (
    <div className="auth-page">
      <div className="card auth-card animate-fade-in">
        <div className="auth-card__header"><span className="auth-mark" aria-hidden="true"><AppIcon name="document" size={25} /></span>
          <h1 className="auth-card__title">Welcome back</h1>
          <p className="auth-card__sub">Sign in to your Plainsight account</p>
        </div>
        {error && <div className="alert alert--error">{error}</div>}
        <form onSubmit={submit}>
          <div className="form-group">
            <label className="label" htmlFor="email">Username or email</label>
            <input className="input" type="text" id="email" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={255} placeholder="Enter your username or email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} required autoFocus/>
          </div>
          <div className="form-group">
            <label className="label" htmlFor="password">Password</label>
            <PasswordInput className="input" id="password" autoComplete="current-password" placeholder="Enter your password" value={form.password} onChange={e => setForm({...form, password: e.target.value})} required/>
          </div>
          <button type="submit" className="btn btn--primary btn--full btn--lg" disabled={loading}>
            {loading ? <><span className="spinner"></span> Signing in…</> : 'Sign in'}
          </button>
        </form>
        <p className="auth-card__footer"><Link to="/forgot-password">Forgot password?</Link></p>
        <p className="auth-card__footer">Don't have an account? <Link to="/signup">Create one free</Link></p>
      </div>
    </div>
  )
}

export function Signup() {
  const { register } = useAuth()
  const { sent, markSent } = useSentFeedback()
  const navigate = useNavigate()
  const [form, setForm]   = useState({ first_name:'', last_name:'', username:'', email:'', password:'', role:'Individual', company:'' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [confirmPassword, setConfirmPassword] = useState('')
  const [challenge, setChallenge] = useState(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [otpError, setOtpError] = useState('')
  const [resendAt, setResendAt] = useState(0)
  const sendCode = async () => {
    setLoading(true); setError(''); setOtpError('')
    try {
      const { data } = await api.post('/auth/signup-code', { email: form.email })
      setChallenge({ id: data.challenge_id, email: form.email.trim().toLowerCase() })
      setResendAt(Date.now() + 60000); setDialogOpen(true); markSent()
      return true
    } catch (err) {
      const message = getErrorMessage(err, 'Could not send verification code')
      dialogOpen ? setOtpError(message) : setError(message)
      return false
    } finally { setLoading(false) }
  }
  const verifyCode = async code => {
    if (loading) return
    setLoading(true); setOtpError('')
    try {
      await register({ ...form, challenge_id: challenge.id, code })
      setDialogOpen(false); navigate('/')
    } catch (err) { setOtpError(getErrorMessage(err, 'Could not verify your email')) }
    finally { setLoading(false) }
  }
  const submit = async e => {
    e.preventDefault(); setError('')
    if (form.password !== confirmPassword) return setError('Passwords do not match.')
    if (challenge && challenge.email === form.email.trim().toLowerCase()) {
      setOtpError(''); setDialogOpen(true)
    } else await sendCode()
  }

  return (
    <div className="auth-page">
      <div className="card auth-card animate-fade-in">
        <div className="auth-card__header"><span className="auth-mark" aria-hidden="true"><AppIcon name="document" size={25} /></span>
          <h1 className="auth-card__title">Create your account</h1>
          <p className="auth-card__sub">Free forever. No credit card required.</p>
        </div>
        {error && <div className="alert alert--error" role="alert">{error}</div>}
        <form onSubmit={submit}>
          <div className="form-group">
              <label className="label" htmlFor="form-first_name">First name</label>
              <input id="form-first_name" className="input" type="text" maxLength={100} autoComplete="given-name" value={form.first_name || ''} onChange={e => setForm({...form, first_name: e.target.value})} required autoFocus/>
              
            </div>
<div className="form-group">
              <label className="label" htmlFor="form-last_name">Last name</label>
              <input id="form-last_name" className="input" type="text" maxLength={100} autoComplete="family-name" value={form.last_name || ''} onChange={e => setForm({...form, last_name: e.target.value})} required />
              
            </div>
<div className="form-group">
              <label className="label" htmlFor="form-username">Username</label>
              <UsernameInput id="form-username" value={form.username || ''} onChange={e => setForm({...form, username: e.target.value.toLowerCase()})} required />
            </div>
          <div className="form-group">
            <label className="label" htmlFor="email">Email address</label>
            <input className="input" type="email" id="email" value={form.email} onChange={e => { setForm({...form, email: e.target.value}); setChallenge(null) }} required/>
          </div>
          <div className="form-group">
            <label className="label" htmlFor="role">Role</label>
            <select className="input" id="role" value={form.role} onChange={e => setForm({...form, role: e.target.value})}>
              {['Individual','Legal Professional','Business Owner','Developer','Other'].map(r => <option key={r}>{r}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="label" htmlFor="company">Company <span className="label--opt">(optional)</span></label>
            <input className="input" type="text" maxLength={100} id="company" value={form.company} onChange={e => setForm({...form, company: e.target.value})}/>
          </div>
          <div className="form-group">
            <label className="label" htmlFor="password">Password</label>
            <PasswordInput className="input" minLength={8} maxLength={72} autoComplete="new-password" id="password" value={form.password} onChange={e => setForm({...form, password: e.target.value})} required/>
          </div>
                  <div className="form-group">
          <label className="label" htmlFor="confirmPassword">
            Confirm password
          </label>
          <PasswordInput
            className="input"
            id="confirmPassword"
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            required
          />
          <p className="form-hint">At least 8 characters</p>
        </div>
          <button type="submit" className={`btn btn--primary btn--full btn--lg${sent ? ' email-action--sent' : ''}`} disabled={loading || sent} aria-live="polite">
            {loading ? <><span className="spinner"></span> Please wait…</> : sent ? 'Sent' : challenge ? 'Verify email and create account' : 'Send verification code'}
          </button>
        </form>
        <VerificationDialog open={dialogOpen} email={challenge?.email} busy={loading} error={otpError} resendAt={resendAt} onVerify={verifyCode} onResend={sendCode} onClose={() => setDialogOpen(false)} />
        <p className="auth-card__footer">Already have an account? <Link to="/login">Sign in</Link></p>
      </div>
    </div>
  )
}

export default Login
