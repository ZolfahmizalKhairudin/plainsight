import PressButton from './PressButton'
import { useTheme } from '../services/theme'
import './NavbarTheme.css'

const MODES = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
]
function ModeIcon({ mode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {mode === 'light' ? (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
        </>
      ) : mode === 'dark' ? (
        <path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z" />
      ) : (
        <>
          <rect x="3" y="4" width="18" height="13" rx="2" />
          <path d="M8 21h8m-4-4v4" />
        </>
      )}
    </svg>
  )
}
export default function ThemePicker() {
  const { mode, setMode } = useTheme()
  const index = MODES.findIndex(item => item.id === mode)
  const current = MODES[index]
  const next = MODES[(index + 1) % MODES.length]
  return (
    <div className="theme-picker">
      <PressButton
        type="button"
        className="btn-icon theme-picker__trigger"
        aria-label={`Display mode: ${current.label}. Change to ${next.label}`}
        title={`Display mode: ${current.label} — click for ${next.label}`}
        onClick={() => setMode(next.id)}
      >
        <ModeIcon mode={mode} />
      </PressButton>
      <span className="theme-picker__status" role="status">
        Display mode: {current.label}
      </span>
    </div>
  )
}
