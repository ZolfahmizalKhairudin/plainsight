import { lazy, Suspense } from 'react'
import PressButton from './components/PressButton'
import { PageSkeleton } from './components/LoadingSkeleton'
import MobileWelcome from './components/MobileWelcome'
import SiteFooter from './components/SiteFooter'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './AuthContext'
import Navbar from './components/Navbar'
// Global styles: our base, then the glass library, then the rules that refine both.
import './styles/tokens.css'
import './styles/elements.css'
import './styles/layout.css'
import './styles/forms.css'
import './styles/feedback.css'
import './styles/badges.css'
import './styles/dialogs.css'
import './styles/base.css'
import '@zakisheriff/liquid-glass/styles.css'
import './styles/finish.css'
import './styles/surfaces.css'
import './styles/navbar.css'
import './styles/toggles.css'
import './styles/fields.css'
import './styles/buttons.css'

// Every page is loaded on demand, so visitors only download the page they open.
// The guest landing page never reaches signed-in members.
const pages = {
  Landing: () => import('./pages/Landing'),
  MemberHome: () => import('./pages/MemberHome'),
  Login: () => import('./pages/Login'),
  Signup: () => import('./pages/Signup'),
  ForgotPassword: () => import('./pages/ForgotPassword'),
  VerifyEmailChange: () => import('./pages/VerifyEmailChange'),
  Analyse: () => import('./pages/Analyse'),
  Compare: () => import('./pages/Compare'),
  Results: () => import('./pages/Results'),
  ResultDetail: () => import('./pages/ResultDetail'),
  ContractChat: () => import('./pages/ContractChat'),
  CreateAgreement: () => import('./pages/CreateAgreement'),
  DocumentEditor: () => import('./pages/DocumentEditor'),
  Profile: () => import('./pages/Profile'),
  Settings: () => import('./pages/Settings'),
  AdminDashboard: () => import('./pages/admin/Dashboard'),
  AdminUsers: () => import('./pages/admin/Users'),
  AdminEditUser: () => import('./pages/admin/EditUser'),
  AdminAnalyses: () => import('./pages/admin/Analyses'),
  SavedAgreements: () => import('./pages/admin/SavedAgreements'),
  AdminDocuments: () => import('./pages/admin/Documents'),
}
const Landing = lazy(pages.Landing)
const MemberHome = lazy(pages.MemberHome)
const Login = lazy(pages.Login)
const Signup = lazy(pages.Signup)
const ForgotPassword = lazy(pages.ForgotPassword)
const VerifyEmailChange = lazy(pages.VerifyEmailChange)
const Analyse = lazy(pages.Analyse)
const Compare = lazy(pages.Compare)
const Results = lazy(pages.Results)
const ResultDetail = lazy(pages.ResultDetail)
const ContractChat = lazy(pages.ContractChat)
const CreateAgreement = lazy(pages.CreateAgreement)
const DocumentEditor = lazy(pages.DocumentEditor)
const Profile = lazy(pages.Profile)
const Settings = lazy(pages.Settings)
const AdminDashboard = lazy(pages.AdminDashboard)
const AdminUsers = lazy(pages.AdminUsers)
const AdminEditUser = lazy(pages.AdminEditUser)
const AdminAnalyses = lazy(pages.AdminAnalyses)
const SavedAgreements = lazy(pages.SavedAgreements)
const AdminDocuments = lazy(pages.AdminDocuments)

// Which page a first visit to a URL will show. Matches the routes below.
function firstPage(pathname, signedIn) {
  const path = pathname.replace(/\/+$/, '') || '/'
  if (path === '/') return signedIn ? 'MemberHome' : 'Landing'
  const guest = { '/login': 'Login', '/signup': 'Signup' }[path]
  if (guest) return signedIn ? 'MemberHome' : guest
  const open = { '/forgot-password': 'ForgotPassword', '/verify-email-change': 'VerifyEmailChange' }[path]
  if (open) return open
  if (!signedIn) return 'Login'
  const fixed = {
    '/analyse': 'Analyse',
    '/compare': 'Compare',
    '/results': 'Results',
    '/agreements': 'CreateAgreement',
    '/editor': 'DocumentEditor',
    '/profile': 'Profile',
    '/settings': 'Settings',
    '/admin': 'AdminDashboard',
    '/admin/users': 'AdminUsers',
    '/admin/analyses': 'AdminAnalyses',
    '/admin/agreements': 'SavedAgreements',
    '/admin/documents': 'AdminDocuments',
  }[path]
  if (fixed) return fixed
  if (/^\/results\/[^/]+\/chat$/.test(path)) return 'ContractChat'
  if (/^\/results\/[^/]+$/.test(path)) return 'ResultDetail'
  if (/^\/admin\/users\/[^/]+\/edit$/.test(path)) return 'AdminEditUser'
  return null
}

