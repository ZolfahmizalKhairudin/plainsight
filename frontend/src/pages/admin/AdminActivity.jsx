import PressButton from '../../components/PressButton'
import LoadingSkeleton from '../../components/LoadingSkeleton'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import api, { getErrorMessage } from '../../services/api'
import { niceScale, tickEvery } from '../../services/chartScale'
import './AdminActivity.css'

// Fixed order: colour and shape follow the series, never its position, so hiding one never repaints the others.
const SERIES = [
  { key: 'users', label: 'New users', color: 'var(--activity-users)', shape: 'circle' },
  { key: 'analyses', label: 'Analyses', color: 'var(--activity-analyses)', shape: 'square' },
  { key: 'agreements', label: 'Saved agreements', color: 'var(--activity-agreements)', shape: 'diamond' },
]
const RANGES = [7, 30, 90]
const HEIGHT = 260
const PAD = { top: 14, right: 18, bottom: 30, left: 40 }

const dayLabel = (value, long = false) =>
  new Date(`${value}T12:00:00`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(long ? { weekday: 'short' } : {}),
  })

/** A series marker: the shape is a second cue next to colour. */
function Marker({ shape, x, y, size = 4.5, color }) {
  if (shape === 'square')
    return <rect x={x - size} y={y - size} width={size * 2} height={size * 2} rx="1.5" fill={color} />
  if (shape === 'diamond')
    return (
      <path d={`M${x} ${y - size * 1.3}L${x + size * 1.3} ${y}L${x} ${y + size * 1.3}L${x - size * 1.3} ${y}Z`} fill={color} />
    )
  return <circle cx={x} cy={y} r={size} fill={color} />
}

function LegendKey({ series }) {
  return (
    <svg className="admin-activity__key" viewBox="0 0 22 12" width="22" height="12" aria-hidden="true">
      <line x1="1" y1="6" x2="21" y2="6" stroke={series.color} strokeWidth="2" strokeLinecap="round" />
      <Marker shape={series.shape} x={11} y={6} size={3.5} color={series.color} />
    </svg>
  )
}

