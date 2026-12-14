import IdleSession from './components/IdleSession'
import SignOutTransition from './components/SignOutTransition'
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import api, { getErrorMessage } from './services/api'

const AuthContext = createContext(null)
const SIGN_OUT_FEEDBACK_MS = 2500

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState('')
  const [signingOut, setSigningOut] = useState(false)

  const logout = useCallback(() => {
    window.dispatchEvent(new Event('session:ending'))
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
    setAuthError('')
  }, [])

  const signOut = useCallback(() => {
    setSigningOut(true)
    logout()
  }, [logout])

  useEffect(() => {
    if (!signingOut) return
    const timer = window.setTimeout(() => setSigningOut(false), SIGN_OUT_FEEDBACK_MS)
    return () => window.clearTimeout(timer)
  }, [signingOut])

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('token')
    if (!token) return null
    const res = await api.get('/auth/me')
    if (localStorage.getItem('token') === token) {
      setUser(res.data)
      localStorage.setItem('user', JSON.stringify(res.data))
    }
    return res.data
  }, [])

  const restoreSession = useCallback(async () => {
    setLoading(true)
    setAuthError('')
    if (!localStorage.getItem('token')) {
      setUser(null)
      localStorage.removeItem('user')
      setLoading(false)
      return
    }
    try {
      await refreshUser()
    } catch (error) {
      if (error.response?.status !== 401)
        setAuthError(getErrorMessage(error, 'Could not restore your session. Please retry.'))
    } finally {
      setLoading(false)
    }
  }, [refreshUser])

  useEffect(() => {
    window.addEventListener('auth:expired', logout)
    const syncSession = event => {
      if (event.key !== 'token') return
      if (!event.newValue) {
        logout()
        return
      }
      try {
        const decode = value => JSON.parse(atob(value.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
        const old = decode(event.oldValue),
          next = decode(event.newValue)
        // A renewal in another tab must not remount an editor and lose its state.
        if (old.session_exp && old.sub === next.sub && old.pv === next.pv && old.session_exp === next.session_exp)
          return
      } catch {
        /* New login or a malformed/legacy token: restore normally. */
      }
      window.dispatchEvent(new Event('session:ending'))
      restoreSession()
    }
    window.addEventListener('storage', syncSession)
    restoreSession()
    return () => {
      window.removeEventListener('auth:expired', logout)
      window.removeEventListener('storage', syncSession)
    }
  }, [logout, restoreSession])

  const authenticate = useCallback(async (path, data) => {
    const res = await api.post(path, data)
    localStorage.setItem('token', res.data.token)
    localStorage.setItem('user', JSON.stringify(res.data.user))
    setUser(res.data.user)
    setAuthError('')
    return res.data.user
  }, [])

  // A stable value keeps every useAuth() consumer from re-rendering on unrelated provider renders.
  const value = useMemo(
    () => ({
      user,
      loading,
      authError,
      restoreSession,
      login: (email, password) => authenticate('/auth/login', { email, password }),
      register: data => authenticate('/auth/register', data),
      googleSignIn: credential => authenticate('/auth/google', { credential }),
      logout,
      signOut,
      refreshUser,
    }),
    [user, loading, authError, restoreSession, authenticate, logout, signOut, refreshUser]
  )

  return (
    <AuthContext.Provider value={value}>
      {children}
      {user && <IdleSession logout={logout} onSignOut={signOut} />}
      {signingOut && <SignOutTransition />}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
