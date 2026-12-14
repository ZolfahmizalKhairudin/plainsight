import PressButton from './PressButton'
import Icon from './Icon'
import AssistantFace from './AssistantFace'

// Sparks for the finishing moment: [x, y] offsets in px; they fly out on curves (see motion.css).
const SPARKS = [
  [-46, -38],
  [-30, -54],
  [0, -60],
  [28, -52],
  [48, -34],
  [56, -6],
  [-56, -8],
  [40, 18],
  [-40, 20],
  [10, 34],
]

function Peak() {
  return (
    <div className="ps-peak" aria-hidden="true">
      <span className="ps-peak__badge">
        <Icon name="check" size={18} strokeWidth={2.6} />
      </span>
      {SPARKS.map(([dx, dy], i) => (
        <i key={i} className="ps-peak__spark" style={{ '--dx': `${dx}px`, '--dy': `${dy}px` }} />
      ))}
    </div>
  )
}

export default function TaskProgress({ events, busy, onCancel, failed = false, ready = false, readyLabel = 'Done' }) {
  if (!events.length) return null
  const stages = events.reduce((items, item) => {
    const last = items.at(-1)
    if (last?.stage === item.stage) return [...items.slice(0, -1), item]
    return [...items, item]
  }, [])
  return (
    <section
      className={`task-progress ps-task-progress${busy ? ' is-busy' : ''}${ready ? ' is-ready' : ''}`}
      aria-label="Request progress"
      aria-busy={busy}
    >
      <header className="ps-task-progress__head">
        <AssistantFace
          className="ps-task-progress__face"
          size={32}
          expression={busy ? 'thinking' : ready ? 'joy' : failed ? 'worried' : 'content'}
          reaction={ready ? 'bounce' : failed ? 'shake' : undefined}
        />
        <strong>
          {busy ? 'Working on your document' : ready ? readyLabel : failed ? 'Request stopped' : 'Request complete'}
        </strong>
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
        {busy ? stages.at(-1).message : ready ? `${readyLabel}. Opening it now.` : 'Request finished. See the result or message above.'}
      </p>
      {/* The same button stays mounted when the request finishes, so it can morph into the tick. */}
      {((busy && onCancel) || ready) && (
        <div className="ps-task-progress__end">
          <PressButton
            type="button"
            className={`btn btn--ghost btn--sm ps-task-progress__cancel${ready ? ' is-done' : ''}`}
            onClick={ready ? undefined : onCancel}
            aria-hidden={ready || undefined}
            tabIndex={ready ? -1 : undefined}
          >
            <span className="ps-task-progress__cancel-label">Cancel request</span>
            <span className="ps-task-progress__cancel-tick" aria-hidden="true">
              <Icon name="check" size={18} strokeWidth={2.6} />
            </span>
          </PressButton>
          {ready && <Peak />}
        </div>
      )}
    </section>
  )
}
