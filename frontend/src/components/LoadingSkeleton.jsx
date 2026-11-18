import './LoadingSkeleton.css'

export function SkeletonBlock({ width = '100%', height = '1em' }) {
  return <span className="skeleton-block" aria-hidden="true" style={{ width, height }} />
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

function Lines({ widths = ['88%', '100%', '63%'] }) {
  return (
    <div className="loading-skeleton__lines">
      {widths.map((width, index) => (
        <SkeletonBlock key={index} width={width} />
      ))}
    </div>
  )
}

function Cards({ count }) {
  return (
    <div className="loading-skeleton__cards" style={{ '--skeleton-columns': count }}>
      {Array.from({ length: count }, (_, index) => (
        <div className="card loading-skeleton__panel" key={index}>
          <SkeletonBlock width="3em" height="1.7em" />
          <SkeletonBlock width="82%" height=".75em" />
        </div>
      ))}
    </div>
  )
}

const BAR_HEIGHTS = [20, 45, 32, 57, 38, 73, 42, 64, 50, 81, 63, 38, 75, 53, 85, 59, 43, 64, 36, 60, 51]

export default function LoadingSkeleton({ layout = 'rows', label = 'Loading…', className = '' }) {
  let content
  switch (layout) {
    case 'stats':
      content = <Cards count={4} />
      break
    case 'activity':
      content = (
        <div className="loading-skeleton__activity">
          {BAR_HEIGHTS.map((height, index) => (
            <SkeletonBlock key={index} height={height + '%'} />
          ))}
        </div>
      )
      break
    case 'fields':
      content = (
        <div className="loading-skeleton__fields">
          {[0, 1, 2, 3].map(index => (
            <div key={index} className="loading-skeleton__lines">
              <SkeletonBlock width="7em" height=".75em" />
              <SkeletonBlock height="2.65em" />
            </div>
          ))}
        </div>
      )
      break
    case 'document':
      content = (
        <div className="loading-skeleton__document">
          <SkeletonBlock width="52%" height="1.45em" />
          <Lines />
          <Lines widths={['100%', '73%', '85%', '46%']} />
        </div>
      )
      break
    case 'chat':
      content = (
        <div className="loading-skeleton__chat">
          <div>
            <Lines widths={['85%', '60%']} />
          </div>
          <div>
            <Lines widths={['70%', '95%', '53%']} />
          </div>
        </div>
      )
      break
    default:
      content = (
        <div className="loading-skeleton__rows">
          {[72, 57, 64].map(width => (
            <div key={width} className="loading-skeleton__row">
              <div className="loading-skeleton__lines">
                <SkeletonBlock width={width + '%'} />
                <SkeletonBlock width="40%" height=".65em" />
              </div>
              <SkeletonBlock width="3.5em" height="1.65em" />
            </div>
          ))}
        </div>
      )
  }
  return (
    <div className={`loading-skeleton ${className}`}>
      {label && <SkeletonStatus>{label}</SkeletonStatus>}
      <div aria-hidden="true">{content}</div>
    </div>
  )
}

export function PageSkeleton({ layout = 'rows', label = 'Loading page…' }) {
  if (layout === 'auth')
    return (
      <div className="auth-page">
        <div className="card auth-card">
          <div className="loading-skeleton__heading">
            <SkeletonBlock width="70%" height="2em" />
          </div>
          <LoadingSkeleton layout="fields" label={label} />
        </div>
      </div>
    )

  return (
    <div className="page-container">
      <div className="loading-skeleton__heading">
        <SkeletonBlock width="8em" height=".8em" />
        <SkeletonBlock width="min(75%, 24rem)" height="2.65em" />
        <SkeletonBlock width="min(90%, 31rem)" />
      </div>
      {(layout === 'dashboard' || layout === 'profile') && <LoadingSkeleton layout="stats" label={null} />}
      <LoadingSkeleton
        className="card"
        label={label}
        layout={layout === 'dashboard' ? 'activity' : layout === 'profile' ? 'rows' : layout}
      />
    </div>
  )
}
