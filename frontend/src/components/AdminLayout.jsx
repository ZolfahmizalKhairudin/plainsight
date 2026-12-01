import { Suspense } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { PageSkeleton } from './LoadingSkeleton'
import { skeletonFor } from '../routes/skeletonLayout'
import { useAuth } from '../AuthContext'
import './AdminLayout.css'
import Icon from './Icon'

// Console sections, drawn with Hairline icons.
const ICONS = {
  overview: 'layout-dashboard',
  users: 'users',
  analyses: 'file-search',
  agreements: 'pencil',
  documents: 'folder',
  shield: 'shield-check',
}

function ConsoleIcon({ name }) {
  return <Icon name={ICONS[name]} size={18} />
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
            <ConsoleIcon name="shield" />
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
              <ConsoleIcon name={link.icon} />
              <span>{link.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="admin-console__foot">
          <p>Document content stays private to its owner. Admins see names and dates only.</p>
        </div>
      </aside>
      <div className="admin-console__main">
        {/* The sidebar stays while the next admin page loads; only the content area shows an outline. */}
        <Suspense fallback={<PageSkeleton layout={skeletonFor(location.pathname, true).layout} />}>{children}</Suspense>
      </div>
    </div>
  )
}
