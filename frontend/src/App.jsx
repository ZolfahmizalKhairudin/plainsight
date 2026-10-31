import MobileWelcome from './components/MobileWelcome'
import MemberHome from './pages/MemberHome'
import SiteFooter from './components/SiteFooter'
import SavedAgreements from './pages/admin/SavedAgreements'

import CreateAgreement from './pages/CreateAgreement'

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

import AdminAnalyses from './pages/admin/Analyses'

import './index.css'
import './liquid-glass.css'
import './AppRefresh.css'
import './LiquidGlass.css'
import './Readability.css'
import './ReviewTools.css'



function SessionState() {

  const { authError, restoreSession } = useAuth()

  return <div className="page-container" role="status">

    {authError ? <><p className="alert alert--error">{authError}</p><button className="btn btn--primary" onClick={restoreSession}>Retry</button></> : <p>Loading your session…</p>}

  </div>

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

  if (!user.is_admin) return <Navigate to="/profile" replace />

  return children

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

export default function App() {

  return (

    <AuthProvider>
      <MobileWelcome>

      <BrowserRouter>

        <Navbar />

        <main className="app-main">

          <Routes>

            <Route path="/"         element={<HomeRoute />} />

            <Route path="/login"    element={<GuestRoute><Login /></GuestRoute>} />

            <Route path="/verify-email-change" element={<VerifyEmailChange />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/signup"   element={<GuestRoute><Signup /></GuestRoute>} />

            <Route path="/analyse"  element={<PrivateRoute><Analyse /></PrivateRoute>} />

            <Route path="/compare" element={<PrivateRoute><Compare /></PrivateRoute>} />
            <Route path="/results"  element={<PrivateRoute><Results /></PrivateRoute>} />

            <Route path="/results/:id" element={<PrivateRoute><ResultDetail /></PrivateRoute>} />

            <Route path="/profile"  element={<PrivateRoute><Profile /></PrivateRoute>} />

            <Route path="/settings" element={<PrivateRoute><Settings /></PrivateRoute>} />

            <Route path="/admin"         element={<AdminRoute><AdminDashboard /></AdminRoute>} />

            <Route path="/admin/users"   element={<AdminRoute><AdminUsers /></AdminRoute>} />

            <Route path="/admin/users/:id/edit" element={<AdminRoute><AdminEditUser /></AdminRoute>} />

            <Route path="/admin/analyses/:id" element={<AdminRoute><ResultDetail admin /></AdminRoute>} />

            <Route path="/admin/analyses" element={<AdminRoute><AdminAnalyses /></AdminRoute>} />

            <Route path="*" element={<Navigate to="/" replace />} />

          <Route path="/results/:id/chat" element={<PrivateRoute><ContractChat /></PrivateRoute>} />

            <Route path="/admin/analyses/:id/chat" element={<AdminRoute><ContractChat admin /></AdminRoute>} />

          <Route path="/agreements" element={<PrivateRoute><CreateAgreement /></PrivateRoute>} />

          <Route path="/admin/agreements" element={<AdminRoute><SavedAgreements /></AdminRoute>} />

            <Route path="/admin/agreements/:id" element={<AdminRoute><SavedAgreements /></AdminRoute>} />

          </Routes>

        </main>
        <SiteFooter />

      </BrowserRouter>

      </MobileWelcome>
    </AuthProvider>

  )

}

