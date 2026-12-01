import { useCallback, useEffect, useRef, useState } from 'react'
import { addNotice, NOTIFY_EVENT } from '../services/notify'
import './Toaster.css'
import Icon from './Icon'

const TONE_ICON = { success: 'check', error: 'warning', info: 'info' }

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
        <Icon name={TONE_ICON[notice.tone]} size={16} />
      </span>
      <p className="ps-toast__message">{notice.message}</p>
      <button type="button" className="ps-toast__close" aria-label="Dismiss notice" onClick={close}>
        <Icon name="x" size={14} />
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
