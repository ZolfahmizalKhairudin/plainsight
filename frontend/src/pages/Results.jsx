import PressButton, { PressLink } from '../components/PressButton'
import LoadingSkeleton, { PageSkeleton } from '../components/LoadingSkeleton'
import SourceViewer from '../components/SourceViewer'
import RiskBadge from '../components/RiskBadge'
import { riskColors } from '../services/riskPresentation'
import PageIntro from '../components/PageIntro'
import SelectionRail from '../components/SelectionRail'
import './ResultsActions.css'
import './ResultsRiskChart.css'
import './History.css'
import EmailButton from '../components/EmailButton'
import { confirmDialog as psConfirmDialog } from '../services/dialogs'
import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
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
  const dateLabel = date =>
    date
      ? new Date(date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
      : 'Date unavailable'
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
        <div className="empty-state card">
          <h3>
            {query
              ? 'No matching items'
              : Object.keys(errors).length
                ? 'No items to show'
                : filter === 'drafts'
                  ? 'No saved agreement drafts yet'
                  : filter === 'analyses'
                    ? 'No analyses yet'
                    : 'Your history is empty'}
          </h3>
          <p>
            {query
              ? 'Try another title or history filter.'
              : filter === 'drafts'
                ? 'Use Save draft in Create agreement to add a draft to History.'
                : 'Analyse a document or save an agreement draft to find it here.'}
          </p>
          {!query && (
            <PressLink to={filter === 'analyses' ? '/analyse' : '/agreements'} className="btn btn--primary">
              {filter === 'analyses' ? 'Analyse a document' : 'Create an agreement'}
            </PressLink>
          )}
        </div>
      ) : (
        <div className="analyses-list">
          {visible.map(item => (
            <div key={item.key} className="analysis-row card history-row">
              <div className="analysis-row__info">
                <div className="analysis-row__file">
                  <svg
                    viewBox="0 0 24 24"
                    width="17"
                    height="17"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                    <path d="M14 2v6h6M8 13h8M8 17h5" />
                  </svg>
                  <span>{item.title || 'Untitled document'}</span>
                </div>
                <div className="analysis-row__meta">
                  <span className={`history-kind history-kind--${item.kind}`}>
                    {item.kind === 'draft' ? 'Agreement draft' : 'Analysis'}
                  </span>
                  <span>
                    {item.kind === 'draft' ? 'Updated ' : ''}
                    {dateLabel(item.date)}
                  </span>
                  {item.kind === 'analysis' && (
                    <span className="ai-badge" data-method={item.ai_powered ? 'ai' : 'rules'}>
                      {item.ai_powered ? '✦ AI' : 'Built-in rules'}
                    </span>
                  )}
                </div>
              </div>
              {item.kind === 'analysis' && (
                <div className="analysis-row__score">
                  <RiskBadge level={item.risk_level} label={item.risk_label} />
                  <span className="score-num" style={{ color: riskColors(item.risk_level, item.risk_label).text }}>
                    {item.risk_score}
                  </span>
                </div>
              )}
              <div className="analysis-row__actions">
                <PressLink
                  to={
                    item.kind === 'draft'
                      ? `/agreements?draft=${item.id}&view=preview&from=history`
                      : `/results/${item.id}`
                  }
                  className="btn btn--ghost btn--sm"
                  aria-label={`View ${item.title || 'document'}`}
                >
                  View
                </PressLink>
                <PressButton
                  type="button"
                  className="btn btn--danger-ghost btn--sm"
                  disabled={!!deleting || loading}
                  onClick={() => remove(item)}
                  aria-label={`Delete ${item.title || 'document'}`}
                >
                  {deleting === item.key ? 'Deleting…' : 'Delete'}
                </PressButton>
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="history-note">
        Drafts appear here after you save them. Unsaved generated drafts are not added to History.
      </p>
    </div>
  )
}

const RISK_ORDER = { high: 0, medium: 1, low: 2, ok: 3 }

export function ResultDetail({ admin = false }) {
  const { id } = useParams()
  const endpoint = admin ? '/admin/analyses' : '/analyses'
  const backPath = admin ? '/admin/analyses' : '/results'
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const [analysis, setAnalysis] = useState(null)
  const [sort, setSort] = useState('default')
  const [flags, setFlags] = useState([])
  const [sourceOpen, setSourceOpen] = useState(false),
    [sourceFinding, setSourceFinding] = useState(null)
  function openSource(finding = null) {
    setSourceFinding(finding)
    setSourceOpen(true)
  }

  useEffect(() => {
    const controller = new AbortController()
    setError('')
    setSourceOpen(false)
    setAnalysis(null)
    api
      .get(`${endpoint}/${id}`, { signal: controller.signal })
      .then(r => {
        setAnalysis(r.data)
        setFlags(r.data.flags || [])
      })
      .catch(err => {
        if (!controller.signal.aborted) setError(getErrorMessage(err, 'Could not load this analysis.'))
      })
    return () => controller.abort()
  }, [id, endpoint])

  const sortedFlags = () => {
    const f = [...flags]
    if (sort === 'high') return f.sort((a, b) => RISK_ORDER[a.risk] - RISK_ORDER[b.risk])
    if (sort === 'low') return f.sort((a, b) => RISK_ORDER[b.risk] - RISK_ORDER[a.risk])
    if (sort === 'az') return f.sort((a, b) => a.title.localeCompare(b.title))
    return f
  }

  const del = async () => {
    if (!(await psConfirmDialog('Delete this analysis?'))) return
    try {
      await api.delete(`${endpoint}/${id}`)
      navigate(backPath)
    } catch (err) {
      setError(getErrorMessage(err, 'Could not delete analysis.'))
    }
  }

  if (error && !analysis)
    return (
      <div className="page-container">
        <Link to={backPath} className="back-link">
          ← All analyses
        </Link>
        <p className="alert alert--error" role="alert">
          {error}
        </p>
      </div>
    )

  if (!analysis) return <PageSkeleton layout="document" label="Loading contract review…" />

  const scoreColors = riskColors(analysis.risk_level, analysis.risk_label)
  const scoreLabel = analysis.risk_level === 'ok' ? 'No scored issues' : analysis.risk_label

  const flagColor = risk => riskColors(risk)

  const catLabel = cat => (cat === 'ip' ? 'Intellectual Property' : cat.charAt(0).toUpperCase() + cat.slice(1))
  const barColor = score => riskColors(score >= 60 ? 'high' : score >= 35 ? 'medium' : score >= 10 ? 'ok' : 'low').text

  return (
    <div className="page-container">
      <Link to={backPath} className="back-link">
        ← All analyses
      </Link>
      {error && (
        <p className="alert alert--error" role="alert">
          {error}
        </p>
      )}

      <PageIntro
        eyebrow={admin ? 'Administration · Document review' : 'From fine print to clarity'}
        title="Your contract review"
        description="Explore the findings, check the original wording, and decide what to ask next."
      />
      <div className="card results-header animate-fade-in">
        <div className="results-header__left">
          <div className="results-header__meta">
            <h2 className="results-header__filename">{analysis.file_name}</h2>
            <p className="results-header__date">
              Analysed {new Date(analysis.created_at).toLocaleDateString()}
              <>
                {' '}
                ·{' '}
                <span className="ai-badge" data-method={analysis.ai_powered ? 'ai' : 'rules'}>
                  {analysis.ai_powered ? '✦ AI-powered' : 'Built-in rules'}
                </span>
              </>
            </p>
          </div>
          <div className="results-stats">
            <div className="stat">
              <span className="stat__value">{analysis.word_count?.toLocaleString()}</span>
              <span className="stat__label">Words</span>
            </div>
            <div className="stat">
              <span className="stat__value">{analysis.clause_count}</span>
              <span className="stat__label">Estimated clauses</span>
            </div>
            <div className="stat">
              <span className="stat__value">{flags.length}</span>
              <span className="stat__label">Flags</span>
            </div>
          </div>
          <p className="results-summary">{analysis.summary}</p>
          {/* Main action first, everyday tools next, the destructive action set apart at the end. */}
          <div className="results-header__actions results-actions-grid">
            <PressLink
              className="btn btn--primary btn--sm results-action--main"
              to={admin ? `/admin/analyses/${id}/chat` : `/results/${id}/chat`}
            >
              Ask Us
            </PressLink>
            <PressButton type="button" className="btn btn--ghost btn--sm" onClick={() => openSource()}>
              Read source
            </PressButton>
            {!admin && (
              <PressLink className="btn btn--ghost btn--sm" to={`/compare?analysis=${id}`}>
                Compare versions
              </PressLink>
            )}
            {!admin && (
              <PressLink className="btn btn--ghost btn--sm" to={`/editor?analysis=${id}`}>
                Improve document
              </PressLink>
            )}
            {!admin && <EmailButton small endpoint={`/analyses/${id}/email`} />}
            <PressButton type="button" className="btn btn--ghost btn--sm" onClick={() => window.print()}>
              Print report
            </PressButton>
            <PressButton type="button" className="btn btn--danger-ghost btn--sm results-action--delete" onClick={del}>
              Delete
            </PressButton>
          </div>
        </div>

        <div className="results-header__right">
          <section className="results-risk" aria-label="Risk indicators">
            <div
              className="results-risk__overall"
              style={{
                '--score-ink': scoreColors.text,
                '--score-soft': scoreColors.bg,
                '--score-edge': scoreColors.border,
              }}
            >
              <h3>Overall risk indicator</h3>
              <div className="results-risk__value" role="img" aria-label={`${analysis.risk_score} out of 100`}>
                <strong aria-hidden="true">{analysis.risk_score}</strong>
                <span aria-hidden="true">/ 100</span>
              </div>
              <div className="results-risk__track" aria-hidden="true">
                <div className="results-risk__fill" style={{ '--score-width': `${analysis.risk_score}%` }} />
              </div>
              <div className="results-risk__scale" aria-hidden="true">
                <span>0</span>
                <span>50</span>
                <span>100</span>
              </div>
              {scoreLabel && <p className="results-risk__status">{scoreLabel}</p>}
            </div>
            <h3 className="results-risk__heading">Category indicators</h3>
            <ul className="results-risk__categories">
              {Object.entries(analysis.categories || {}).map(([category, score]) => (
                <li className="results-risk__category" key={category} style={{ '--score-ink': barColor(score) }}>
                  <div className="results-risk__category-label">
                    <span>{catLabel(category)}</span>
                    <strong>{score}</strong>
                  </div>
                  <div className="results-risk__track" aria-hidden="true">
                    <div className="results-risk__fill" style={{ '--score-width': `${score}%` }} />
                  </div>
                </li>
              ))}
            </ul>
            <p className="results-risk__note">
              Scores run from 0 to 100 and reflect supported findings. A zero means no issue was scored. Review the
              agreement for terms the analysis may have missed.
            </p>
          </section>
        </div>
      </div>

      {analysis.review && (
        <section className="card review-method" aria-label="Review coverage">
          <h2>How this review was checked</h2>
          <p>
            {analysis.review.context_check === 'ai_checked'
              ? 'Candidate findings were checked in a second AI pass against the full extracted agreement, including its exceptions. Text matches and scores were checked by the server.'
              : 'This report uses explicit wording checks. Contextual AI review was unavailable; review the full agreement manually.'}
          </p>
          <p className="form-hint">
            Text matching and a second AI pass can reduce mistakes, but neither establishes legal accuracy or
            completeness.
          </p>
          {analysis.review.extraction?.ocr_pages > 0 && (
            <details>
              <summary>
                OCR recognition details · {analysis.review.extraction.ocr_pages} scanned page
                {analysis.review.extraction.ocr_pages === 1 ? '' : 's'}
              </summary>
              <ul>
                {analysis.review.extraction.pages
                  .filter(page => page.method === 'ocr')
                  .map(page => (
                    <li key={page.number}>
                      Page {page.number}: {page.ocr_confidence ?? 'unknown'}/100 recognition confidence
                    </li>
                  ))}
              </ul>
              <p className="form-hint">
                This measures OCR text recognition, not legal accuracy. Verify the text against your scan.
              </p>
            </details>
          )}
          {[...(analysis.review.extraction?.warnings || []), ...(analysis.review.limitations || [])].length > 0 && (
            <ul>
              {[...(analysis.review.extraction?.warnings || []), ...(analysis.review.limitations || [])].map(
                (item, i) => (
                  <li key={i}>{item}</li>
                )
              )}
            </ul>
          )}
        </section>
      )}
      <div className="flags-section animate-fade-in" style={{ animationDelay: '.1s' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            marginBottom: '16px',
          }}
        >
          <h2 className="section-heading" style={{ marginBottom: 0 }}>
            Flagged clauses <span className="badge-count">{flags.length}</span>
          </h2>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <span style={{ fontSize: 'calc(13px * var(--app-text-scale, 1))', color: 'var(--ink-3)' }}>Sort by:</span>
            <SelectionRail className="result-sort-options" role="group" aria-label="Sort findings">
              {[
                ['default', 'Default'],
                ['high', 'High first'],
                ['low', 'Low first'],
                ['az', 'A–Z'],
              ].map(([s, label]) => (
                <PressButton
                  key={s}
                  type="button"
                  aria-pressed={sort === s}
                  className={`btn btn--ghost btn--sm ${sort === s ? 'active-sort' : ''}`}
                  onClick={() => setSort(s)}
                >
                  {label}
                </PressButton>
              ))}
            </SelectionRail>
          </div>
        </div>

        {flags.length === 0 && (
          <p className="form-hint">
            No supported findings were identified by this analysis. Review the full agreement; this does not establish
            that it is complete or safe.
          </p>
        )}
        {sortedFlags().map(flag => {
          const fc = flagColor(flag.risk)
          return (
            <div
              key={flag.id}
              className="flag-card"
              data-risk={flag.risk}
              style={{ '--flag-left': fc.left, '--flag-edge': fc.border, '--flag-tint': fc.bg }}
            >
              <div className="flag-card__header">
                <h3 className="flag-card__title">{flag.title}</h3>
                <RiskBadge level={flag.risk} />
              </div>
              {flag.source && (
                <p
                  style={{
                    fontSize: 'calc(11px * var(--app-text-scale, 1))',
                    color: 'var(--ink-3)',
                    margin: '4px 0 10px',
                  }}
                >
                  {flag.source}
                </p>
              )}
              {flag.text && <blockquote className="flag-card__excerpt">"{flag.text}"</blockquote>}
              <PressButton
                className="btn btn--ghost btn--sm source-link"
                type="button"
                onClick={() => openSource(flag)}
              >
                Show original clause →
              </PressButton>
              {flag.also_identified?.length > 0 && (
                <p className="form-hint">
                  Also identified here: {flag.also_identified.join('; ')}. This passage is counted once in this
                  category.
                </p>
              )}
              <p className="flag-card__explanation">{flag.explanation}</p>
              {flag.verification && (
                <details className="finding-verification">
                  <summary>Context check</summary>
                  <p>{flag.verification}</p>
                  {flag.context_quotes?.map((quote, i) => (
                    <PressButton
                      className="context-quote"
                      key={i}
                      onClick={() => openSource({ ...quote, title: 'Related context' })}
                    >
                      {quote.text} <span>Show in document →</span>
                    </PressButton>
                  ))}
                </details>
              )}
              {flag.suggestion && (
                <div className="flag-card__suggestion">
                  <svg
                    viewBox="0 0 24 24"
                    width="14"
                    height="14"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                  <strong>Suggestion:</strong> {flag.suggestion}
                </div>
              )}
            </div>
          )
        })}
      </div>
      {analysis.review?.questions?.length > 0 && (
        <section className="card review-questions">
          <h2>Questions to clarify</h2>
          <p>These concerns depend on context or could not be established clearly. They do not affect the score.</p>
          {analysis.review.questions.map(question => (
            <article key={question.id}>
              <h3>{question.title}</h3>
              <blockquote>{question.text}</blockquote>
              <p>{question.verification}</p>
              <PressButton className="btn btn--ghost btn--sm" onClick={() => openSource(question)}>
                Show original wording
              </PressButton>
            </article>
          ))}
        </section>
      )}
      {sourceOpen && (
        <SourceViewer analysisId={id} admin={admin} finding={sourceFinding} onClose={() => setSourceOpen(false)} />
      )}
    </div>
  )
}

export default Results
