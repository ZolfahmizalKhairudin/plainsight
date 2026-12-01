import PressButton, { PressLink } from '../components/PressButton'
import LoadingSkeleton from '../components/LoadingSkeleton'
import PageIntro from '../components/PageIntro'
import SelectionRail from '../components/SelectionRail'
import HistoryRow from './results/HistoryRow'
import HistoryEmpty from './results/HistoryEmpty'
import './ResultsActions.css'
import './ResultsRiskChart.css'
import './History.css'
import { confirmDialog as psConfirmDialog } from '../services/dialogs'
import { useState, useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import './Results.css'
import api, { getErrorMessage } from '../services/api'

export function Results() {
  const [analyses, setAnalyses] = useState([])
  const [drafts, setDrafts] = useState([])
  const [loading, setLoading] = useState(true)
  const [errors, setErrors] = useState({})
  const [deleting, setDeleting] = useState(null)
  const [query, setQuery] = useState('')
  const [params, setParams] = useSearchParams()
  const filter = ['analyses', 'drafts'].includes(params.get('type')) ? params.get('type') : 'all'
  const refreshVersion = useRef(0)
  const active = useRef(true)
  async function refresh() {
    const version = ++refreshVersion.current
    setLoading(true)
    const results = await Promise.allSettled([api.get('/analyses'), api.get('/agreements')])
    if (!active.current || version !== refreshVersion.current) return
    const next = {}
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        if (index === 0) setAnalyses(result.value.data)
        else setDrafts(result.value.data)
      } else
        next[index === 0 ? 'analyses' : 'drafts'] = getErrorMessage(
          result.reason,
          index === 0 ? 'Could not load analyses.' : 'Could not load agreement drafts.'
        )
    })
    setErrors(next)
    setLoading(false)
  }
  useEffect(() => {
    active.current = true
    refresh()
    return () => {
      active.current = false
      ++refreshVersion.current
    }
  }, [])
  async function remove(item) {
    if (deleting || loading) return
    if (
      !(await psConfirmDialog(item.kind === 'draft' ? 'Delete this saved agreement draft?' : 'Delete this analysis?'))
    )
      return
    setDeleting(item.key)
    try {
      await api.delete(item.kind === 'draft' ? `/agreements/${item.id}` : `/analyses/${item.id}`)
      if (item.kind === 'draft') setDrafts(list => list.filter(row => row.id !== item.id))
      else setAnalyses(list => list.filter(row => row.id !== item.id))
    } catch (err) {
      setErrors(current => ({ ...current, action: getErrorMessage(err, 'Could not delete this item.') }))
    } finally {
      setDeleting(null)
    }
  }
  const all = [
    ...analyses.map(item => ({
      ...item,
      kind: 'analysis',
      key: `analysis-${item.id}`,
      title: item.file_name,
      date: item.created_at,
    })),
    ...drafts.map(item => ({ ...item, kind: 'draft', key: `draft-${item.id}`, date: item.updated_at })),
  ].sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0) || b.id - a.id)
  const visible = all.filter(
    item =>
      (filter === 'all' || item.kind === (filter === 'drafts' ? 'draft' : 'analysis')) &&
      (item.title || '').toLowerCase().includes(query.trim().toLowerCase())
  )
  const filters = [
    { id: 'all', label: 'All', count: all.length },
    { id: 'analyses', label: 'Analyses', count: analyses.length },
    { id: 'drafts', label: 'Agreement drafts', count: drafts.length },
  ]
  return (
    <div className="page-container history-page">
      <PageIntro
        eyebrow="Your saved work"
        title="History"
        description="Your document analyses and agreement drafts, ready to revisit."
      >
        <PressLink to="/analyse" className="btn btn--primary btn--sm">
          + New analysis
        </PressLink>
        <PressLink to="/agreements" className="btn btn--ghost btn--sm">
          + New agreement
        </PressLink>
        <PressLink to="/compare" className="btn btn--ghost btn--sm">
          Compare versions
        </PressLink>
      </PageIntro>
      <div className="history-controls">
        <SelectionRail className="history-filters" role="group" aria-label="History type">
          {filters.map(item => (
            <PressButton
              key={item.id}
              type="button"
              aria-pressed={filter === item.id}
              className={filter === item.id ? 'history-filter history-filter--active' : 'history-filter'}
              onClick={() =>
                setParams(previous => {
                  const next = new URLSearchParams(previous)
                  next.set('type', item.id)
                  return next
                })
              }
            >
              {item.label}
              <span>{item.count}</span>
            </PressButton>
          ))}
        </SelectionRail>
        <PressButton
          type="button"
          className="btn btn--ghost btn--sm"
          disabled={loading || !!deleting}
          onClick={refresh}
        >
          {loading ? 'Refreshing…' : 'Refresh'}
        </PressButton>
      </div>
      <label className="history-search">
        <span className="label">Search history</span>
        <input
          className="input"
          type="search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search by document or draft title"
        />
      </label>
      {Object.entries(errors).map(([key, message]) => (
        <div key={key} className="alert alert--error" role="alert">
          {key === 'drafts' ? 'Agreement drafts: ' : key === 'analyses' ? 'Analyses: ' : ''}
          {message}
          {key !== 'action' && (
            <PressButton type="button" className="history-retry" disabled={loading} onClick={refresh}>
              Retry
            </PressButton>
          )}
        </div>
      ))}
      {loading && all.length === 0 ? (
        <LoadingSkeleton className="card" label="Loading history…" />
      ) : visible.length === 0 ? (
        <HistoryEmpty query={query} filter={filter} hasErrors={Object.keys(errors).length > 0} />
      ) : (
        <div className="analyses-list ps-stagger">
          {visible.map(item => (
            <HistoryRow key={item.key} item={item} deleting={deleting} loading={loading} onDelete={remove} />
          ))}
        </div>
      )}
      <p className="history-note">
        Drafts appear here after you save them. Unsaved generated drafts are not added to History.
      </p>
    </div>
  )
}

export default Results