// Start downloading the first page while the session is still being restored,
// instead of waiting for the session check to finish before asking for the page.
try {
  const page = firstPage(window.location.pathname, !!localStorage.getItem('token'))
  if (page) pages[page]().catch(() => {})
} catch {
  /* Storage can be unavailable; the page then loads when its route renders, as before. */
}
function SessionState({ layout }) {
  const { authError, restoreSession } = useAuth()
  if (!authError) return <PageSkeleton layout={layout} label="Loading your session…" />
  return (
    <div className="page-container">
      <p className="alert alert--error" role="alert">
        {authError}
      </p>
      <PressButton className="btn btn--primary" onClick={restoreSession}>
        Retry
      </PressButton>
    </div>
  )
}

function PrivateRoute({ children, layout }) {
  const { user, loading, authError } = useAuth()
  if (loading || authError) return <SessionState layout={layout} />
  return user ? children : <Navigate to="/login" replace />
}

function AdminRoute({ children, layout }) {
  const { user, loading, authError } = useAuth()
  if (loading || authError) return <SessionState layout={layout} />
  if (!user) return <Navigate to="/login" replace />
  return user.is_admin ? children : <Navigate to="/profile" replace />
}

function GuestRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <SessionState layout="auth" />
  return !user ? children : <Navigate to="/" replace />
}

function HomeRoute() {
  const { user, loading, authError } = useAuth()
  if (loading || authError) return <SessionState layout="profile" />
  return user ? <MemberHome key={user.id} /> : <Landing />
}

const privatePages = [
  ['/analyse', <Analyse />, 'fields'],
  ['/compare', <Compare />, 'fields'],
  ['/results', <Results />],
  ['/results/:id', <ResultDetail />, 'document'],
  ['/results/:id/chat', <ContractChat />, 'chat'],
  ['/agreements', <CreateAgreement />, 'document'],
  ['/editor', <DocumentEditor />, 'document'],
  ['/profile', <Profile />, 'profile'],
  ['/settings', <Settings />, 'fields'],
]

const adminPages = [
  ['/admin', <AdminDashboard />, 'dashboard'],
  ['/admin/users', <AdminUsers />],
  ['/admin/users/:id/edit', <AdminEditUser />, 'fields'],
  ['/admin/analyses', <AdminAnalyses />],
  ['/admin/agreements', <SavedAgreements />],
  ['/admin/documents', <AdminDocuments />],
]

// Old content links return to administration without exposing user documents.
const retiredAdminViews = ['/admin/analyses/:id', '/admin/analyses/:id/chat', '/admin/agreements/:id']

export default function App() {
  return (
    <AuthProvider>
      <MobileWelcome>
        <BrowserRouter>
          <Navbar />
          <main className="app-main">
            <Suspense fallback={<PageSkeleton label="Loading page…" />}>
              <Routes>
                <Route path="/" element={<HomeRoute />} />
                <Route
                  path="/login"
                  element={
                    <GuestRoute>
                      <Login />
                    </GuestRoute>
                  }
                />
                <Route
                  path="/signup"
                  element={
                    <GuestRoute>
                      <Signup />
                    </GuestRoute>
                  }
                />
                <Route path="/verify-email-change" element={<VerifyEmailChange />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                {privatePages.map(([path, page, layout]) => (
                  <Route key={path} path={path} element={<PrivateRoute layout={layout}>{page}</PrivateRoute>} />
                ))}
                {adminPages.map(([path, page, layout]) => (
                  <Route key={path} path={path} element={<AdminRoute layout={layout}>{page}</AdminRoute>} />
                ))}
                {retiredAdminViews.map(path => (
                  <Route
                    key={path}
                    path={path}
                    element={
                      <AdminRoute>
                        <Navigate to="/admin" replace />
                      </AdminRoute>
                    }
                  />
                ))}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </main>
          <SiteFooter />
        </BrowserRouter>
      </MobileWelcome>
    </AuthProvider>
  )
}
