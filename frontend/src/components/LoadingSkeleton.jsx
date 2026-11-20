import { useLocation } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { skeletonFor } from '../routes/skeletonLayout'
import './LoadingSkeleton.css'

/*
 * Loading skeletons: each page loads into an outline of itself.
 * Blocks share one shimmer that sweeps across the whole screen, the outline fades
 * in after a short delay so quick loads never flash, and a hidden status message
 * tells screen readers what is loading.
 */

export function SkeletonBlock({ width = '100%', height = '1em', shape }) {
  return (
    <span className="skeleton-block" data-shape={shape} aria-hidden="true" style={{ width, height }} />
  )
}

export function SkeletonStatus({ children }) {
  return (
    <span className="skeleton-status" role="status">
      {children}
    </span>
  )
}

export function SkeletonTableRows({ columns, count = 4 }) {
  return Array.from({ length: count }, (_, index) => (
    <tr key={index} aria-hidden="true">
      {Array.from({ length: columns }, (_, column) => (
        <td key={column}>
          <SkeletonBlock width={column === 0 ? '3em' : '68%'} />
        </td>
      ))}
    </tr>
  ))
}

const B = SkeletonBlock

function Lines({ widths = ['88%', '100%', '63%'], height = '0.85em' }) {
  return (
    <div className="sk-stack">
      {widths.map((width, index) => (
        <B key={index} width={width} height={height} />
      ))}
    </div>
  )
}

function Pills({ widths, accentFirst = false }) {
  return (
    <div className="sk-row">
      {widths.map((width, index) => (
        <span key={index} className={accentFirst && index === 0 ? 'sk-accent' : undefined}>
          <B width={width} height="2.4em" shape="pill" />
        </span>
      ))}
    </div>
  )
}

function Panel({ children, className = '' }) {
  return <div className={`sk-panel ${className}`}>{children}</div>
}

function Heading({ title = 'min(70%, 26rem)', back = false, action = false }) {
  return (
    <div className="sk-heading">
      {back && <B width="7em" height="0.8em" />}
      <B width="9em" height="1.7em" shape="pill" />
      <div className="sk-heading__title">
        <div className="sk-stack">
          <B width={title} height="3em" />
          <B width="min(90%, 34rem)" height="0.95em" />
        </div>
        {action && <B width="8em" height="2.4em" shape="pill" />}
      </div>
    </div>
  )
}

function StatTiles({ count = 3, icon = true }) {
  return (
    <div className="sk-grid" style={{ '--sk-columns': count }}>
      {Array.from({ length: count }, (_, index) => (
        <Panel key={index} className="sk-stat">
          {icon && <B width="2.6em" height="2.6em" />}
          <div className="sk-stack">
            <B width="2.2em" height="1.9em" />
            <B width="70%" height="0.75em" />
          </div>
        </Panel>
      ))}
    </div>
  )
}

function ListRows({ count = 4, badge = true }) {
  return (
    <div className="sk-list">
      {Array.from({ length: count }, (_, index) => (
        <div className="sk-list__row" key={index}>
          <B width="2.4em" height="2.4em" />
          <div className="sk-stack">
            <B width={`${[58, 44, 52, 38, 61][index % 5]}%`} height="0.95em" />
            <B width="9em" height="0.7em" />
          </div>
          {badge && <B width="6.5em" height="2em" shape="pill" />}
        </div>
      ))}
    </div>
  )
}

// A line chart outline: hairline grid and two flat lines, like the activity chart.
function LineChart() {
  return (
    <svg className="sk-chart" viewBox="0 0 600 180" preserveAspectRatio="none" aria-hidden="true">
      {[20, 70, 120, 170].map(y => (
        <line key={y} x1="0" x2="600" y1={y} y2={y} />
      ))}
      <polyline points="0,130 100,110 200,120 300,70 400,90 500,40 600,60" />
      <polyline points="0,160 100,150 200,165 300,140 400,150 500,120 600,135" />
    </svg>
  )
}

function ActivityPanel() {
  return (
    <Panel className="sk-activity">
      <div className="sk-split">
        <div className="sk-stack">
          <B width="7em" height="2em" />
          <B width="min(80%, 24rem)" height="0.85em" />
        </div>
        <Pills widths={['14em']} />
      </div>
      <Pills widths={['9em', '8.5em', '12em']} />
      <LineChart />
    </Panel>
  )
}

function Fields({ count = 4 }) {
  return (
    <div className="sk-fields">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="sk-stack">
          <B width="6.5em" height="0.75em" />
          <B height="2.8em" />
        </div>
      ))}
    </div>
  )
}

