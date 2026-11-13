import SavedAgreements from './pages/admin/SavedAgreements'
import AdminAnalyses from './pages/admin/Analyses'
import AdminDocuments from './pages/admin/Documents'
import MobileWelcome from './components/MobileWelcome'
import MemberHome from './pages/MemberHome'
import SiteFooter from './components/SiteFooter'
import CreateAgreement from './pages/CreateAgreement'
import DocumentEditor from './pages/DocumentEditor'
import ContractChat from './pages/ContractChat'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './AuthContext'
import Navbar from './components/Navbar'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Signup from './pages/Signup'
import ForgotPassword from './pages/ForgotPassword'
import VerifyEmailChange from './pages/VerifyEmailChange'
import Analyse from './pages/Analyse'
import Compare from './pages/Compare'
import Results from './pages/Results'
import ResultDetail from './pages/ResultDetail'
import Profile from './pages/Profile'
import Settings from './pages/Settings'
import AdminDashboard from './pages/admin/Dashboard'
import AdminUsers from './pages/admin/Users'
import AdminEditUser from './pages/admin/EditUser'
import './index.css'
import './liquid-glass.css'
import './AppRefresh.css'
import './LiquidGlass.css'
import './Readability.css'
import './ReviewTools.css'
import './BenchoRefresh.css'
import './InterfacePolish.css'
import './VersionFour.css'

function SessionState() {
  const { authError, restoreSession } = useAuth()
  return (
    <div className="page-container" role="status">
      {authError ? (
        <>
          <p className="alert alert--error">{authError}</p>
          <button className="btn btn--primary" onClick={restoreSession}>Retry</button>
        </>
      ) : <p>Loading your session…</p>}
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
const retiredAdminViews = [
  '/admin/analyses/:id',
  '/admin/analyses/:id/chat',
  '/admin/agreements/:id',
]

export default function App() {
  return (
    <AuthProvider>
      <MobileWelcome>
        <BrowserRouter>
          <Navbar />
          <main className="app-main">
            <Routes>
              <Route path="/" element={<HomeRoute />} />
              <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
              <Route path="/signup" element={<GuestRoute><Signup /></GuestRoute>} />
              <Route path="/verify-email-change" element={<VerifyEmailChange />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              {privatePages.map(([path, page]) => (
                <Route key={path} path={path} element={<PrivateRoute>{page}</PrivateRoute>} />
              ))}
              {adminPages.map(([path, page]) => (
                <Route key={path} path={path} element={<AdminRoute>{page}</AdminRoute>} />
              ))}
              {retiredAdminViews.map(path => (
                <Route key={path} path={path} element={<AdminRoute><Navigate to="/admin" replace /></AdminRoute>} />
              ))}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <SiteFooter />
        </BrowserRouter>
      </MobileWelcome>
    </AuthProvider>
  )
}
