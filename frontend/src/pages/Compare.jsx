import PressButton from '../components/PressButton'
import LoadingSkeleton from '../components/LoadingSkeleton'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import './Compare.css'
import PageIntro from '../components/PageIntro'
import RiskBadge from '../components/RiskBadge'
import api, { getErrorMessage } from '../services/api'

const keyOf = ref => `${ref.kind}:${ref.id}:${ref.version_id || 'current'}`
export default function Compare() {
  const [params] = useSearchParams()
  const [options, setOptions] = useState([]),
    [before, setBefore] = useState(''),
    [after, setAfter] = useState('')
  const [error, setError] = useState(''),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [result, setResult] = useState(null)
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    async function load() {
      try {
        const [analyses, drafts] = await Promise.all([
          api.get('/analyses', { signal: controller.signal }),
          api.get('/agreements', { signal: controller.signal }),
        ])
        const versions = await Promise.all(
          drafts.data.map(async draft => {
            const { data } = await api.get(`/agreements/${draft.id}/versions`, { signal: controller.signal })
            return data.map((version, index) => ({
              ref: { kind: 'draft', id: draft.id, version_id: version.id },
              label: `${draft.title} · saved version ${data.length - index} · ${new Date(version.created_at).toLocaleString()}`,
            }))
          })
        )
        const items = [
          ...analyses.data.map(item => ({
            ref: { kind: 'analysis', id: item.id },
            label: `${item.file_name} · analysis · ${new Date(item.created_at).toLocaleString()}`,
          })),
          ...drafts.data.map(item => ({
            ref: { kind: 'draft', id: item.id },
            label: `${item.title} · current saved draft`,
          })),
          ...versions.flat(),
        ]
        if (controller.signal.aborted) return
        setOptions(items)
        const initial = params.get('analysis')
          ? `analysis:${params.get('analysis')}:current`
          : params.get('draft')
            ? `draft:${params.get('draft')}:current`
            : ''
        const prior = params.get('draft')
          ? [...items]
              .reverse()
              .find(
                item => item.ref.kind === 'draft' && item.ref.id === Number(params.get('draft')) && item.ref.version_id
              )
          : null
        setBefore(
          prior
            ? keyOf(prior.ref)
            : items.some(item => keyOf(item.ref) === initial)
              ? initial
              : items[0]
                ? keyOf(items[0].ref)
                : ''
        )
        setAfter(
          params.get('draft')
            ? initial
            : items.find(item => keyOf(item.ref) !== (initial || (items[0] && keyOf(items[0].ref))))
              ? keyOf(items.find(item => keyOf(item.ref) !== (initial || keyOf(items[0].ref))).ref)
              : ''
        )
      } catch (e) {
        if (!controller.signal.aborted)
          setError(getErrorMessage(e, 'Could not load versions. Return to History and retry.'))
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    load()
    return () => controller.abort()
  }, [params])
  async function compare(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    setResult(null)
    try {
      const { data } = await api.post('/comparisons', {
        before: options.find(item => keyOf(item.ref) === before).ref,
        after: options.find(item => keyOf(item.ref) === after).ref,
      })
      setResult(data)
    } catch (e) {
      setError(getErrorMessage(e, 'Comparison failed. Please retry.'))
    } finally {
      setBusy(false)
    }
  }
  function wording(change, side) {
    const segments = change.inline?.[side]
    return (
      <div className={`comparison-wording comparison-wording--${side}`}>
        <h3>{side === 'before' ? 'Earlier' : 'Newer'}</h3>
        <p>
          {segments
            ? segments.map((segment, i) => (segment.changed ? <mark key={i}>{segment.text}</mark> : segment.text))
            : change[side] || <em>No wording in this version</em>}
        </p>
      </div>
    )
  }
  return (
    <div className="page-container comparison-page">
      <Link className="back-link" to="/results">
        ‹ History
      </Link>
      <PageIntro
        eyebrow="See what changed"
        title="Compare agreements"
        description="Choose two analysed documents, saved drafts or saved draft versions. Review changed wording alongside the questions it raises."
      />
      {error && (
        <p className="alert alert--error" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <LoadingSkeleton className="card" layout="fields" label="Loading your documents and versions…" />
      ) : (
        <form className="card comparison-form" onSubmit={compare}>
          {[
            ['before', 'Earlier version', before, setBefore],
            ['after', 'Newer version', after, setAfter],
          ].map(([id, label, value, setValue]) => (
            <div className="form-group" key={id}>
              <label className="label" htmlFor={`compare-${id}`}>
                {label}
              </label>
              <select
                className="input"
                id={`compare-${id}`}
                value={value}
                onChange={e => {
                  setValue(e.target.value)
                  setResult(null)
                }}
                disabled={busy}
                required
              >
                <option value="">Choose a document…</option>
                {options.map(item => (
                  <option key={keyOf(item.ref)} value={keyOf(item.ref)}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          ))}
          <PressButton className="btn btn--primary" disabled={busy || !before || !after || before === after}>
            {busy ? 'Comparing…' : 'Compare versions'}
          </PressButton>
          {options.length < 2 && (
            <p>
              Analyse both versions or save changes to an agreement first. Each saved change keeps a version you can
              compare.
            </p>
          )}
        </form>
      )}
      {busy && <LoadingSkeleton className="card" layout="document" label="Comparing versions…" />}
      {result && (
        <div aria-live="polite">
          <div className="card comparison-summary">
            <h2>
              {result.changes.length
                ? `${result.changes.length} wording change${result.changes.length === 1 ? '' : 's'}`
                : 'No wording changes found'}
            </h2>
            <p>
              {result.counts.added} added · {result.counts.removed} removed · {result.counts.changed} changed
            </p>
            {result.before.risk_level && result.after.risk_level && (
              <p className="comparison-summary__levels">
                Earlier: <RiskBadge level={result.before.risk_level} /> · Newer: <RiskBadge level={result.after.risk_level} />
              </p>
            )}
            <p className="form-hint">{result.limitations}</p>
            <PressButton className="btn btn--ghost btn--sm" onClick={() => window.print()}>
              Print comparison
            </PressButton>
          </div>
          {result.changes.map(change => (
            <article className="card comparison-change" key={change.id}>
              <h2>
                Change {change.id} <span className={`change-kind change-kind--${change.kind}`}>{change.kind}</span>
              </h2>
              <div className="comparison-columns">
                {wording(change, 'before')}
                {wording(change, 'after')}
              </div>
              <div className="comparison-notes">
                <h3>What to review</h3>
                <ul>
                  {change.notes.map((note, i) => (
                    <li key={i}>{note}</li>
                  ))}
                </ul>
              </div>
              {['before', 'after'].map(
                side =>
                  change[`findings_${side}`].length > 0 && (
                    <div className="comparison-findings" key={side}>
                      <h3>{side === 'before' ? 'Earlier report findings here' : 'Newer report findings here'}</h3>
                      <ul>
                        {change[`findings_${side}`].map((finding, i) => (
                          <li key={i}>
                            <RiskBadge level={finding.risk} /> <span>{finding.title}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
