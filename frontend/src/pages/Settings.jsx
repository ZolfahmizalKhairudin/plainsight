import PressButton from '../components/PressButton'
import PageIntro from '../components/PageIntro'
import UsernameInput from '../components/UsernameInput'
import useSentFeedback from '../services/useSentFeedback'
import PasswordInput from '../components/PasswordInput'
import EmailChangeDialog from '../components/EmailChangeDialog'
import AccountDeletionDialog from '../components/AccountDeletionDialog'
import { alertDialog } from '../services/dialogs'
import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import './Settings.css'
import { useAuth } from '../AuthContext'
import api, { getErrorMessage } from '../services/api'
import { notify } from '../services/notify'
import { GlassChoices } from '../components/GlassControls'
import { setReducedGlass, useGlassAvailable, useReducedGlass } from '../services/useLiquidGlass'

// Full glass bends the page behind the navbar and panels; Reduced keeps the frost without it.
function GlassSetting() {
  const reduced = useReducedGlass()
  const available = useGlassAvailable()
  return (
    <div className="card settings-section animate-fade-in animate-delay-2">
      <h2 className="settings-section__title" id="glass-setting">
        Glass effects
      </h2>
      <p className="settings-desc">
        Full glass bends what’s behind the navbar and panels. Reduced keeps the frosted look without bending, so
        pages load faster on older devices.
      </p>
      <GlassChoices
        className="settings-choices"
        aria-label="Glass effects"
        options={['Full', 'Reduced']}
        value={reduced ? 1 : 0}
        onChange={index => setReducedGlass(index === 1)}
      />
      {!available && (
        <p className="settings-desc">
          Your device asks for less transparency or more contrast, so glass effects are already off.
        </p>
      )}
    </div>
  )
}

