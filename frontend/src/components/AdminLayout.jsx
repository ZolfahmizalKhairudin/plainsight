import { Suspense } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { PageSkeleton } from './LoadingSkeleton'
import { skeletonFor } from '../routes/skeletonLayout'
import { useAuth } from '../AuthContext'
import './AdminLayout.css'

const ICONS = {
  overview: 'M4 13h6V4H4zm10 7h6v-9h-6zM4 20h6v-4H4zm10-11h6V4h-6z',
  users: 'M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6M21 19v-1a4 4 0 0 0-3-3.8M15.5 4.2a3 3 0 0 1 0 5.6',
  analyses: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 17v-3m4 3v-6m4 6v-2',
  agreements: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  documents: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  shield: 'M12 3 5 6v5c0 4.4 3 8.3 7 9.5 4-1.2 7-5.1 7-9.5V6zm-3 9 2 2 4-4',
  back: 'M19 12H5m6-6-6 6 6 6',
}

function Icon({ name }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  )
}

const LINKS = [
  { to: '/admin', label: 'Overview', icon: 'overview', end: true },
  { to: '/admin/users', label: 'Users', icon: 'users' },
  { to: '/admin/analyses', label: 'Analyses', icon: 'analyses' },
  { to: '/admin/agreements', label: 'Saved agreements', icon: 'agreements' },
  { to: '/admin/documents', label: 'Documents', icon: 'documents' },
]

/** The admin console: its own sidebar beside every admin page, apart from the member app. */
export default function AdminLayout({ children }) {
  const { user } = useAuth()
  const location = useLocation()
  return (
    <div className="admin-console">
      <aside className="admin-console__sidebar" aria-label="Admin console">
        <div className="admin-console__brand">
          <span className="admin-console__badge">
            <Icon name="shield" />
          </span>
          <span>
            <strong>Admin console</strong>
            {user?.name && <small>Signed in as {user.name}</small>}
          </span>
        </div>
        <nav className="admin-console__nav" aria-label="Administration">
          {LINKS.map(link => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) => `admin-console__link${isActive ? ' is-active' : ''}`}
            >
              <Icon name={link.icon} />
              <span>{link.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="admin-console__foot">
          <p>Document content stays private to its owner. Admins see names and dates only.</p>
          <Link to="/" className="admin-console__back">
            <Icon name="back" />
            Back to Plainsight
          </Link>
        </div>
      </aside>
      <div className="admin-console__main">
        {/* The sidebar stays while the next admin page loads; only the content area shows an outline. */}
        <Suspense fallback={<PageSkeleton layout={skeletonFor(location.pathname, true).layout} />}>{children}</Suspense>
      </div>
    </div>
  )
}
