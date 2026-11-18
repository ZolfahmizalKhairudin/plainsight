import PressButton from '../../components/PressButton'
import LoadingSkeleton from '../../components/LoadingSkeleton'
import { useEffect, useState, useId } from 'react'
import api, { getErrorMessage } from '../../services/api'
import './AdminActivity.css'

const SERIES = [
  { key: 'users', label: 'New users', color: 'var(--activity-users)' },
  { key: 'analyses', label: 'Analyses', color: 'var(--activity-analyses)' },
  { key: 'agreements', label: 'Saved agreements', color: 'var(--activity-agreements)' },
]
const label = value => new Date(`${value}T12:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })

export default function AdminActivity() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  const [reload, setReload] = useState(0)
  const [visible, setVisible] = useState(SERIES.map(s => s.key))
  const [active, setActive] = useState(null)
  const titleId = useId()
  useEffect(() => {
    const controller = new AbortController()
    setBusy(true)
    setError('')
    api
      .get('/admin/activity-seven-days', { signal: controller.signal })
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
  }, [reload])
  const days = data?.days || []
  const selected = SERIES.filter(s => visible.includes(s.key))
  const maximum = Math.max(1, ...days.flatMap(d => selected.map(s => d[s.key])))
  const step = Math.max(1, Math.ceil(maximum / 4))
  const top = step * 4
  const activeDay = days.find(day => day.date === active) ?? days.at(-1)
  const ticks = [0, 1, 2, 3, 4]
  const toggle = key => setVisible(v => (v.includes(key) ? v.filter(k => k !== key) : [...v, key]))

  return (
    <section className="card admin-activity animate-fade-in" aria-labelledby={titleId}>
      <div className="admin-activity__header">
        <div>
          <h2 id={titleId} className="card-title">
            Activity over the past 7 days
          </h2>
          <p>Daily new users, analyses and first-saved agreements. Includes today.</p>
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
      {busy && <LoadingSkeleton layout="activity" label="Loading admin activity…" />}
      {error && (
        <div className="alert alert--error" role="alert">
          {error}
        </div>
      )}
      {!busy && !error && days.length > 0 && (
        <>
          <div className="admin-activity__legend" aria-label="Visible chart series">
            {SERIES.map(s => (
              <PressButton
                type="button"
                key={s.key}
                className="btn btn--ghost btn--sm"
                aria-pressed={visible.includes(s.key)}
                onClick={() => toggle(s.key)}
              >
                <span className="admin-activity__swatch" style={{ background: s.color }} aria-hidden="true" />
                {s.label}
                <strong>{days.reduce((sum, d) => sum + d[s.key], 0)}</strong>
              </PressButton>
            ))}
          </div>
          {days.every(d => SERIES.every(s => d[s.key] === 0)) && (
            <p role="status">No activity recorded during these seven days.</p>
          )}
          {selected.length ? (
            <>
              <div
                className="admin-activity__chart"
                role="group"
                aria-label="Daily activity. Choose a day to view its counts."
              >
                <div className="admin-activity__axis" aria-hidden="true">
                  <span className="admin-activity__axis-width">{top.toLocaleString('en-GB')}</span>
                  {ticks.map(tick => (
                    <span className="admin-activity__tick" key={tick} style={{ bottom: `${tick * 25}%` }}>
                      {(tick * step).toLocaleString('en-GB')}
                    </span>
                  ))}
                </div>
                <div className="admin-activity__plot" style={{ '--activity-days': days.length }}>
                  <div className="admin-activity__grid" aria-hidden="true">
                    {ticks.map(tick => (
                      <span key={tick} style={{ bottom: `${tick * 25}%` }} />
                    ))}
                  </div>
                  {days.map(day => {
                    const dateLabel = label(day.date)
                    const [dayNumber, month] = dateLabel.split(' ')
                    const isActive = activeDay.date === day.date
                    const counts = selected.map(series => `${series.label}: ${day[series.key]}`).join(', ')
                    const selectDay = () => setActive(day.date)
                    return (
                      <PressButton
                        type="button"
                        className="admin-activity__day"
                        key={day.date}
                        aria-pressed={isActive}
                        aria-label={`${dateLabel}. ${counts}`}
                        onFocus={selectDay}
                        onPointerEnter={selectDay}
                        onClick={selectDay}
                      >
                        <span className="admin-activity__bars" aria-hidden="true">
                          {selected.map(series => (
                            <span
                              key={series.key}
                              className="admin-activity__bar"
                              style={{
                                '--bar-color': series.color,
                                '--bar-height': `${(day[series.key] / top) * 100}%`,
                              }}
                            />
                          ))}
                        </span>
                        <span className="admin-activity__date" aria-hidden="true">
                          <strong>{dayNumber}</strong>
                          <span>{month}</span>
                        </span>
                      </PressButton>
                    )
                  })}
                </div>
              </div>
              <div className="admin-activity__readout" role="status">
                <time dateTime={activeDay.date}>{label(activeDay.date)}</time>
                {selected.map(series => (
                  <span key={series.key} className="admin-activity__total">
                    <span className="admin-activity__swatch" style={{ background: series.color }} aria-hidden="true" />
                    {series.label} <strong>{activeDay[series.key].toLocaleString('en-GB')}</strong>
                  </span>
                ))}
              </div>
            </>
          ) : (
            <p role="status">Select a series above to show it on the graph.</p>
          )}
          <details className="admin-activity__details">
            <summary>View daily counts</summary>
            <div className="admin-activity__table">
              <table>
                <caption>Daily creations ({data.calendar.toLowerCase()})</caption>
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
                  {days.map(d => (
                    <tr key={d.date}>
                      <th scope="row">{label(d.date)}</th>
                      {SERIES.map(s => (
                        <td key={s.key}>{d[s.key]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  )
}
