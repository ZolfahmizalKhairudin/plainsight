import { useEffect, useState, useId } from 'react'
import api, { getErrorMessage } from '../../services/api'
import './AdminActivity.css'

const SERIES = [
  { key: 'users', label: 'New users', color: 'var(--activity-users)', dash: undefined },
  { key: 'analyses', label: 'Analyses', color: 'var(--activity-analyses)', dash: '7 4' },
  { key: 'agreements', label: 'Saved agreements', color: 'var(--activity-agreements)', dash: '2 4' },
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
    setBusy(true); setError('')
    api.get('/admin/activity-seven-days', { signal: controller.signal })
      .then(r => { if (!controller.signal.aborted) { setData(r.data); setActive(null) } })
      .catch(e => { if (!controller.signal.aborted) setError(getErrorMessage(e, 'Could not load activity.')) })
      .finally(() => { if (!controller.signal.aborted) setBusy(false) })
    return () => controller.abort()
  }, [reload])
  const days = data?.days || []
  const selected = SERIES.filter(s => visible.includes(s.key))
  const maximum = Math.max(1, ...days.flatMap(d => selected.map(s => d[s.key])))
  const step = Math.max(1, Math.ceil(maximum / 4))
  const top = step * 4
  const x = i => 58 + i * 100
  const y = n => 222 - n / top * 184
  const toggle = key => setVisible(v => v.includes(key) ? v.filter(k => k !== key) : [...v, key])

  return <section className="card admin-activity animate-fade-in" aria-labelledby={titleId}>
    <div className="admin-activity__header">
      <div><h2 id={titleId} className="card-title">Activity over the past 7 days</h2>
        <p>Daily new users, analyses and first-saved agreements. Includes today.</p></div>
      <button type="button" className="btn btn--ghost btn--sm" disabled={busy} onClick={() => setReload(n => n + 1)}>Refresh</button>
    </div>
    {busy && <p role="status">Loading activity…</p>}
    {error && <div className="alert alert--error" role="alert">{error}</div>}
    {!busy && !error && days.length > 0 && <>
      <div className="admin-activity__legend" aria-label="Visible chart series">
        {SERIES.map(s => <button type="button" key={s.key} className="btn btn--ghost btn--sm" aria-pressed={visible.includes(s.key)} onClick={() => toggle(s.key)}>
          <span className="admin-activity__swatch" style={{background:s.color}} aria-hidden="true" />
          {s.label}<strong>{days.reduce((sum, d) => sum + d[s.key], 0)}</strong>
        </button>)}
      </div>
      {days.every(d => SERIES.every(s => d[s.key] === 0)) && <p role="status">No activity recorded during these seven days.</p>}
      {!selected.length && <p role="status">Select a series above to show it on the graph.</p>}
      <div className="admin-activity__chart">
        <svg viewBox="0 0 720 270" aria-label="Daily activity counts. Focus a day for details, or open the daily counts table below." role="group">
          {[0,1,2,3,4].map(i => <g key={i}><line x1="58" x2="658" y1={y(i * step)} y2={y(i * step)} className="admin-activity__grid" /><text x="44" y={y(i * step) + 4} textAnchor="end">{i * step}</text></g>)}
          <text x="58" y="18">Count</text>
          {active !== null && <line x1={x(active)} x2={x(active)} y1="38" y2="222" className="admin-activity__guide" />}
          {selected.map(s => <g key={s.key} style={{color:s.color}}>
            <polyline points={days.map((d,i) => `${x(i)},${y(d[s.key])}`).join(' ')} fill="none" stroke="currentColor" strokeWidth="2.5" strokeDasharray={s.dash} />
            {days.map((d,i) => <circle key={d.date} cx={x(i)} cy={y(d[s.key])} r={active === i ? 5 : 3.5} fill="var(--surface)" stroke="currentColor" strokeWidth="2" />)}
          </g>)}
          {days.map((d,i) => <g key={d.date}><text x={x(i)} y="248" textAnchor="middle">{label(d.date)}</text>
            <rect x={x(i)-40} y="28" width="80" height="198" fill="transparent" tabIndex="0" role="button" aria-label={`${label(d.date)}: ${d.users} new users, ${d.analyses} analyses, ${d.agreements} saved agreements`} onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onClick={() => setActive(i)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setActive(i) } }}><title>{label(d.date)}: {d.users} users, {d.analyses} analyses, {d.agreements} agreements</title></rect>
          </g>)}
        </svg>
      </div>
      <p className="admin-activity__readout" role="status">{active === null ? 'Hover, tap or focus a day to see its counts.' : `${label(days[active].date)} — New users: ${days[active].users} · Analyses: ${days[active].analyses} · Saved agreements: ${days[active].agreements}`}</p>
      <details className="admin-activity__details"><summary>View daily counts</summary>
        <div className="admin-activity__table"><table><caption>Daily creations ({data.calendar.toLowerCase()})</caption><thead><tr><th scope="col">Date</th>{SERIES.map(s => <th scope="col" key={s.key}>{s.label}</th>)}</tr></thead><tbody>
          {days.map(d => <tr key={d.date}><th scope="row">{label(d.date)}</th>{SERIES.map(s => <td key={s.key}>{d[s.key]}</td>)}</tr>)}
        </tbody></table></div>
      </details>
    </>}
  </section>
}
