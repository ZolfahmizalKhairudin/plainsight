import PressButton from './PressButton'
export default function TaskProgress({ events, busy, onCancel, failed = false }) {
  if (!events.length) return null
  const stages = events.reduce((items, item) => {
    const last = items.at(-1)
    if (last?.stage === item.stage) return [...items.slice(0, -1), item]
    return [...items, item]
  }, [])
  return (
    <section
      className={`task-progress ps-task-progress${busy ? ' is-busy' : ''}`}
      aria-label="Request progress"
      aria-busy={busy}
    >
      <header className="ps-task-progress__head">
        <span className="ps-task-progress__signal" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <strong>{busy ? 'Working on your document' : failed ? 'Request stopped' : 'Request complete'}</strong>
      </header>
      <ol>
        {stages.map((event, i) => (
          <li
            key={`${event.stage}-${i}`}
            className={busy && i === stages.length - 1 ? 'task-progress__current' : ''}
            aria-current={busy && i === stages.length - 1 ? 'step' : undefined}
          >
            <span aria-hidden="true">{i === stages.length - 1 ? (busy ? i + 1 : failed ? '!' : '✓') : '✓'}</span>
            <span className={busy && i === stages.length - 1 ? 'ps-shimmer' : undefined}>{event.message}</span>
          </li>
        ))}
      </ol>
      <p role="status" aria-live="polite">
        {busy ? stages.at(-1).message : 'Request finished. See the result or message above.'}
      </p>
      {busy && onCancel && (
        <PressButton type="button" className="btn btn--ghost btn--sm" onClick={onCancel}>
          Cancel request
        </PressButton>
      )}
    </section>
  )
}
