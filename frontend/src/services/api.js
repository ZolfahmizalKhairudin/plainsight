import axios from 'axios'

const baseURL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')
const api = axios.create({ baseURL, timeout: 90000 })

export function assetUrl(path) {
  if (!path) return null
  return `${baseURL.replace(/\/api$/, '')}/uploads/${path}`
}

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const detail = error.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail))
    return detail
      .map(item => {
        const field = item.loc?.filter(part => part !== 'body').join('.')
        return `${field ? `${field}: ` : ''}${item.msg || 'Invalid value'}`
      })
      .join('; ')
  if (!error.response && error.request)
    return 'Cannot reach the server. Check that the backend is running and try again.'
  return fallback
}

api.interceptors.request.use(config => {
  const token = localStorage.getItem('token')
  const publicAuth =
    [
      '/auth/login',
      '/auth/register',
      '/auth/signup-code',
      '/auth/forgot-password',
      '/auth/reset-password',
      '/auth/username-availability',
    ].includes(config.url) || config.url?.startsWith('/auth/email-change/link/')
  if (token && !publicAuth) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  res => res,
  error => {
    // A rejected login is a form error. A late response from an old session must
    // not clear a newer login's token.
    const token = localStorage.getItem('token')
    if (error.response?.status === 401 && token && error.config?.headers?.Authorization === `Bearer ${token}`) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      window.dispatchEvent(new Event('auth:expired'))
    }
    return Promise.reject(error)
  }
)

export default api
