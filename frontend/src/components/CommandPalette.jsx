import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import api from '../services/api'
import { useTheme } from '../services/theme'
import { TEXT_SIZES, useTextSize } from '../services/readingPreferences'
import { confirmDialog } from '../services/dialogs'
import { buildCommands, filterCommands, isTyping } from '../services/commands'
import './CommandPalette.css'

export const OPEN_COMMANDS = 'plainsight:commands'
export const commandKeyLabel = () =>
  /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘' : 'Ctrl'

const RISK_WORDS = { high: 'High risk', medium: 'Medium risk', low: 'Low risk' }

/** Ctrl/⌘ K (or /) opens a search over pages, preferences and recent work. */
export default function CommandPalette() {
  const { user, signOut } = useAuth()
  const { theme, setMode } = useTheme()
  const { setSize } = useTextSize()
  const navigate = useNavigate()
  const dialogRef = useRef(null)
  const inputRef = useRef(null)
  const returnFocus = useRef(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [recent, setRecent] = useState([])
  const listId = useId()

  const show = useCallback(() => {
    returnFocus.current = document.activeElement
    setQuery('')
    setActive(0)
    setOpen(true)
  }, [])
  const hide = useCallback(() => setOpen(false), [])

  useEffect(() => {
    const onKey = event => {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (dialogRef.current?.open) hide()
        else show()
      } else if (event.key === '/' && !event.metaKey && !event.ctrlKey && !isTyping(event.target)) {
        if (document.querySelector('dialog[open]')) return
        event.preventDefault()
        show()
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener(OPEN_COMMANDS, show)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener(OPEN_COMMANDS, show)
    }
  }, [show, hide])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      inputRef.current?.focus()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  // Recent work loads each time the bar opens, so it never shows stale or another account's items.
  useEffect(() => {
    if (!open || !user) {
      setRecent([])
      return
    }
    let live = true
    Promise.allSettled([api.get('/analyses'), api.get('/agreements')]).then(([analyses, drafts]) => {
      if (!live) return
      const reports = (analyses.value?.data || []).slice(0, 4).map(item => ({
        id: `analysis:${item.id}`,
        title: item.file_name || 'Untitled analysis',
        hint: RISK_WORDS[item.risk_level] || 'Report',
        risk: item.risk_level,
        to: `/results/${item.id}`,
        keywords: 'report analysis',
      }))
      const saved = (drafts.value?.data || []).slice(0, 3).map(item => ({
        id: `draft:${item.id}`,
        title: item.title || 'Untitled draft',
        hint: 'Draft',
        to: `/agreements?draft=${item.id}&view=preview&from=history`,
        keywords: 'agreement draft',
      }))
      setRecent([...reports, ...saved])
    })
    return () => {
      live = false
    }
  }, [open, user])

  const commands = useMemo(
    () => filterCommands(buildCommands({ user, theme, textSizes: TEXT_SIZES, recent }), query),
    [user, theme, recent, query]
  )
  const current = Math.min(active, Math.max(0, commands.length - 1))

  useEffect(() => {
    dialogRef.current?.querySelector(`[data-index="${current}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [current])

  const run = async command => {
    if (!command) return
    hide()
    if (command.to) return navigate(command.to)
    const { type, value } = command.action
    if (type === 'theme') setMode(value)
    else if (type === 'text-size') setSize(value)
    else if (type === 'top') window.scrollTo({ top: 0, behavior: 'smooth' })
    else if (type === 'sign-out' && (await confirmDialog('Are you sure you want to sign out of Plainsight?'))) {
      signOut()
      navigate('/')
    }
  }

  const onKeyDown = event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((current + step + commands.length) % Math.max(1, commands.length))
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      setActive(event.key === 'Home' ? 0 : commands.length - 1)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      run(commands[current])
    } else if (event.key === 'Tab') {
      event.preventDefault()
    }
  }

  let lastGroup = null
  return (
    <dialog
      ref={dialogRef}
      className="command-bar"
      aria-label="Search Plainsight"
      onClose={() => {
        setOpen(false)
        returnFocus.current?.focus?.({ preventScroll: true })
      }}
      onClick={event => event.target === dialogRef.current && hide()}
    >
      {open && (
        <div className="command-bar__panel">
          <div className="command-bar__search">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <input
              ref={inputRef}
              role="combobox"
              aria-expanded="true"
              aria-controls={listId}
              aria-activedescendant={commands.length ? `${listId}-${current}` : undefined}
              aria-autocomplete="list"
              aria-label="Search pages, settings and recent work"
              placeholder="Search pages, settings and recent work…"
              value={query}
              onChange={event => {
                setQuery(event.target.value)
                setActive(0)
              }}
              onKeyDown={onKeyDown}
              autoComplete="off"
              spellCheck="false"
            />
            <kbd className="ps-kbd">Esc</kbd>
          </div>
          <ul id={listId} role="listbox" className="command-bar__list" aria-label="Results">
            {commands.map((command, index) => {
              const heading = command.group !== lastGroup && !query.trim() ? command.group : null
              lastGroup = command.group
              return (
                <li key={command.id} role="presentation">
                  {heading && (
                    <span className="command-bar__group" aria-hidden="true">
                      {heading}
                    </span>
                  )}
                  <div
                    id={`${listId}-${index}`}
                    role="option"
                    aria-selected={index === current}
                    data-index={index}
                    className="command-bar__item"
                    onMouseMove={() => index !== current && setActive(index)}
                    onClick={() => run(command)}
                  >
                    <span className="command-bar__mark" data-risk={command.risk} aria-hidden="true" />
                    <span className="command-bar__title">{command.title}</span>
                    {command.hint && <span className="command-bar__hint">{command.hint}</span>}
                    <span className="command-bar__enter" aria-hidden="true">
                      ↵
                    </span>
                  </div>
                </li>
              )
            })}
          </ul>
          {!commands.length && (
            <p className="command-bar__empty" role="status">
              Nothing matches “{query}”.
            </p>
          )}
          <footer className="command-bar__foot" aria-hidden="true">
            <span>
              <kbd className="ps-kbd">↑</kbd>
              <kbd className="ps-kbd">↓</kbd> move
            </span>
            <span>
              <kbd className="ps-kbd">↵</kbd> open
            </span>
            <span>
              <kbd className="ps-kbd">{commandKeyLabel()}</kbd>
              <kbd className="ps-kbd">K</kbd> toggle
            </span>
          </footer>
        </div>
      )}
    </dialog>
  )
}
