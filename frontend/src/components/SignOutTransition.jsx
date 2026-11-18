import { useEffect, useRef } from 'react'
import './SignOutTransition.css'

export default function SignOutTransition() {
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="site-dialog sign-out-transition"
      aria-labelledby="sign-out-status"
      onCancel={event => event.preventDefault()}
    >
      <div id="sign-out-status" className="sign-out-transition__status" role="status">
        <span className="spinner" aria-hidden="true" />
        <span>Signing out…</span>
      </div>
    </dialog>
  )
}
