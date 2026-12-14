import PressButton, { PressLink } from '../components/PressButton'
import UsernameInput from '../components/UsernameInput'
import LabelField from '../components/LabelField'
import useSentFeedback from '../services/useSentFeedback'
import PasswordInput from '../components/PasswordInput'
import VerificationDialog from '../components/VerificationDialog'
import GoogleButton from '../components/GoogleButton'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api, { getErrorMessage } from '../services/api'
import { useAuth } from '../AuthContext'

export function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [failedSignIns, setFailedSignIns] = useState(() => new Map())
  const identifier = form.email.trim().toLowerCase()
  const showResetPrompt = (failedSignIns.get(identifier) ?? 0) >= 3

  const submit = async e => {
    e.preventDefault()
    if (loading) return
    setLoading(true)
    setError('')
    try {
      await login(form.email, form.password)
      navigate('/', { state: { animateWelcome: true } })
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid username, email or password'))
      if (err.response?.status === 401) {
        setFailedSignIns(previous =>
          new Map(previous).set(identifier, Math.min(3, (previous.get(identifier) ?? 0) + 1))
        )
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="card auth-card animate-fade-in">
        <div className="auth-card__header">
          <h1 className="auth-card__title">Welcome back</h1>
          <p className="auth-card__sub">Sign in to your Plainsight account</p>
        </div>
        {error && (
          <div className="alert alert--error" role="alert">
            {error}
          </div>
        )}
        {showResetPrompt && (
          <div className="alert login-reset-prompt">
            <p role="status">Three sign-in attempts failed. You can reset your password using your account email.</p>
            <PressLink className="btn btn--ghost" to="/forgot-password">
              Reset password
            </PressLink>
          </div>
        )}
        <GoogleButton text="signin_with" onError={setError} />
        <form onSubmit={submit}>
          <div className="form-group">
            <LabelField id="email" label="Username or email" filled={!!form.email}>
              <input
                className="input"
                type="text"
                id="email"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                maxLength={255}
                placeholder=" "
                value={form.email}
                disabled={loading}
                onChange={e => setForm({ ...form, email: e.target.value })}
                required
                autoFocus
              />
            </LabelField>
          </div>
          <div className="form-group">
            <LabelField id="password" label="Password" filled={!!form.password}>
              <PasswordInput
                className="input"
                id="password"
                autoComplete="current-password"
                placeholder=" "
                value={form.password}
                disabled={loading}
                onChange={e => setForm({ ...form, password: e.target.value })}
                required
              />
            </LabelField>
          </div>
          <PressButton type="submit" className="btn btn--primary btn--full btn--lg" disabled={loading}>
            {loading ? (
              <>
                <span className="spinner"></span> Signing in…
              </>
            ) : (
              'Sign in'
            )}
          </PressButton>
        </form>
        <p className="auth-card__footer">
          <Link to="/forgot-password">Forgot password?</Link>
        </p>
        <p className="auth-card__footer">
          Don't have an account? <Link to="/signup">Create one free</Link>
        </p>
      </div>
    </div>
  )
}

export function Signup() {
  const { register } = useAuth()
  const { sent, markSent } = useSentFeedback()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    username: '',
    email: '',
    password: '',
    role: 'Individual',
    company: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [confirmPassword, setConfirmPassword] = useState('')
  const [challenge, setChallenge] = useState(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [otpError, setOtpError] = useState('')
  const [resendAt, setResendAt] = useState(0)
  const sendCode = async () => {
    setLoading(true)
    setError('')
    setOtpError('')
    try {
      const { data } = await api.post('/auth/signup-code', { email: form.email })
      setChallenge({ id: data.challenge_id, email: form.email.trim().toLowerCase() })
      setResendAt(Date.now() + 60000)
      setDialogOpen(true)
      markSent()
      return true
    } catch (err) {
      const message = getErrorMessage(err, 'Could not send verification code')
      dialogOpen ? setOtpError(message) : setError(message)
      return false
    } finally {
      setLoading(false)
    }
  }
  const verifyCode = async code => {
    if (loading) return
    setLoading(true)
    setOtpError('')
    try {
      await register({ ...form, challenge_id: challenge.id, code })
      setDialogOpen(false)
      navigate('/')
    } catch (err) {
      setOtpError(getErrorMessage(err, 'Could not verify your email'))
    } finally {
      setLoading(false)
    }
  }
  const submit = async e => {
    e.preventDefault()
    setError('')
    if (form.password !== confirmPassword) return setError('Passwords do not match.')
    if (challenge && challenge.email === form.email.trim().toLowerCase()) {
      setOtpError('')
      setDialogOpen(true)
    } else await sendCode()
  }

  return (
    <div className="auth-page">
      <div className="card auth-card animate-fade-in">
        <div className="auth-card__header">
          <h1 className="auth-card__title">Create your account</h1>
          <p className="auth-card__sub">Free forever. No credit card required.</p>
        </div>
        {error && (
          <div className="alert alert--error" role="alert">
            {error}
          </div>
        )}
        <GoogleButton text="signup_with" onError={setError} />
        <form onSubmit={submit}>
          <div className="form-group">
            <LabelField id="form-first_name" label="First name" filled={!!form.first_name}>
              <input
                id="form-first_name"
                className="input"
                type="text"
                maxLength={100}
                autoComplete="given-name"
                placeholder=" "
                value={form.first_name || ''}
                disabled={loading}
                onChange={e => setForm({ ...form, first_name: e.target.value })}
                required
                autoFocus
              />
            </LabelField>
          </div>
          <div className="form-group">
            <LabelField id="form-last_name" label="Last name" filled={!!form.last_name}>
              <input
                id="form-last_name"
                className="input"
                type="text"
                maxLength={100}
                autoComplete="family-name"
                placeholder=" "
                value={form.last_name || ''}
                disabled={loading}
                onChange={e => setForm({ ...form, last_name: e.target.value })}
                required
              />
            </LabelField>
          </div>
          <div className="form-group">
            <LabelField id="form-username" label="Username" filled={!!form.username}>
              <UsernameInput
                id="form-username"
                placeholder=" "
                value={form.username || ''}
                disabled={loading}
                onChange={e => setForm({ ...form, username: e.target.value.toLowerCase() })}
                required
              />
            </LabelField>
          </div>
          <div className="form-group">
            <LabelField id="email" label="Email address" filled={!!form.email}>
              <input
                className="input"
                type="email"
                autoComplete="email"
                placeholder=" "
                id="email"
                value={form.email}
                disabled={loading}
                onChange={e => {
                  setForm({ ...form, email: e.target.value })
                  setChallenge(null)
                }}
                required
              />
            </LabelField>
          </div>
          <div className="form-group">
            <LabelField id="role" label="Role" filled>
              <select
                className="input"
                id="role"
                value={form.role}
                disabled={loading}
                onChange={e => setForm({ ...form, role: e.target.value })}
              >
                {['Individual', 'Legal Professional', 'Business Owner', 'Developer', 'Other'].map(r => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </LabelField>
          </div>
          <div className="form-group">
            <LabelField id="company" label="Company (optional)" filled={!!form.company}>
              <input
                className="input"
                type="text"
                autoComplete="organization"
                placeholder=" "
                maxLength={100}
                id="company"
                value={form.company}
                disabled={loading}
                onChange={e => setForm({ ...form, company: e.target.value })}
              />
            </LabelField>
          </div>
          <div className="form-group">
            <LabelField id="password" label="Password" filled={!!form.password}>
              <PasswordInput
                className="input"
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
                placeholder=" "
                id="password"
                value={form.password}
                disabled={loading}
                onChange={e => setForm({ ...form, password: e.target.value })}
                required
              />
            </LabelField>
          </div>
          <div className="form-group">
            <LabelField id="confirmPassword" label="Confirm password" filled={!!confirmPassword}>
              <PasswordInput
                className="input"
                id="confirmPassword"
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
                placeholder=" "
                disabled={loading}
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                required
              />
            </LabelField>
            <p className="form-hint">At least 8 characters</p>
          </div>
          <PressButton
            type="submit"
            className={`btn btn--primary btn--full btn--lg${sent ? ' email-action--sent' : ''}`}
            disabled={loading || sent}
            aria-live="polite"
          >
            {loading ? (
              <>
                <span className="spinner"></span> Please wait…
              </>
            ) : sent ? (
              'Sent'
            ) : challenge ? (
              'Verify email and create account'
            ) : (
              'Send verification code'
            )}
          </PressButton>
        </form>
        <VerificationDialog
          open={dialogOpen}
          email={challenge?.email}
          busy={loading}
          error={otpError}
          resendAt={resendAt}
          onVerify={verifyCode}
          onResend={sendCode}
          onClose={() => setDialogOpen(false)}
        />
        <p className="auth-card__footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  )
}

export default Login
