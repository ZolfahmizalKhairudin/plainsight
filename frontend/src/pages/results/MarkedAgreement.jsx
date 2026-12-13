import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import PressButton from '../../components/PressButton'
import { LABELS } from '../../components/RiskBadge'
import { MEANING } from '../../services/riskExplanation'
import { spanOf } from './markedRows'

const RING_WIDTH = { high: 2.6, medium: 1.9, low: 1.4 }

/** A loop drawn by hand around a box: rounded, a little uneven, with the pen running past its start. */
function loopPath(w, h, seed) {
  const pad = 7
  const x0 = -pad,
    y0 = -pad,
    x1 = w + pad,
    y1 = h + pad
  const r = Math.min((y1 - y0) / 2, 22)
  const j = n => Math.sin(seed * 12.9898 + n * 78.233) * 2.2
  return [
    `M ${x0 + r + 6} ${y0 + j(1)}`,
    `Q ${(x0 + x1) / 2} ${y0 - 2 + j(2)} ${x1 - r} ${y0 + j(3)}`,
    `Q ${x1 + 1} ${y0} ${x1 + j(4)} ${y0 + r}`,
    `L ${x1 + j(5)} ${y1 - r}`,
    `Q ${x1} ${y1 + 1} ${x1 - r} ${y1 + j(6)}`,
    `Q ${(x0 + x1) / 2} ${y1 + 2 + j(7)} ${x0 + r} ${y1 + j(8)}`,
    `Q ${x0 - 1} ${y1} ${x0 + j(9)} ${y1 - r}`,
    `L ${x0 + j(10)} ${y0 + r}`,
    `Q ${x0} ${y0 - 1} ${x0 + r + 4} ${y0 + j(11)}`,
    `L ${x0 + r + Math.min(w * 0.2, 60)} ${y0 - 3 + j(12)}`,
  ].join(' ')
}

/** The flagged wording, in place, with one ring around the whole passage. */
function RingedWording({ flag, children, seed }) {
  const span = useRef(null)
  const [box, setBox] = useState(null)
  const [drawn, setDrawn] = useState(false)

  useLayoutEffect(() => {
    const node = span.current
    const parent = node?.offsetParent
    if (!node || !parent) return
    const measure = () => {
      const rects = Array.from(node.getClientRects())
      if (!rects.length) return
      const frame = parent.getBoundingClientRect()
      const left = Math.min(...rects.map(r => r.left)),
        top = Math.min(...rects.map(r => r.top))
      const right = Math.max(...rects.map(r => r.right)),
        bottom = Math.max(...rects.map(r => r.bottom))
      setBox({ x: left - frame.left, y: top - frame.top, w: right - left, h: bottom - top })
    }
    measure()
    const observer = 'ResizeObserver' in window ? new ResizeObserver(measure) : null
    observer?.observe(parent)
    document.fonts?.ready.then(measure)
    return () => observer?.disconnect()
  }, [])

  // The ring draws itself the first time it comes into view.
  useEffect(() => {
    const node = span.current
    if (!node || !('IntersectionObserver' in window)) return setDrawn(true)
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setDrawn(true), {
      rootMargin: '0px 0px -15% 0px',
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    <>
      <span ref={span} className="eb-flagged" data-risk={flag.risk}>
        {children}
      </span>
      {box && (
        <svg
          className="eb-ring"
          data-risk={flag.risk}
          data-drawn={drawn ? '' : undefined}
          aria-hidden="true"
          style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
          viewBox={`0 0 ${box.w} ${box.h}`}
        >
          <path d={loopPath(box.w, box.h, seed)} pathLength="1" strokeWidth={RING_WIDTH[flag.risk] || 1.4} />
        </svg>
      )}
    </>
  )
}

function Paragraph({ paragraph, flags, seed }) {
  const parts = []
  let cursor = paragraph.start
  flags.forEach((flag, index) => {
    const [from, to] = spanOf(flag)
    if (from < cursor) return // overlapping finding: its note still shows beside the paragraph
    const end = Math.min(to, paragraph.end)
    parts.push(paragraph.points.slice(cursor - paragraph.start, from - paragraph.start).join(''))
    parts.push(
      <RingedWording key={flag.id} flag={flag} seed={seed + index}>
        {paragraph.points.slice(from - paragraph.start, end - paragraph.start).join('')}
      </RingedWording>
    )
    cursor = end
  })
  parts.push(paragraph.points.slice(cursor - paragraph.start).join(''))
  return <p className="eb-para">{parts}</p>
}

function Note({ flag, current, read, onSelect, onNext }) {
  const why = flag.risk_reason || MEANING[flag.risk]
  return (
    <article
      id={`flag-${flag.id}`}
      tabIndex={-1}
      className="eb-note"
      data-risk={flag.risk}
      data-current={current ? '' : undefined}
      data-read={read ? '' : undefined}
      aria-labelledby={`flag-${flag.id}-title`}
      onFocus={() => onSelect(flag.id)}
      onPointerDown={() => onSelect(flag.id)}
    >
      <h3 className="eb-note__title" id={`flag-${flag.id}-title`}>
        <span className="eb-note__mark">{LABELS[flag.risk] || LABELS.unknown}.</span> {flag.title}
      </h3>
      {flag.suggestion && (
        <p className="eb-note__ask">
          <strong>What to ask:</strong> {flag.suggestion}
        </p>
      )}
      <details className="eb-note__more">
        <summary>Why this matters</summary>
        {flag.explanation && <p>{flag.explanation}</p>}
        {why && why !== flag.explanation && <p>{why}</p>}
        {flag.verification && <p>{flag.verification}</p>}
      </details>
      {onNext && (
        <PressButton type="button" className="btn btn--ghost btn--sm eb-note__next" onClick={onNext}>
          Next clause
        </PressButton>
      )}
    </article>
  )
}

/** The agreement on the page: ringed wording on the left, its glass margin note on the same line. */
export default function MarkedAgreement({ rows, order, current, read, onSelect, onNext }) {
  return (
    <section className="eb-sheet" aria-label="The agreement, with marked clauses" data-has-current={current ? '' : undefined}>
      {rows.map((row, rowIndex) => (
        <div
          key={row.key}
          className="eb-row"
          data-marked={row.flags.length ? '' : undefined}
          data-current={row.flags.some(flag => flag.id === current) ? '' : undefined}
        >
          <div className="eb-row__page">
            <Paragraph paragraph={row.paragraph} flags={row.flags} seed={rowIndex} />
          </div>
          {row.flags.length > 0 && (
            <div className="eb-row__notes">
              {row.flags.map(flag => {
                const next = order[order.indexOf(flag.id) + 1]
                return (
                  <Note
                    key={flag.id}
                    flag={flag}
                    current={flag.id === current}
                    read={read.has(flag.id)}
                    onSelect={onSelect}
                    onNext={next ? () => onNext(flag.id, next) : undefined}
                  />
                )
              })}
            </div>
          )}
        </div>
      ))}
    </section>
  )
}
