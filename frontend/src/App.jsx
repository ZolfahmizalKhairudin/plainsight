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

// The guest landing page is loaded on demand, so signed-in members never download it.
const Landing = lazy(() => import('./pages/Landing'))
const SavedAgreements = lazy(() => import('./pages/admin/SavedAgreements'))
const AdminAnalyses = lazy(() => import('./pages/admin/Analyses'))
const AdminDocuments = lazy(() => import('./pages/admin/Documents'))
const MemberHome = lazy(() => import('./pages/MemberHome'))
const CreateAgreement = lazy(() => import('./pages/CreateAgreement'))
const DocumentEditor = lazy(() => import('./pages/DocumentEditor'))
const ContractChat = lazy(() => import('./pages/ContractChat'))
const Login = lazy(() => import('./pages/Login'))
const Signup = lazy(() => import('./pages/Signup'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'))
const VerifyEmailChange = lazy(() => import('./pages/VerifyEmailChange'))
const Analyse = lazy(() => import('./pages/Analyse'))
const Compare = lazy(() => import('./pages/Compare'))
const Results = lazy(() => import('./pages/Results'))
const ResultDetail = lazy(() => import('./pages/ResultDetail'))
const Profile = lazy(() => import('./pages/Profile'))
const Settings = lazy(() => import('./pages/Settings'))
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'))
const AdminUsers = lazy(() => import('./pages/admin/Users'))
const AdminEditUser = lazy(() => import('./pages/admin/EditUser'))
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
