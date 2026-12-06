import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import PressButton, { PressLink } from '../components/PressButton'
import { GlassChoices } from '../components/GlassControls'
import { OPEN_COMMANDS } from '../components/CommandPalette'
import './StatusPage.css'

const WORDINGS = ['Plain English', 'Original wording']

// One clause, two readings: the same toggle the landing page uses to explain agreements.
function Clause({ kicker, label, plain, original }) {
  const [wording, setWording] = useState(0)
  const legal = wording === 1
  return (
    <div className="ps-status__clause">
      <GlassChoices
        className="member-filters ps-status__switch"
        aria-label="Wording"
        options={WORDINGS}
        value={wording}
        onChange={setWording}
      />
      <div className="ps-status__paper" data-wording={legal ? 'original' : 'plain'}>
        <p className="ps-status__kicker">{kicker}</p>
        <span className="ps-status__label">{label}</span>
        <p className="ps-status__text" aria-live="polite">
          {legal ? original : plain}
        </p>
      </div>
    </div>
  )
}

function usePageTitle(title) {
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      document.title = `Plainsight | ${title}`
    })
    return () => cancelAnimationFrame(frame)
  }, [title])
}

export function NotFound() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  usePageTitle('Page not found')
  // React Router counts entries it created; 0 means this page was opened directly.
  const canGoBack = (window.history.state?.idx ?? 0) > 0
  const path = <code>{pathname}</code>
  return (
    <section className="ps-status" aria-labelledby="ps-status-title">
      <p className="ps-status__eyebrow">Error 404</p>
      <h1 id="ps-status-title" className="ps-status__title">
        Page not found
      </h1>
      <p className="ps-status__lead">There’s nothing at this address. Pick where to go next.</p>
      <Clause
        kicker="Plainsight · Clause 404"
        label="404 / Missing page"
        plain={
          <>
            There’s no page at {path}. <mark>The link may be out of date</mark>, or the address may have a typo.
          </>
        }
        original={
          <>
            The page requested at {path} shall be deemed not to exist,{' '}
            <mark>notwithstanding any link, bookmark or typographical error</mark> by which the visitor arrived.
          </>
        }
      />
      <div className="ps-status__actions">
        <PressLink className="btn btn--primary" to="/">
          Go to home
        </PressLink>
        {canGoBack && (
          <PressButton type="button" className="btn btn--ghost" onClick={() => navigate(-1)}>
            Go back
          </PressButton>
        )}
        <PressButton
          type="button"
          className="btn btn--ghost"
          onClick={() => window.dispatchEvent(new Event(OPEN_COMMANDS))}
        >
          Search pages
        </PressButton>
      </div>
    </section>
  )
}

function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return online
}

// Shown when a page's code could not be downloaded. A reload is the only reliable retry,
// because the browser keeps the failed download for the rest of the visit.
export function Offline() {
  const online = useOnline()
  const [wasOffline, setWasOffline] = useState(!navigator.onLine)
  usePageTitle(online ? 'Page didn’t load' : 'You’re offline')

  useEffect(() => {
    if (!online) {
      setWasOffline(true)
      return
    }
    // Back online after a drop: load the page without waiting for a click.
    if (!wasOffline) return
    const timer = window.setTimeout(() => window.location.reload(), 600)
    return () => window.clearTimeout(timer)
  }, [online, wasOffline])

  return (
    <section className="ps-status" aria-labelledby="ps-status-title">
      <p className="ps-status__eyebrow">{online ? 'Connection' : 'No connection'}</p>
      <h1 id="ps-status-title" className="ps-status__title">
        {online ? 'This page didn’t load' : 'You’re offline'}
      </h1>
      <p className="ps-status__lead">
        {online
          ? 'The download was interrupted. Try again.'
          : 'This page needs the internet to load. It opens by itself when you’re back online.'}
      </p>
      {online ? (
        <Clause
          kicker="Plainsight · Delivery clause"
          label="00 / Interrupted download"
          plain={
            <>
              The page didn’t finish downloading. <mark>Trying again usually fixes it.</mark>
            </>
          }
          original={
            <>
              Delivery of this page was interrupted in transit,{' '}
              <mark>and may be attempted again at the visitor’s discretion</mark>.
            </>
          }
        />
      ) : (
        <Clause
          kicker="Plainsight · Connection clause"
          label="00 / Interruption"
          plain={
            <>
              Your device has no internet right now. <mark>This page will load by itself</mark> as soon as it
              reconnects.
            </>
          }
          original={
            <>
              Service hereunder shall be suspended{' '}
              <mark>for so long as the device remains without a network connection</mark>, and shall resume upon
              reconnection without further notice.
            </>
          }
        />
      )}
      <p className="ps-status__live" role="status" data-online={online}>
        <span className="ps-status__dot" aria-hidden="true" />
        {online ? (wasOffline ? 'Back online. Loading the page…' : 'Connected') : 'Waiting for a connection'}
      </p>
      <div className="ps-status__actions">
        <PressButton
          type="button"
          className="btn btn--primary"
          disabled={!online}
          aria-describedby={online ? undefined : 'ps-status-retry'}
          onClick={() => window.location.reload()}
        >
          Try again
        </PressButton>
        {!online && (
          <span id="ps-status-retry" className="ps-status__hint">
            Available once you’re back online.
          </span>
        )}
      </div>
    </section>
  )
}
