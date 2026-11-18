import PressButton, { PressLink } from '../components/PressButton'
import LoadingSkeleton from '../components/LoadingSkeleton'
import RiskBadge from '../components/RiskBadge'
import PageIntro from '../components/PageIntro'
import ProfileImageDialog from '../components/ProfileImageDialog'
import './ProfileMobileCompact.css'
import './ProfileCoverButton.css'
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import api, { assetUrl, getErrorMessage } from '../services/api'
import './Profile.css'

export default function Profile() {
  const { user } = useAuth()
  const [analyses, setAnalyses] = useState(null)

  const [error, setError] = useState('')
  const [pictureEditor, setPictureEditor] = useState(null)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    api
      .get('/analyses', { signal: controller.signal })
      .then(r => {
        if (!controller.signal.aborted) setAnalyses(r.data)
      })
      .catch(err => {
        if (!controller.signal.aborted) setError(getErrorMessage(err, 'Could not load analyses.'))
      })
    return () => controller.abort()
  }, [])

  const loading = analyses === null && !error
  const rows = analyses ?? []
  const total = rows.length
  const high = rows.filter(a => a.risk_level === 'high').length
  const medium = rows.filter(a => a.risk_level === 'medium').length
  const aiPow = rows.filter(a => a.ai_powered).length

  const coverUrl = user?.cover ? assetUrl(user.cover) : null
  const avatarUrl = user?.avatar ? assetUrl(user.avatar) : null

  return (
    <div className="page-container page-container--narrow profile-page">
      <PageIntro
        eyebrow="Your account"
        title="Your profile"
        description="Your details, activity and recent document reviews."
      />
      {/* Profile header card */}
      <div className="card profile-card animate-fade-in">
        <div
          style={{
            background: coverUrl ? `url(${coverUrl}) center/cover` : 'var(--surface-3)',
            position: 'relative',
            borderRadius: 'var(--radius-lg) var(--radius-lg) 0 0',
          }}
        >
          <PressButton
            type="button"
            onClick={() => {
              setNotice('')
              setPictureEditor('cover')
            }}
            aria-label="Edit cover"
            title="Edit cover"
            className="btn btn--ghost btn--sm profile-cover-edit"
          >
            <svg
              viewBox="0 0 24 24"
              width="13"
              height="13"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
            <span className="profile-cover-edit__label">Edit cover</span>
          </PressButton>

          <div className="profile-header__content">
            <PressButton
              type="button"
              className="profile-header__avatar-wrap profile-avatar profile-header__avatar"
              aria-label="Edit profile picture"
              title="Edit profile picture"
              aria-haspopup="dialog"
              onClick={() => {
                setNotice('')
                setPictureEditor('avatar')
              }}
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt="" className="profile-header__avatar-image" />
              ) : (
                user?.name?.substring(0, 2).toUpperCase()
              )}
              <span className="profile-photo-edit" aria-hidden="true">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m8 4-2 3H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2l-2-3z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
              </span>
            </PressButton>
            <div className="profile-header__details">
              <h2 className="profile-name">{user?.name}</h2>
              {user?.username && <p className="profile-role">@{user.username}</p>}
              <p className="profile-email">{user?.email}</p>
              {(user?.role || user?.company) && (
                <p className="profile-meta">
                  {user.role}
                  {user.role && user.company && ' · '}
                  {user.company}
                </p>
              )}
              <p className="profile-joined">
                Member since{' '}
                {user?.created_at
                  ? new Date(user.created_at).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
                  : '—'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="alert alert--error" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <p className="alert" role="status">
          {notice}
        </p>
      )}
      {pictureEditor && (
        <ProfileImageDialog
          key={pictureEditor}
          kind={pictureEditor}
          onClose={() => setPictureEditor(null)}
          onSaved={setNotice}
        />
      )}
      {/* Stats */}
      {loading ? (
        <LoadingSkeleton layout="stats" label="Loading profile statistics…" />
      ) : (
        <div className="stats-grid animate-fade-in animate-delay-1">
          <div className="stat-card card">
            <span className="stat-card__value">{total}</span>
            <span className="stat-card__label">Total analyses</span>
          </div>
          <div className="stat-card card">
            <span className="stat-card__value stat-card__value--danger">{high}</span>
            <span className="stat-card__label">High risk</span>
          </div>
          <div className="stat-card card">
            <span className="stat-card__value stat-card__value--warn">{medium}</span>
            <span className="stat-card__label">Medium risk</span>
          </div>
          <div className="stat-card card">
            <span className="stat-card__value stat-card__value--accent">{aiPow}</span>
            <span className="stat-card__label">AI analyses</span>
          </div>
        </div>
      )}

      {/* Recent analyses */}
      {loading ? (
        <LoadingSkeleton className="card" label="Loading recent analyses…" />
      ) : (
        rows.length > 0 && (
          <div className="card animate-fade-in animate-delay-2">
            <div className="card-header">
              <h2 className="card-title">Recent analyses</h2>
              <Link to="/results" className="link-btn">
                View all
              </Link>
            </div>
            <div className="analyses-list analyses-list--compact">
              {rows.slice(0, 5).map(a => (
                <Link key={a.id} to={`/results/${a.id}`} className="analysis-row analysis-row--link">
                  <span className="analysis-row__file">{a.file_name}</span>
                  <RiskBadge level={a.risk_level} label={a.risk_label} />
                </Link>
              ))}
            </div>
          </div>
        )
      )}

      <div className="profile-cta animate-fade-in animate-delay-3">
        <PressLink to="/analyse" className="btn btn--primary">
          + Analyse new document
        </PressLink>
        <PressLink to="/settings" className="btn btn--ghost">
          Settings
        </PressLink>
      </div>
    </div>
  )
}
