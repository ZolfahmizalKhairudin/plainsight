import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { getErrorMessage } from '../services/api'
import PressButton from './PressButton'

// "Sign in with Google" in Plainsight's own button style. It opens Google's sign-in popup, so
// Plainsight never sees the Google password. Google hands back an access token, which the backend
// checks with Google (issued to our app, verified email) before signing the person in.
const clientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim()
const LABELS = { signin_with: 'Sign in with Google', signup_with: 'Sign up with Google' }
let library

function loadGoogle() {
  library ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = () => resolve(window.google)
    script.onerror = () => {
      library = undefined
      reject(new Error('Google sign-in could not load'))
    }
    document.head.appendChild(script)
  })
  return library
}

function GoogleMark() {
  return (
    <svg className="google-sign-in__mark" viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

export default function GoogleButton({ text = 'signin_with', onError }) {
  const { googleSignIn } = useAuth()
  const navigate = useNavigate()
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const tokenClient = useRef(null)
  // The latest handlers, so Google's callbacks never call a stale render's.
  const handlers = useRef({})
  handlers.current = { googleSignIn, navigate, onError }

  // Load Google's script ahead of the click: the popup must open inside the click itself,
  // or the browser's popup blocker stops it.
  useEffect(() => {
    if (!clientId) return
    let active = true
    loadGoogle()
      .then(google => {
        if (!active) return
        tokenClient.current = google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: 'openid email profile',
          callback: async response => {
            const { googleSignIn, navigate, onError } = handlers.current
            if (!response.access_token) {
              setBusy(false)
              onError?.('Google sign-in was not completed. Try again.')
              return
            }
            try {
              await googleSignIn({ access_token: response.access_token })
              navigate('/', { state: { animateWelcome: true } })
            } catch (err) {
              setBusy(false)
              onError?.(getErrorMessage(err, 'Google sign-in failed. Try again.'))
            }
          },
          // Closing the popup is a change of mind, not an error.
          error_callback: () => setBusy(false),
        })
        setReady(true)
      })
      .catch(() => active && handlers.current.onError?.('Google sign-in could not load. Use your email instead.'))
    return () => {
      active = false
    }
  }, [])

  if (!clientId) return null
  return (
    <div className="google-sign-in">
      <PressButton
        type="button"
        className="btn btn--ghost btn--full btn--lg google-sign-in__button"
        disabled={!ready || busy}
        aria-busy={busy || undefined}
        onClick={() => {
          setBusy(true)
          tokenClient.current.requestAccessToken()
        }}
      >
        <GoogleMark />
        {busy ? 'Signing in…' : LABELS[text] || LABELS.signin_with}
      </PressButton>
      <p className="google-sign-in__divider">
        <span>or</span>
      </p>
    </div>
  )
}
