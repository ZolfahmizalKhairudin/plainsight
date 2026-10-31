import { useEffect, useId, useRef, useState } from 'react'
import { useTheme } from '../services/theme'
import './NavbarTheme.css'

const MODES = [{ id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }, { id: 'system', label: 'System' }]
function ModeIcon({ mode }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    {mode === 'light' ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></> : mode === 'dark' ? <path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z" /> : <><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8m-4-4v4" /></>}
  </svg>
}
export default function ThemePicker() {
  const { mode, setMode } = useTheme()
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  const trigger = useRef(null)
  const id = useId()
  useEffect(() => {
    if (!open) return
    root.current?.querySelector('[aria-pressed="true"]')?.focus()
    const outside = event => { if (!root.current?.contains(event.target)) setOpen(false) }
    const escape = event => {
      if (event.key === 'Escape') { setOpen(false); trigger.current?.focus() }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  return <div ref={root} className={`theme-picker${open ? ' is-open' : ''}`} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}>
    <div id={id} role="group" aria-label="Display mode" aria-hidden={!open} inert={!open ? '' : undefined} className="theme-picker__options">
      {MODES.map(item => <button key={item.id} type="button" className="btn-icon theme-picker__option" aria-label={`${item.label} mode`} title={`${item.label} mode`} aria-pressed={mode === item.id} onClick={() => { setMode(item.id); setOpen(false); trigger.current?.focus() }}><ModeIcon mode={item.id} /></button>)}
    </div>
    <button ref={trigger} type="button" className="btn-icon theme-picker__trigger" aria-label={`Display mode: ${mode}`} title={`Display mode: ${mode}`} aria-expanded={open} aria-controls={id} onClick={() => setOpen(value => !value)}><ModeIcon mode={mode} /></button>
  </div>
}
