import { useCallback, useEffect, useRef, useState } from 'react'
import './EmailFeedback.css'

export default function useSentFeedback() {
  const [sent, setSent] = useState(false)
  const timer = useRef(null)
  const markSent = useCallback(() => {
    clearTimeout(timer.current)
    setSent(true)
    timer.current = setTimeout(() => {
      setSent(false)
      timer.current = null
    }, 3000)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])
  return { sent, markSent }
}
