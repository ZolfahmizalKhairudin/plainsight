import { useEffect, useRef, useState } from 'react'
import './BackToTop.css'

const RADIUS = 22
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

/**
 * Back to top, as a reading ring: the ring fills as you read, the middle shows
 * how far you are, and on hover or focus the number turns into an arrow.
 * It appears once the page has been scrolled and rewinds as it takes you up.
 */
export default function BackToTop() {
  const [progress, setProgress] = useState(0)
  const [visible, setVisible] = useState(false)
  const [lifting, setLifting] = useState(false)
  const frame = useRef(0)

  useEffect(() => {
    const update = () => {
      frame.current = 0
      const root = document.scrollingElement || document.documentElement
      const max = Math.max(1, root.scrollHeight - window.innerHeight)
      const y = Math.min(max, Math.max(0, window.scrollY))
      setProgress(y / max)
      setVisible(y > Math.min(480, window.innerHeight * 0.6))
      if (y < 4) setLifting(false)
    }
    const onScroll = () => {
      if (!frame.current) frame.current = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame.current)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  const goToTop = () => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setLifting(!reduceMotion)
    document.querySelector('.navbar a')?.focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'instant' : 'smooth' })
  }

  const percent = Math.round(progress * 100)
  const done = percent >= 99
  return (
    <button
      type="button"
      className="back-to-top"
      data-visible={visible || undefined}
      data-done={done || undefined}
      data-lifting={lifting || undefined}
      aria-label={`Back to top. You have read ${percent}% of this page.`}
      title="Back to top"
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
      onClick={goToTop}
    >
      <svg className="back-to-top__ring" viewBox="0 0 52 52" aria-hidden="true">
        <circle className="back-to-top__track" cx="26" cy="26" r={RADIUS} />
        <circle
          className="back-to-top__fill"
          cx="26"
          cy="26"
          r={RADIUS}
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
        />
      </svg>
      <span className="back-to-top__face" aria-hidden="true">
        <span className="back-to-top__percent">{done ? 'Top' : `${percent}%`}</span>
        <svg className="back-to-top__arrow" viewBox="0 0 24 24" width="18" height="18">
          <path d="M12 19V5m-6 6 6-6 6 6" />
        </svg>
      </span>
    </button>
  )
}