function ChatBubbles() {
  return (
    <div className="sk-chat">
      <div className="sk-bubble" data-side="user">
        <Lines widths={['85%', '55%']} />
      </div>
      <div className="sk-bubble">
        <Lines widths={['92%', '100%', '70%']} />
      </div>
      <div className="sk-bubble" data-side="user">
        <Lines widths={['65%']} />
      </div>
    </div>
  )
}

/** Inline skeletons for one part of a page. */
export default function LoadingSkeleton({ layout = 'rows', label = 'Loading…', className = '' }) {
  const content = {
    stats: <StatTiles count={4} icon={false} />,
    activity: <LineChart />,
    fields: <Fields />,
    document: (
      <div className="sk-stack sk-stack--loose">
        <B width="52%" height="1.5em" />
        <Lines />
        <Lines widths={['100%', '73%', '85%', '46%']} />
      </div>
    ),
    chat: <ChatBubbles />,
    rows: <ListRows count={3} />,
  }[layout] || <ListRows count={3} />
  return (
    <div className={`loading-skeleton ${className}`}>
      {label && <SkeletonStatus>{label}</SkeletonStatus>}
      <div aria-hidden="true">{content}</div>
    </div>
  )
}

const PAGES = {
  landing: () => (
    <div className="sk-landing">
      <B width="16em" height="2.2em" shape="pill" />
      <B width="min(80%, 40rem)" height="4.5em" />
      <B width="min(70%, 34rem)" height="4.5em" />
      <B width="min(80%, 30rem)" height="1em" />
      <Pills widths={['11em', '9em']} />
      <Panel className="sk-landing__demo">
        <Lines widths={['40%', '90%', '80%', '60%']} height="1.1em" />
      </Panel>
    </div>
  ),
  home: () => (
    <>
      <Heading title="min(60%, 22rem)" action />
      <Panel className="sk-hero">
        <div className="sk-stack sk-stack--loose">
          <B width="10em" height="1.6em" shape="pill" />
          <B width="80%" height="2.6em" />
          <B width="60%" height="2.6em" />
          <Lines widths={['90%', '70%']} />
          <Pills widths={['11em', '10em', '10em']} accentFirst />
        </div>
        <div className="sk-steps">
          {[0, 1, 2].map(index => (
            <div className="sk-list__row" key={index}>
              <B width="2em" height="2em" />
              <Lines widths={['45%', '80%']} />
            </div>
          ))}
        </div>
      </Panel>
      <StatTiles />
      <Panel>
        <div className="sk-stack">
          <B width="9em" height="1.5em" shape="pill" />
          <B width="min(60%, 18rem)" height="2.2em" />
        </div>
        <Pills widths={['14em']} />
        <ListRows />
      </Panel>
    </>
  ),
  rows: () => (
    <>
      <Heading action />
      <Panel className="sk-toolbar">
        <B width="100%" height="2.8em" />
        <Pills widths={['7em', '7em', '7em']} />
      </Panel>
      <Panel>
        <ListRows count={5} />
      </Panel>
    </>
  ),
  report: () => (
    <>
      <Heading back />
      <Panel>
        <div className="sk-stack sk-stack--loose">
          <B width="min(60%, 28rem)" height="2.2em" />
          <div className="sk-row">
            <B width="8em" height="0.8em" />
            <B width="7em" height="1.6em" shape="pill" />
          </div>
          <div className="sk-row sk-row--wide">
            {[0, 1, 2].map(index => (
              <div key={index} className="sk-stack">
                <B width="3em" height="1.6em" />
                <B width="6em" height="0.7em" />
              </div>
            ))}
          </div>
          <Lines widths={['100%', '96%', '58%']} />
          <Pills widths={['5.5em', '7em', '9em', '10em', '8em', '7em']} accentFirst />
        </div>
      </Panel>
      <Panel>
        <B width="9em" height="2.2em" />
        <div className="sk-risk">
          <div className="sk-subpanel sk-accent-soft">
            <B width="9em" height="0.85em" />
            <B width="3.2em" height="3.4em" />
            <div className="sk-segments">
              {Array.from({ length: 20 }, (_, index) => (
                <B key={index} height="0.8em" />
              ))}
            </div>
            <B width="7em" height="1.8em" shape="pill" />
          </div>
          <div className="sk-subpanel">
            <B width="10em" height="0.85em" />
            <div className="sk-bars">
              {[0, 1, 2, 3, 4].map(index => (
                <div key={index} className="sk-stack">
                  <B width="70%" height="0.75em" />
                  <B height="0.45em" />
                </div>
              ))}
            </div>
          </div>
        </div>
        <B height="2.6em" />
      </Panel>
      <div className="sk-split">
        <B width="12em" height="1.8em" />
        <B width="18em" height="2.4em" shape="pill" />
      </div>
      {[0, 1].map(index => (
        <Panel key={index}>
          <div className="sk-split">
            <B width="min(60%, 22rem)" height="1.8em" />
            <B width="7em" height="1.9em" shape="pill" />
          </div>
          <B height="4.2em" />
          <Lines widths={['90%', '64%']} />
          <B width="10em" height="1em" />
          <B height="2.8em" />
        </Panel>
      ))}
    </>
  ),
  chat: () => (
    <>
      <Heading back />
      <Panel className="sk-chat-panel">
        <ChatBubbles />
        <div className="sk-composer">
          <B height="3em" />
          <B width="6em" height="3em" shape="pill" />
        </div>
      </Panel>
    </>
  ),
  fields: () => (
    <>
      <Heading />
      <Panel>
        <B width="12em" height="1.8em" />
        <Fields count={6} />
        <B width="9em" height="2.6em" shape="pill" />
      </Panel>
    </>
  ),
  document: () => (
    <>
      <Heading action />
      <Panel className="sk-toolbar">
        <B width="9em" height="0.85em" />
        <B width="100%" height="2.8em" />
      </Panel>
      <div className="sk-two-up">
        <Panel>
          <B width="12em" height="1.8em" />
          <Fields count={4} />
          <B height="7em" />
          <B height="2.8em" shape="pill" />
        </Panel>
        <Panel>
          <B width="3em" height="3em" />
          <B width="70%" height="2em" />
          <Lines widths={['95%', '80%', '88%']} />
        </Panel>
      </div>
    </>
  ),
  profile: () => (
    <>
      <Panel className="sk-profile">
        <B height="11rem" />
        <div className="sk-profile__head">
          <B width="6.5rem" height="6.5rem" shape="circle" />
          <div className="sk-stack">
            <B width="min(60%, 16rem)" height="2.2em" />
            <B width="12em" height="0.85em" />
          </div>
        </div>
      </Panel>
      <StatTiles />
    </>
  ),
  dashboard: () => (
    <>
      <Heading title="min(50%, 16rem)" />
      <StatTiles count={4} icon={false} />
      <ActivityPanel />
    </>
  ),
  table: () => (
    <>
      <Heading action />
      <div className="sk-row sk-row--fill">
        <B height="3em" />
        <B width="7em" height="3em" shape="pill" />
      </div>
      <Panel className="sk-table">
        <B height="2.8em" />
        <ListRows count={6} badge={false} />
        <div className="sk-split">
          <B width="6em" height="2.2em" shape="pill" />
          <B width="10em" height="0.85em" />
          <B width="5em" height="2.2em" shape="pill" />
        </div>
      </Panel>
    </>
  ),
}

