import PressButton from './PressButton'
import { useTheme } from '../services/theme'
import './NavbarTheme.css'
import SwapIcon from './SwapIcon'

const MODES = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
]
function ModeIcon({ mode }) {
  return (
    <SwapIcon name={mode === 'light' ? 'sun' : mode === 'dark' ? 'moon' : 'monitor'} size={18} />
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
