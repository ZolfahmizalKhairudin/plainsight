import { useEffect, useState } from 'react'
import './RollingNumber.css'

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

/**
 * A number whose digits roll into place like an odometer.
 * Screen readers get the plain value; the moving strips are hidden from them.
 * Pass `decorative` when the parent already announces the value.
 */
export default function RollingNumber({ value, decorative = false, className = '' }) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(frame)
  }, [])
  const text = String(value ?? '')
  return (
    <span className={`rolling-number ${className}`}>
      {!decorative && <span className="rolling-number__value">{text}</span>}
      <span className="rolling-number__strips" aria-hidden="true">
        {[...text].map((char, index) =>
          /\d/.test(char) ? (
            <span className="rolling-number__digit" key={`${index}-${text.length}`}>
              <span
                className="rolling-number__strip"
                style={{ '--digit': shown ? Number(char) : 0, '--delay': `${index * 70}ms` }}
              >
                {DIGITS.map(digit => (
                  <span key={digit}>{digit}</span>
                ))}
              </span>
            </span>
          ) : (
            <span key={`${index}-${char}`}>{char}</span>
          )
        )}
      </span>
    </span>
  )
}