export default function Settings() {
  const { user, refreshUser, logout } = useAuth()
  const navigate = useNavigate()
  const { sent, markSent } = useSentFeedback()

  // Profile form
  const [profile, setProfile] = useState({
    first_name: user?.first_name || user?.name || '',
    last_name: user?.last_name || '',
    username: user?.username || '',
    email: user?.email || '',
    role: user?.role || 'Individual',
    company: user?.company || '',
  })

  const [emailPending, setEmailPending] = useState(false)
  const [emailDialogOpen, setEmailDialogOpen] = useState(false)
  const [pendingEmail, setPendingEmail] = useState('')
  const [emailPassword, setEmailPassword] = useState('')
  const [profileBusy, setProfileBusy] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  // Password form
  const [pw, setPw] = useState({ current_password: '', password: '', confirm: '' })
  const [pwBusy, setPwBusy] = useState(false)

  const toast = (msg, type = 'success') => {
    notify(msg, type)
  }

  const emailChanged = profile.email.trim().toLowerCase() !== user.email.toLowerCase()
  const saveProfile = async e => {
    e?.preventDefault()
    if (profileBusy || emailPending) return false
    setProfileBusy(true)
    try {
      const { email, ...details } = profile
      if (emailChanged) {
        const { data } = await api.post('/auth/me/email-change', { email, current_password: emailPassword })
        setEmailPending(true)
        setPendingEmail(email.trim().toLowerCase())
        setEmailPassword('')
        setEmailDialogOpen(true)
        markSent()
      }
      await api.put('/auth/me', details)
      await refreshUser()
      if (!emailChanged) toast('Profile updated successfully.')
      return true
    } catch (err) {
      toast(getErrorMessage(err, 'Failed to update profile'), 'error')
      return false
    } finally {
      setProfileBusy(false)
    }
  }

  const cancelEmailChange = async () => {
    setProfileBusy(true)
    try {
      await api.post('/auth/me/email-change/cancel')
      setEmailPending(false)
      setEmailDialogOpen(false)
      setProfile(p => ({ ...p, email: user.email }))
    } catch (err) {
      toast(getErrorMessage(err, 'Could not cancel email change'), 'error')
    } finally {
      setProfileBusy(false)
    }
  }

  useEffect(() => {
    if (!emailPending) return
    let active = true
    const check = async () => {
      try {
        const latest = await refreshUser()
        if (active && latest?.email?.toLowerCase() === pendingEmail.toLowerCase()) {
          setEmailPending(false)
          setEmailDialogOpen(false)
          setProfile(p => ({ ...p, email: latest.email }))
          alertDialog('Your new email address is verified and saved.')
        }
      } catch {
        /* Session errors are handled by the shared API client. */
      }
    }
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') check()
    }, 10000)
    window.addEventListener('focus', check)
    return () => {
      active = false
      clearInterval(timer)
      window.removeEventListener('focus', check)
    }
  }, [emailPending, pendingEmail, refreshUser])

  const savePassword = async e => {
    e?.preventDefault()
    if (pwBusy) return false
    if (pw.password !== pw.confirm) {
      toast('Passwords do not match', 'error')
      return false
    }
    setPwBusy(true)
    try {
      await api.put('/auth/me/password', { current_password: pw.current_password, password: pw.password })
      setPw({ current_password: '', password: '', confirm: '' })
      logout()
      navigate('/login', { state: { message: 'Password changed. Sign in again.' } })
      return true
    } catch (err) {
      toast(getErrorMessage(err, 'Failed to change password'), 'error')
      return false
    } finally {
      setPwBusy(false)
    }
  }

  const deleteAccount = async () => {
    await api.delete('/auth/me')
    logout()
    navigate('/')
  }

  return (
    <div className="page-container page-container--narrow">
      <Link to="/profile" className="back-link">
        &larr; Back to profile
      </Link>

      <PageIntro
        eyebrow="Make it yours"
        title="Settings"
        description="Manage your profile, display and account security."
      />


      {/* Profile */}
      <div className="card settings-section animate-fade-in">
        <h2 className="settings-section__title">Profile information</h2>
        <form onSubmit={saveProfile}>
          <fieldset className="ps-security-fields" disabled={profileBusy}>
            <div className="form-grid">
              <div className="form-group">
                <label className="label" htmlFor="profile-first_name">
                  First name
                </label>
                <input
                  id="profile-first_name"
                  className="input"
                  type="text"
                  maxLength={100}
                  autoComplete="given-name"
                  value={profile.first_name || ''}
                  onChange={e => setProfile({ ...profile, first_name: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="label" htmlFor="profile-last_name">
                  Last name
                </label>
                <input
                  id="profile-last_name"
                  className="input"
                  type="text"
                  maxLength={100}
                  autoComplete="family-name"
                  value={profile.last_name || ''}
                  onChange={e => setProfile({ ...profile, last_name: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="label" htmlFor="profile-username">
                  Username
                </label>
                <UsernameInput
                  id="profile-username"
                  value={profile.username || ''}
                  onChange={e => setProfile({ ...profile, username: e.target.value.toLowerCase() })}
                  currentUsername={user?.username || ''}
                  required
                />
              </div>
              <div className="form-group">
                <label className="label" htmlFor="profile-email">
                  Email address
                </label>
                <input
                  id="profile-email"
                  className="input"
                  type="email"
                  disabled={emailPending || profileBusy}
                  value={profile.email}
                  onChange={e => setProfile({ ...profile, email: e.target.value })}
                  required
                />
                <p className="form-hint">
                  Changing your email requires approval through your current address, then verification of the new
                  address.
                </p>
                {!emailPending && profile.email.trim().toLowerCase() !== user.email.toLowerCase() && (
                  <>
                    <label className="label" htmlFor="email-change-password">
                      Current password to change email
                    </label>
                    <PasswordInput
                      id="email-change-password"
                      className="input"
                      autoComplete="current-password"
                      value={emailPassword}
                      onChange={e => setEmailPassword(e.target.value)}
                      required
                    />
                  </>
                )}
              </div>
              <div className="form-group">
                <label className="label" htmlFor="settings-role">
                  Role
                </label>
                <select
                  id="settings-role"
                  className="input"
                  value={profile.role}
                  onChange={e => setProfile({ ...profile, role: e.target.value })}
                >
                  {['Individual', 'Legal Professional', 'Business Owner', 'Developer', 'Other'].map(r => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="label" htmlFor="settings-company">
                  Company
                </label>
                <input
                  id="settings-company"
                  className="input"
                  type="text"
                  maxLength={100}
                  value={profile.company}
                  onChange={e => setProfile({ ...profile, company: e.target.value })}
                  placeholder="Optional"
                />
              </div>
            </div>

            {emailPending && (
              <div className="form-group">
                <p className="form-hint">Email verification is pending. Complete the links in your inbox.</p>
                <PressButton type="button" className="btn btn--ghost btn--sm" onClick={() => setEmailDialogOpen(true)}>
                  Open verification instructions
                </PressButton>
                <PressButton
                  type="button"
                  className="btn btn--ghost btn--sm"
                  disabled={profileBusy}
                  onClick={cancelEmailChange}
                >
                  Cancel pending change
                </PressButton>
              </div>
            )}
          </fieldset>
          <PressButton
            type="submit"
            className={`btn btn--primary${sent ? ' email-action--sent' : ''}`}
            disabled={profileBusy || sent || emailPending}
            aria-live="polite"
          >
            {profileBusy ? 'Please wait…' : sent ? 'Sent' : 'Save profile'}
          </PressButton>
        </form>
      </div>

      <EmailChangeDialog
        open={emailDialogOpen}
        currentEmail={user.email}
        newEmail={pendingEmail}
        busy={profileBusy}
        onClose={() => setEmailDialogOpen(false)}
      />

      {/* Password */}
      <div className="card settings-section animate-fade-in animate-delay-1">
        <h2 className="settings-section__title">Change password</h2>
        <form onSubmit={savePassword}>
          <fieldset className="ps-security-fields" disabled={pwBusy}>
            <div className="form-group">
              <label className="label" htmlFor="settings-current-password">
                Current password
              </label>
              <PasswordInput
                id="settings-current-password"
                autoComplete="current-password"
                className="input"
                value={pw.current_password}
                onChange={e => setPw({ ...pw, current_password: e.target.value })}
                required
              />
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label className="label" htmlFor="settings-new-password">
                  New password
                </label>
                <PasswordInput
                  id="settings-new-password"
                  autoComplete="new-password"
                  className="input"
                  minLength={8}
                  maxLength={72}
                  value={pw.password}
                  onChange={e => setPw({ ...pw, password: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="label" htmlFor="settings-confirm-password">
                  Confirm password
                </label>
                <PasswordInput
                  id="settings-confirm-password"
                  autoComplete="new-password"
                  className="input"
                  minLength={8}
                  maxLength={72}
                  value={pw.confirm}
                  onChange={e => setPw({ ...pw, confirm: e.target.value })}
                  required
                />
              </div>
            </div>
          </fieldset>
          <PressButton type="submit" className="btn btn--primary" disabled={pwBusy}>
            {pwBusy ? 'Updating…' : 'Update password'}
          </PressButton>
        </form>
      </div>

      <GlassSetting />

      {/* Danger zone */}
      <div className="card settings-section settings-section--danger animate-fade-in animate-delay-2">
        <h2 className="settings-section__title settings-section__title--danger">Danger zone</h2>
        <p className="settings-desc">Deleting your account is permanent and cannot be undone.</p>
        <PressButton className="btn btn--danger" onClick={() => setDeleteOpen(true)}>
          Delete my account
        </PressButton>
        {deleteOpen && <AccountDeletionDialog onDelete={deleteAccount} onClose={() => setDeleteOpen(false)} />}
      </div>
    </div>
  )
}
