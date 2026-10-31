export default function TaskProgress({ events, busy, onCancel, failed = false }) {
  if (!events.length) return null
  const stages = events.reduce((items, item) => {
    const last = items.at(-1)
    if (last?.stage === item.stage) return [...items.slice(0, -1), item]
    return [...items, item]
  }, [])
  return <section className="task-progress" aria-label="Request progress">
    <ol>{stages.map((event, i) => <li key={`${event.stage}-${i}`} className={busy && i === stages.length - 1 ? 'task-progress__current' : ''}>
      <span aria-hidden="true">{i === stages.length - 1 ? busy ? '◌' : failed ? '!' : '✓' : '✓'}</span> {event.message}
    </li>)}</ol>
    <p role="status" aria-live="polite">{busy ? stages.at(-1).message : 'Request finished. See the result or message above.'}</p>
    {busy && onCancel && <button type="button" className="btn btn--ghost btn--sm" onClick={onCancel}>Cancel request</button>}
  </section>
}
