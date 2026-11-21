import { useCallback, useEffect, useRef, useState } from 'react'
import { addNotice, NOTIFY_EVENT } from '../services/notify'
import './Toaster.css'

const ICONS = {
  success: 'm5 12 4 4L19 6',
  error: 'M12 8v5m0 3.5v.5M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0',
  info: 'M12 11v6m0-9.5v.5M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18',
}

function Notice({ notice, onDone }) {
  const [leaving, setLeaving] = useState(false)
  const timer = useRef(0)
  const close = useCallback(() => setLeaving(true), [])
  const start = useCallback(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(close, notice.duration)
  }, [close, notice.duration])

  useEffect(() => {
    start()
    return () => clearTimeout(timer.current)
  }, [start])

  return (
    <li
      className={`ps-toast ps-toast--${notice.tone}`}
      data-leaving={leaving ? '' : undefined}
      role={notice.tone === 'error' ? 'alert' : 'status'}
      onMouseEnter={() => clearTimeout(timer.current)}
      onMouseLeave={start}
      onFocus={() => clearTimeout(timer.current)}
      onBlur={start}
      onAnimationEnd={event => leaving && event.target === event.currentTarget && onDone(notice.id)}
    >
      <span className="ps-toast__icon" aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={ICONS[notice.tone]} />
        </svg>
      </span>
      <p className="ps-toast__message">{notice.message}</p>
      <button type="button" className="ps-toast__close" aria-label="Dismiss notice" onClick={close}>
        <svg
          viewBox="0 0 24 24"
          width="14"
          height="14"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
      <span className="ps-toast__timer" style={{ animationDuration: `${notice.duration}ms` }} aria-hidden="true" />
    </li>
  )
}

/** Shows notices sent with notify(), stacked at the bottom right (bottom centre on phones). */
export default function Toaster() {
  const [notices, setNotices] = useState([])
  useEffect(() => {
    const add = event => setNotices(list => addNotice(list, event.detail))
    window.addEventListener(NOTIFY_EVENT, add)
    return () => window.removeEventListener(NOTIFY_EVENT, add)
  }, [])
  const remove = useCallback(id => setNotices(list => list.filter(item => item.id !== id)), [])
  return (
    <ol className="ps-toaster" aria-label="Notifications">
      {notices.map(notice => (
        <Notice key={notice.id} notice={notice} onDone={remove} />
      ))}
    </ol>
  )
}
