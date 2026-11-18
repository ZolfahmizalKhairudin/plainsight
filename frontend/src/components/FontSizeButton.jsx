import PressButton from './PressButton'
import { useState } from 'react'
import { TEXT_SIZES, useTextSize } from '../services/readingPreferences'
import './FontSizeButton.css'

export default function FontSizeButton() {
  const { size, setSize } = useTextSize()
  const [notice, setNotice] = useState('')
  const index = TEXT_SIZES.findIndex(item => item.id === size)
  const current = TEXT_SIZES[index]
  const next = TEXT_SIZES[(index + 1) % TEXT_SIZES.length]
  return (
    <div className="navbar-font-size">
      <PressButton
        type="button"
        className="btn-icon navbar-font-size__button"
        data-size={size}
        aria-label={`Font size: ${current.label}. Change to ${next.label}`}
        title={`Font size: ${current.label} — click for ${next.label}`}
        onClick={() => {
          const saved = setSize(next.id)
          setNotice(
            saved
              ? `Font size: ${next.label}`
              : `Font size: ${next.label}. Changed for this visit; your browser couldn’t save the preference.`
          )
        }}
      >
        <span className="navbar-font-size__icon" aria-hidden="true">
          A
        </span>
      </PressButton>
      <span
        className={notice.includes('visit') ? 'navbar-font-size__notice' : 'navbar-font-size__status'}
        role="status"
      >
        {notice}
      </span>
    </div>
  )
}