function ConsoleFrame({ children }) {
  return (
    <div className="admin-console sk-console">
      <div className="admin-console__sidebar sk-console__sidebar" aria-hidden="true">
        <div className="sk-row">
          <B width="2.4em" height="2.4em" />
          <Lines widths={['8em', '10em']} />
        </div>
        <div className="sk-stack">
          {[0, 1, 2, 3, 4].map(index => (
            <B key={index} height="2.6em" />
          ))}
        </div>
        <Lines widths={['100%', '80%']} height="0.7em" />
      </div>
      <div className="admin-console__main">{children}</div>
    </div>
  )
}

/** A whole page's outline. Inside the admin console the sidebar is already there. */
export function PageSkeleton({ layout = 'rows', label = 'Loading page…', admin = false }) {
  if (layout === 'auth')
    return (
      <div className="auth-page sk-page">
        <SkeletonStatus>{label}</SkeletonStatus>
        <div className="card auth-card" aria-hidden="true">
          <div className="sk-stack sk-stack--loose">
            <B width="70%" height="2.4em" />
            <B width="85%" height="0.9em" />
            <Fields count={2} />
            <B height="2.9em" shape="pill" />
          </div>
        </div>
      </div>
    )
  const Page = PAGES[layout] || PAGES.rows
  const page = (
    <div className={`page-container sk-page sk-page--${layout}`}>
      <SkeletonStatus>{label}</SkeletonStatus>
      <div className="sk-page__body" aria-hidden="true">
        <Page />
      </div>
    </div>
  )
  return admin ? <ConsoleFrame>{page}</ConsoleFrame> : page
}

/** The outline for the page at the current address: used while its code or session loads. */
export function RouteSkeleton({ label = 'Loading page…' }) {
  const location = useLocation()
  const { user } = useAuth()
  let signedIn = !!user
  try {
    signedIn = signedIn || !!localStorage.getItem('token')
  } catch {
    /* Storage can be unavailable; the signed-in user from context is enough. */
  }
  const { layout, admin } = skeletonFor(location.pathname, signedIn)
  return <PageSkeleton layout={layout} admin={admin} label={label} />
}
