import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import api, { getErrorMessage } from './services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState('')

  const logout = useCallback(() => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
    setAuthError('')
  }, [])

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
      if (error.response?.status !== 401) setAuthError(getErrorMessage(error, 'Could not restore your session. Please retry.'))
    } finally {
      setLoading(false)
    }
  }, [refreshUser])

  useEffect(() => {
    window.addEventListener('auth:expired', logout)
    const syncSession = event => {
      if (event.key === 'token') restoreSession()
    }
    window.addEventListener('storage', syncSession)
    restoreSession()
    return () => {
      window.removeEventListener('auth:expired', logout)
      window.removeEventListener('storage', syncSession)
    }
  }, [logout, restoreSession])

  const authenticate = async (path, data) => {
    const res = await api.post(path, data)
    localStorage.setItem('token', res.data.token)
    localStorage.setItem('user', JSON.stringify(res.data.user))
    setUser(res.data.user)
    setAuthError('')
    return res.data.user
  }

  return (
    <AuthContext.Provider value={{ user, loading, authError, restoreSession,
      login: (email, password) => authenticate('/auth/login', { email, password }),
      register: data => authenticate('/auth/register', data), logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