export default function AdminActivity() {
  const [range, setRange] = useState(7)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  const [reload, setReload] = useState(0)
  const [visible, setVisible] = useState(SERIES.map(s => s.key))
  const [active, setActive] = useState(null)
  const [width, setWidth] = useState(720)
  const [plotNode, setPlotNode] = useState(null)
  const tipRef = useRef(null)
  const [tipWidth, setTipWidth] = useState(190)
  const titleId = useId()
  // useId() contains colons, which break url(#…) references, so gradients use a cleaned id.
  const washId = key => `activity-wash-${titleId.replace(/[^a-zA-Z0-9_-]/g, '')}-${key}`

  useEffect(() => {
    const controller = new AbortController()
    setBusy(true)
    setError('')
    api
      .get('/admin/activity-seven-days', { params: { days: range }, signal: controller.signal })
      .then(r => {
        if (!controller.signal.aborted) {
          setData(r.data)
          setActive(null)
        }
      })
      .catch(e => {
        if (!controller.signal.aborted) setError(getErrorMessage(e, 'Could not load activity.'))
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false)
      })
    return () => controller.abort()
  }, [reload, range])

  // The plot element is removed when every series is hidden and a new one appears when a series
  // comes back, so the size is watched through a callback ref and re-measured for each new element.
  useLayoutEffect(() => {
    if (!plotNode) return
    const measure = () => setWidth(Math.max(280, plotNode.clientWidth))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(plotNode)
    return () => observer.disconnect()
  }, [plotNode])

  useLayoutEffect(() => {
    if (tipRef.current) setTipWidth(tipRef.current.offsetWidth)
  }, [active, visible])

  const days = data?.days || []
  const selected = SERIES.filter(s => visible.includes(s.key))
  const { top, ticks } = niceScale(Math.max(0, ...days.flatMap(d => selected.map(s => d[s.key]))))
  const innerW = width - PAD.left - PAD.right
  const innerH = HEIGHT - PAD.top - PAD.bottom
  const x = i => PAD.left + (days.length > 1 ? (i / (days.length - 1)) * innerW : innerW / 2)
  const y = v => PAD.top + innerH - (v / top) * innerH
  const every = tickEvery(days.length, width < 520 ? 4 : 8)
  const showAllMarkers = days.length <= 7
  const activeIndex = active === null ? null : Math.min(active, days.length - 1)
  const activeDay = activeIndex === null ? null : days[activeIndex]
  const totals = Object.fromEntries(SERIES.map(s => [s.key, days.reduce((sum, d) => sum + d[s.key], 0)]))
  const toggle = key => setVisible(v => (v.includes(key) ? v.filter(k => k !== key) : [...v, key]))

  const pickFromPointer = event => {
    const box = event.currentTarget.getBoundingClientRect()
    const ratio = (event.clientX - box.left - PAD.left) / innerW
    setActive(Math.max(0, Math.min(days.length - 1, Math.round(ratio * (days.length - 1)))))
  }
  const onKeyDown = event => {
    const last = days.length - 1
    const current = activeIndex ?? last
    const next = {
      ArrowLeft: current - 1,
      ArrowRight: current + 1,
      Home: 0,
      End: last,
      PageUp: current - 7,
      PageDown: current + 7,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    setActive(Math.max(0, Math.min(last, next)))
  }

  // The tooltip sits beside the crosshair and always stays inside the chart.
  const crossX = activeIndex === null ? 0 : x(activeIndex)
  const right = crossX + 14
  const tooltipLeft = Math.max(0, right + tipWidth <= width ? right : Math.max(0, crossX - 14 - tipWidth))

  return (
    <section className="card admin-activity animate-fade-in" aria-labelledby={titleId}>
      <div className="admin-activity__header">
        <div>
          <h2 id={titleId} className="card-title">
            Activity
          </h2>
          <p>New users, analyses and first-saved agreements per day, including today.</p>
        </div>
        <div className="admin-activity__controls">
          <div className="admin-activity__ranges" role="group" aria-label="Date range">
            {RANGES.map(value => (
              <button
                type="button"
                key={value}
                aria-pressed={range === value}
                onClick={() => setRange(value)}
                disabled={busy && range === value}
              >
                {value} days
              </button>
            ))}
          </div>
          <PressButton
            type="button"
            className="btn btn--ghost btn--sm"
            disabled={busy}
            onClick={() => setReload(n => n + 1)}
          >
            Refresh
          </PressButton>
        </div>
      </div>

      {busy && !data && <LoadingSkeleton layout="activity" label="Loading admin activity…" />}
      {error && (
        <div className="alert alert--error" role="alert">
          {error}
        </div>
      )}

      {data && !error && (
        <div className="admin-activity__body" data-busy={busy || undefined} aria-busy={busy}>
          <div className="admin-activity__legend" role="group" aria-label="Series shown on the chart">
            {SERIES.map(s => (
              <button
                type="button"
                key={s.key}
                className="admin-activity__series"
                aria-pressed={visible.includes(s.key)}
                onClick={() => toggle(s.key)}
              >
                <LegendKey series={s} />
                <span className="admin-activity__series-label">{s.label}</span>
                <strong>{totals[s.key].toLocaleString('en-GB')}</strong>
              </button>
            ))}
          </div>

          {days.every(d => SERIES.every(s => d[s.key] === 0)) && (
            <p className="admin-activity__empty" role="status">
              No activity recorded in the last {range} days.
            </p>
          )}

          {selected.length ? (
            <div className="admin-activity__plot" ref={setPlotNode}>
              <div
                className="admin-activity__chart"
                tabIndex={0}
                role="group"
                aria-label={`Daily activity over ${range} days. Use the left and right arrow keys to read each day.`}
                aria-describedby={`${titleId}-readout`}
                onKeyDown={onKeyDown}
                onFocus={() => activeIndex === null && setActive(days.length - 1)}
              >
                <svg
                  width={width}
                  height={HEIGHT}
                  viewBox={`0 0 ${width} ${HEIGHT}`}
                  aria-hidden="true"
                  onPointerMove={pickFromPointer}
                  onPointerDown={pickFromPointer}
                  onPointerLeave={event => event.pointerType === 'mouse' && setActive(null)}
                >
                  {ticks.map(tick => (
                    <g key={tick}>
                      <line
                        className="admin-activity__grid"
                        x1={PAD.left}
                        x2={width - PAD.right}
                        y1={y(tick)}
                        y2={y(tick)}
                      />
                      <text className="admin-activity__tick" x={PAD.left - 10} y={y(tick)} dy="0.32em" textAnchor="end">
                        {tick.toLocaleString('en-GB')}
                      </text>
                    </g>
                  ))}
                  {days.map((day, i) =>
                    // Regular labels skip the slot just before the last date, so the two never overlap.
                    (i % every === 0 && days.length - 1 - i >= Math.ceil(every * 0.7)) || i === days.length - 1 ? (
                      <text
                        key={day.date}
                        className="admin-activity__tick"
                        x={x(i)}
                        y={HEIGHT - 8}
                        textAnchor={i === 0 ? 'start' : i === days.length - 1 ? 'end' : 'middle'}
                        data-active={i === activeIndex || undefined}
                      >
                        {dayLabel(day.date)}
                      </text>
                    ) : null
                  )}
                  {activeIndex !== null && (
                    <line
                      className="admin-activity__crosshair"
                      x1={x(activeIndex)}
                      x2={x(activeIndex)}
                      y1={PAD.top}
                      y2={PAD.top + innerH}
                    />
                  )}
                  <defs>
                    {selected.map(s => (
                      <linearGradient key={s.key} id={washId(s.key)} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor={s.color} stopOpacity="0.12" />
                        <stop offset="1" stopColor={s.color} stopOpacity="0" />
                      </linearGradient>
                    ))}
                  </defs>
                  {selected.map(s => (
                    <path
                      key={`${s.key}-wash`}
                      className="admin-activity__wash"
                      d={`${days.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(d[s.key]).toFixed(1)}`).join('')}L${x(days.length - 1).toFixed(1)} ${y(0)}L${x(0).toFixed(1)} ${y(0)}Z`}
                      fill={`url(#${washId(s.key)})`}
                    />
                  ))}
                  {selected.map(s => (
                    <g key={s.key} className="admin-activity__line">
                      <path
                        d={days.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(d[s.key]).toFixed(1)}`).join('')}
                        pathLength="1"
                        fill="none"
                        stroke={s.color}
                        strokeWidth="2"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                      {days.map((d, i) =>
                        showAllMarkers || i === days.length - 1 || i === activeIndex ? (
                          <g key={d.date} className="admin-activity__marker">
                            <Marker shape={s.shape} x={x(i)} y={y(d[s.key])} size={i === activeIndex ? 6 : 4.5} color="var(--activity-surface)" />
                            <Marker shape={s.shape} x={x(i)} y={y(d[s.key])} size={i === activeIndex ? 4.5 : 3.25} color={s.color} />
                          </g>
                        ) : null
                      )}
                    </g>
                  ))}
                </svg>
                {activeDay && (
                  <div
                    className="admin-activity__tooltip"
                    ref={tipRef}
                    style={{ left: Math.min(tooltipLeft, Math.max(0, width - tipWidth)), top: PAD.top }}
                    aria-hidden="true"
                  >
                    <span className="admin-activity__tooltip-date">{dayLabel(activeDay.date, true)}</span>
                    {selected.map(s => (
                      <span key={s.key} className="admin-activity__tooltip-row">
                        <LegendKey series={s} />
                        <strong>{activeDay[s.key].toLocaleString('en-GB')}</strong>
                        <span>{s.label}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <p id={`${titleId}-readout`} className="admin-activity__sr" aria-live="polite">
                {activeDay
                  ? `${dayLabel(activeDay.date, true)}: ${selected.map(s => `${s.label} ${activeDay[s.key]}`).join(', ')}.`
                  : ''}
              </p>
            </div>
          ) : (
            <p className="admin-activity__empty" role="status">
              Select a series above to show it on the chart.
            </p>
          )}

          <details className="admin-activity__details">
            <summary>View daily counts as a table</summary>
            <div className="admin-activity__table">
              <table>
                <caption>
                  Daily creations, last {range} days ({data.calendar.toLowerCase()})
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    {SERIES.map(s => (
                      <th scope="col" key={s.key}>
                        {s.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...days].reverse().map(d => (
                    <tr key={d.date}>
                      <th scope="row">{dayLabel(d.date, true)}</th>
                      {SERIES.map(s => (
                        <td key={s.key}>{d[s.key]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      )}
    </section>
  )
}
