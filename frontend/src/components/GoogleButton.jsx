import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { getErrorMessage } from '../services/api'

// "Continue with Google": Google's own button, so Plainsight never sees the Google password.
// Google hands back a signed ID token, which the backend checks before signing the person in.
const clientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim()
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

export default function GoogleButton({ text = 'continue_with', onError }) {
  const slot = useRef(null)
  const { googleSignIn } = useAuth()
  const navigate = useNavigate()
  // The latest handlers, so Google's one-time callback never calls a stale render's.
  const handlers = useRef({})
  handlers.current = { googleSignIn, navigate, onError }

  useEffect(() => {
    if (!clientId) return
    let active = true
    loadGoogle()
      .then(google => {
        if (!active || !slot.current) return
        google.accounts.id.initialize({
          client_id: clientId,
          callback: async ({ credential }) => {
            const { googleSignIn, navigate, onError } = handlers.current
            try {
              await googleSignIn(credential)
              navigate('/', { state: { animateWelcome: true } })
            } catch (err) {
              onError?.(getErrorMessage(err, 'Google sign-in failed. Try again.'))
            }
          },
        })
        google.accounts.id.renderButton(slot.current, {
          type: 'standard',
          theme: document.documentElement.dataset.theme === 'dark' ? 'filled_black' : 'outline',
          size: 'large',
          text,
          shape: 'pill',
          logo_alignment: 'center',
          width: Math.min(400, Math.round(slot.current.getBoundingClientRect().width)) || 320,
        })
      })
      .catch(() => active && handlers.current.onError?.('Google sign-in could not load. Use your email instead.'))
    return () => {
      active = false
    }
  }, [text])

  if (!clientId) return null
  return (
    <div className="google-sign-in">
      <div className="google-sign-in__button" ref={slot} />
      <p className="google-sign-in__divider">
        <span>or</span>
      </p>
    </div>
  )
}
