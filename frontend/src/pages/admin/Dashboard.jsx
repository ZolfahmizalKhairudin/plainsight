import RollingNumber from '../../components/RollingNumber'
import PressButton, { PressLink } from '../../components/PressButton'
import { PageSkeleton } from '../../components/LoadingSkeleton'
import PageIntro from '../../components/PageIntro'
import AdminActivity from './AdminActivity'
import { useState, useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import api, { getErrorMessage } from '../../services/api'
import './AdminPages.css'

// ── Dashboard ────────────────────────────────────────────────────────────────
export function Dashboard() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .get('/admin/dashboard')
      .then(r => setData(r.data))
      .catch(err => setError(getErrorMessage(err, 'Could not load dashboard.')))
  }, [])

  if (error)
    return (
      <div className="page-container">
        <p className="alert alert--error">{error}</p>
      </div>
    )
  if (!data) return <PageSkeleton layout="dashboard" label="Loading admin dashboard…" />

  return (
    <div className="page-container">
      <PageIntro
        eyebrow="Administration"
        title="Admin dashboard"
        description="Manage accounts and view overall activity. User documents and drafts stay private."
      >
        <div className="admin-links">
          <PressLink to="/admin/analyses" className="btn btn--ghost btn--sm">
            Analyses
          </PressLink>
          <PressLink to="/admin/agreements" className="btn btn--ghost btn--sm">
            Saved agreements
          </PressLink>
          <PressLink to="/admin/documents" className="btn btn--ghost btn--sm">
            Documents
          </PressLink>
          <PressLink to="/admin/users" className="btn btn--ghost btn--sm">
            Users
          </PressLink>
        </div>
      </PageIntro>

      <div className="stats-grid animate-fade-in">
        <div className="stat-card card">
          <span className="stat-card__value"><RollingNumber value={data.total_users} /></span>
          <span className="stat-card__label">Total users</span>
        </div>
        <div className="stat-card card">
          <span className="stat-card__value"><RollingNumber value={data.total_analyses} /></span>
          <span className="stat-card__label">Total analyses</span>
        </div>
        <div className="stat-card card">
          <span className="stat-card__value stat-card__value--danger"><RollingNumber value={data.high_risk} /></span>
          <span className="stat-card__label">High risk docs</span>
        </div>
        <div className="stat-card card">
          <span className="stat-card__value stat-card__value--accent"><RollingNumber value={data.ai_powered} /></span>
          <span className="stat-card__label">AI analyses</span>
        </div>
      </div>

      <AdminActivity />
    </div>
  )
}

// ── Edit user ────────────────────────────────────────────────────────────────
export function AdminEditUser() {
  const { id } = useParams()
  const [userData, setUserData] = useState(null)
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .get(`/admin/users/${id}`)
      .then(r => {
        setUserData(r.data)
      })
      .catch(err => setError(getErrorMessage(err, 'Could not load user.')))
  }, [id])

  const save = async e => {
    e.preventDefault()
    setError('')
    setSuccess('')
    try {
      const { first_name, last_name, username, email, role, company, is_admin } = userData
      await api.put(`/admin/users/${id}`, { first_name, last_name, username, email, role, company, is_admin })
      setSuccess('User updated.')
    } catch (err) {
      setError(getErrorMessage(err, 'Could not update user.'))
    }
  }

  if (error && !userData)
    return (
      <div className="page-container">
        <p className="alert alert--error">{error}</p>
      </div>
    )
  if (!userData) return <PageSkeleton layout="fields" label="Loading user details…" />

  return (
    <div className="page-container page-container--narrow">
      <Link to="/admin/users" className="back-link">
        ← Back to users
      </Link>
      <PageIntro eyebrow="Administration · Account" title="Edit user" description={userData.name} />

      <div className="card animate-fade-in">
        <h2 className="settings-section__title">Profile details</h2>
        {error && (
          <p className="alert alert--error" role="alert">
            {error}
          </p>
        )}
        {success && <div className="toast toast--success">{success}</div>}
        <form onSubmit={save}>
          <div className="form-grid">
            <div className="form-group">
              <label className="label" htmlFor="userData-first_name">
                First name
              </label>
              <input
                id="userData-first_name"
                className="input"
                type="text"
                maxLength={100}
                autoComplete="given-name"
                value={userData.first_name || ''}
                onChange={e => setUserData({ ...userData, first_name: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="label" htmlFor="userData-last_name">
                Last name
              </label>
              <input
                id="userData-last_name"
                className="input"
                type="text"
                maxLength={100}
                autoComplete="family-name"
                value={userData.last_name || ''}
                onChange={e => setUserData({ ...userData, last_name: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="label" htmlFor="userData-username">
                Username
              </label>
              <input
                id="userData-username"
                className="input"
                type="text"
                maxLength={30}
                minLength={3}
                pattern="[a-z0-9_]{3,30}"
                autoCapitalize="none"
                autoComplete="username"
                value={userData.username || ''}
                onChange={e => setUserData({ ...userData, username: e.target.value.toLowerCase() })}
                required
              />
              <p className="form-hint">3–30 lowercase letters, numbers or underscores. Must be unique.</p>
            </div>
            <div className="form-group">
              <label className="label" htmlFor="userData-email">
                Email
              </label>
              <input
                id="userData-email"
                className="input"
                type="email"
                readOnly
                value={userData.email}
                onChange={e => setUserData({ ...userData, email: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="label" htmlFor="userData-role">
                Role
              </label>
              <select
                id="userData-role"
                className="input"
                value={userData.role || ''}
                onChange={e => setUserData({ ...userData, role: e.target.value })}
              >
                {['Individual', 'Legal Professional', 'Business Owner', 'Developer', 'Other'].map(r => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="label" htmlFor="userData-company">
                Company
              </label>
              <input
                id="userData-company"
                className="input"
                value={userData.company || ''}
                onChange={e => setUserData({ ...userData, company: e.target.value })}
              />
            </div>
          </div>
          <div className="form-group">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={userData.is_admin}
                onChange={e => setUserData({ ...userData, is_admin: e.target.checked })}
              />
              Admin privileges
            </label>
          </div>
          <div className="admin-row-actions">
            <PressButton type="submit" className="btn btn--primary">
              Save changes
            </PressButton>
            <PressLink to="/admin/users" className="btn btn--ghost">
              Cancel
            </PressLink>
          </div>
        </form>
      </div>

      <p className="form-hint">Document contents, reports and saved drafts are only accessible to their owner.</p>
    </div>
  )
}

export default Dashboard
