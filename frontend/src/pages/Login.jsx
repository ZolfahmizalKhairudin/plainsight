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
      navigate('/profile')
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid email or password'))
    } finally { setLoading(false) }
  }

  return (
    <div className="auth-page">
      <div className="card auth-card animate-fade-in">
        <div className="auth-card__header">
          <h1 className="auth-card__title">Welcome back</h1>
          <p className="auth-card__sub">Sign in to your Plainsight account</p>
        </div>
        {error && <div className="alert alert--error">{error}</div>}
        <form onSubmit={submit}>
          <div className="form-group">
            <label className="label" htmlFor="email">Email address</label>
            <input className="input" type="email" id="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} required autoFocus/>
          </div>
          <div className="form-group">
            <label className="label" htmlFor="password">Password</label>
            <input className="input" type="password" id="password" value={form.password} onChange={e => setForm({...form, password: e.target.value})} required/>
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
  const navigate = useNavigate()
  const [form, setForm]   = useState({ first_name:'', last_name:'', username:'', email:'', password:'', role:'Individual', company:'' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [confirmPassword, setConfirmPassword] = useState('')
  const [challenge, setChallenge] = useState(null)
  const [code, setCode] = useState('')
  const [notice, setNotice] = useState('')
  const [resendAt, setResendAt] = useState(0)
  const sendCode = async () => {
    setLoading(true); setError('')
    try {
      const { data } = await api.post('/auth/signup-code', { email: form.email })
      setChallenge({ id: data.challenge_id, email: form.email.trim().toLowerCase() })
      setCode(''); setNotice(data.message); setResendAt(Date.now() + 60000)
    } catch (err) { setError(getErrorMessage(err, 'Could not send verification code')) }
    finally { setLoading(false) }
  }

  const submit = async e => {
  e.preventDefault()
  setError('')

  if (form.password !== confirmPassword) {
    setError('Passwords do not match.')
    return
  }

  setLoading(true)
    try {
      if (!challenge || challenge.email !== form.email.trim().toLowerCase()) {
        await sendCode()
        return
      }
      await register({ ...form, challenge_id: challenge.id, code })
      navigate('/profile')
    } catch (err) {
      setError(getErrorMessage(err, 'Registration failed'))
    } finally { setLoading(false) }
  }

  return (
    <div className="auth-page">
      <div className="card auth-card animate-fade-in">
        <div className="auth-card__header">
          <h1 className="auth-card__title">Create your account</h1>
          <p className="auth-card__sub">Free forever. No credit card required.</p>
        </div>
        {error && <div className="alert alert--error" role="alert">{error}</div>}
        {notice && <div className="alert" role="status">{notice}</div>}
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
              <input id="form-username" className="input" type="text" maxLength={30} minLength={3} pattern="[a-z0-9_]{3,30}" autoCapitalize="none" autoComplete="username" value={form.username || ''} onChange={e => setForm({...form, username: e.target.value.toLowerCase()})} required />
              <p className="form-hint">3–30 lowercase letters, numbers or underscores. Must be unique.</p>
            </div>
          <div className="form-group">
            <label className="label" htmlFor="email">Email address</label>
            <input className="input" type="email" id="email" value={form.email} onChange={e => { setForm({...form, email: e.target.value}); setChallenge(null); setCode(''); setNotice('') }} required/>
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
            <input className="input" type="password" minLength={8} maxLength={72} autoComplete="new-password" id="password" value={form.password} onChange={e => setForm({...form, password: e.target.value})} required/>
          </div>
                  <div className="form-group">
          <label className="label" htmlFor="confirmPassword">
            Confirm password
          </label>
          <input
            className="input"
            type="password"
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
          {challenge && <div className="form-group">
            <label className="label" htmlFor="signup-code">Email verification code</label>
            <input className="input" id="signup-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} required />
            <p className="form-hint">Six digits sent to {challenge.email}. Expires in 10 minutes.</p>
            <button type="button" className="btn btn--ghost btn--sm" disabled={loading} onClick={() => Date.now() < resendAt ? setError('Please wait one minute before resending.') : sendCode()}>Resend code</button>
          </div>}
          <button type="submit" className="btn btn--primary btn--full btn--lg" disabled={loading}>
            {loading ? <><span className="spinner"></span> Please wait…</> : challenge ? 'Verify and create account' : 'Send verification code'}
          </button>
        </form>
        <p className="auth-card__footer">Already have an account? <Link to="/login">Sign in</Link></p>
      </div>
    </div>
  )
}

export default Login
