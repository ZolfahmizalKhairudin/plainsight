import { lazy, Suspense, useEffect, useRef } from 'react'
import PressButton from './components/PressButton'
import { RouteSkeleton } from './components/LoadingSkeleton'
import MobileWelcome from './components/MobileWelcome'
import SiteFooter from './components/SiteFooter'
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigationType } from 'react-router-dom'
import RouteBoundary from './components/RouteBoundary'
import { NotFound } from './pages/StatusPage'
import { AuthProvider, useAuth } from './AuthContext'
import Navbar from './components/Navbar'
import CommandPalette from './components/CommandPalette'
import { useSpotlight } from './services/pointerEffects'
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
import './styles/studio.css'
import './styles/motion.css'
import { firstPage } from './routes/firstPage'
import Toaster from './components/Toaster'

// Every page is loaded on demand, so visitors only download the page they open.
// The guest landing page never reaches signed-in members.
const pages = {
  Landing: () => import('./pages/Landing'),
  MemberHome: () => import('./pages/MemberHome'),
  Login: () => import('./pages/Login'),
  Signup: () => import('./pages/Signup'),
  ForgotPassword: () => import('./pages/ForgotPassword'),
  VerifyEmailChange: () => import('./pages/VerifyEmailChange'),
  Privacy: () => import('./pages/legal/Privacy'),
  Terms: () => import('./pages/legal/Terms'),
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
const Privacy = lazy(pages.Privacy)
const Terms = lazy(pages.Terms)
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
// The admin console frame loads only for admins, with their first admin page.
const AdminLayout = lazy(() => import('./components/AdminLayout'))

// Start downloading the first page while the session is still being restored,
// instead of waiting for the session check to finish before asking for the page.
try {
  const page = firstPage(window.location.pathname, !!localStorage.getItem('token'))
  if (page) pages[page]().catch(() => {})
} catch {
  /* Storage can be unavailable; the page then loads when its route renders, as before. */
}
// While the session is checked, the page at this address shows as an outline of itself.
function SessionState() {
  const { authError, restoreSession } = useAuth()
  if (!authError) return <RouteSkeleton label="Loading your session…" />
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

function PrivateRoute({ children }) {
  const { user, loading, authError } = useAuth()
  if (loading || authError) return <SessionState />
  return user ? children : <Navigate to="/login" replace />
}

function AdminRoute({ children }) {
  const { user, loading, authError } = useAuth()
  if (loading || authError) return <SessionState />
  if (!user) return <Navigate to="/login" replace />
  return user.is_admin ? children : <Navigate to="/profile" replace />
}

function GuestRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <SessionState />
  return !user ? children : <Navigate to="/" replace />
}

function HomeRoute() {
  const { user, loading, authError } = useAuth()
  if (loading || authError) return <SessionState />
  return user ? <MemberHome key={user.id} /> : <Landing />
}

const privatePages = [
  ['/analyse', <Analyse />],
  ['/compare', <Compare />],
  ['/results', <Results />],
  ['/results/:id', <ResultDetail />],
  ['/results/:id/chat', <ContractChat />],
  ['/agreements', <CreateAgreement />],
  ['/editor', <DocumentEditor />],
  ['/profile', <Profile />],
  ['/settings', <Settings />],
]

const adminPages = [
  ['/admin', <AdminDashboard />],
  ['/admin/users', <AdminUsers />],
  ['/admin/users/:id/edit', <AdminEditUser />],
  ['/admin/analyses', <AdminAnalyses />],
  ['/admin/agreements', <SavedAgreements />],
  ['/admin/documents', <AdminDocuments />],
]

// Old content links return to administration without exposing user documents.
const retiredAdminViews = ['/admin/analyses/:id', '/admin/analyses/:id/chat', '/admin/agreements/:id']

// A fresh boundary per address, so leaving a page that failed to load clears the error.
function PageBoundary({ children }) {
  const { pathname } = useLocation()
  return <RouteBoundary key={pathname}>{children}</RouteBoundary>
}

function AppEffects() {
  useSpotlight()
  // The first page appears from behind the splash, so it skips the fade-in. A fade from opacity 0
  // also hides the page's main content from the browser's load timing until the fade ends.
  const { key } = useLocation()
  const type = useNavigationType()
  const first = useRef(key)
  useEffect(() => {
    if (key !== first.current && type !== 'REPLACE') document.documentElement.dataset.navigated = ''
  }, [key, type])
  return <div className="scroll-progress" aria-hidden="true" />
}

export default function App() {
  return (
    <AuthProvider>
      <MobileWelcome>
        <BrowserRouter>
          <AppEffects />
          <Navbar />
          <CommandPalette />
          <Toaster />
          <main className="app-main">
            <PageBoundary>
              <Suspense fallback={<RouteSkeleton />}>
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
                  <Route path="/privacy" element={<Privacy />} />
                  <Route path="/terms" element={<Terms />} />
                  {privatePages.map(([path, page]) => (
                    <Route key={path} path={path} element={<PrivateRoute>{page}</PrivateRoute>} />
                  ))}
                  {adminPages.map(([path, page]) => (
                    <Route
                      key={path}
                      path={path}
                      element={
                        <AdminRoute>
                          <AdminLayout>{page}</AdminLayout>
                        </AdminRoute>
                      }
                    />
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
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </PageBoundary>
          </main>
          <SiteFooter />
        </BrowserRouter>
      </MobileWelcome>
    </AuthProvider>
  )
}
