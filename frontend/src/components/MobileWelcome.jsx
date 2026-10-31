import { useEffect, useState } from 'react'
import { useAuth } from '../AuthContext'

/** Keep the HTML boot splash only until the document and initial session are ready. */
export default function MobileWelcome({ children }) {
  const { loading } = useAuth()
  const [booting, setBooting] = useState(() => !!document.getElementById('initial-splash'))
  useEffect(() => {
    if (loading || !booting) return
    let frame = 0
    const finish = () => {
      frame = requestAnimationFrame(() => {
        document.getElementById('initial-splash')?.remove()
        setBooting(false)
      })
    }
    if (document.readyState === 'complete') finish()
    else window.addEventListener('load', finish, { once: true })
    return () => {
      window.removeEventListener('load', finish)
      cancelAnimationFrame(frame)
    }
  }, [loading, booting])
  return <div style={{ display: 'contents' }} aria-busy={booting} inert={booting ? '' : undefined}>{children}</div>
}
