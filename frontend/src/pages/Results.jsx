import PageIntro from '../components/PageIntro'
import './ResultsActions.css'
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
      } else next[index === 0 ? 'analyses' : 'drafts'] = getErrorMessage(result.reason, index === 0 ? 'Could not load analyses.' : 'Could not load agreement drafts.')
    })
    setErrors(next); setLoading(false)
  }
  useEffect(() => {
    active.current = true; refresh()
    return () => {active.current = false; ++refreshVersion.current}
  }, [])
  async function remove(item) {
    if (deleting || loading) return
    if (!await psConfirmDialog(item.kind === 'draft' ? 'Delete this saved agreement draft?' : 'Delete this analysis?')) return
    setDeleting(item.key)
    try {
      await api.delete(item.kind === 'draft' ? `/agreements/${item.id}` : `/analyses/${item.id}`)
      if (item.kind === 'draft') setDrafts(list => list.filter(row => row.id !== item.id))
      else setAnalyses(list => list.filter(row => row.id !== item.id))
    } catch (err) {setErrors(current => ({...current, action:getErrorMessage(err, 'Could not delete this item.')}))}
    finally {setDeleting(null)}
  }
  const all = [...analyses.map(item => ({...item, kind:'analysis', key:`analysis-${item.id}`, title:item.file_name, date:item.created_at})), ...drafts.map(item => ({...item, kind:'draft', key:`draft-${item.id}`, date:item.updated_at}))]
    .sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0) || b.id - a.id)
  const visible = all.filter(item => (filter === 'all' || item.kind === (filter === 'drafts' ? 'draft' : 'analysis')) && (item.title || '').toLowerCase().includes(query.trim().toLowerCase()))
  const dateLabel = date => date ? new Date(date).toLocaleDateString('en-GB', {day:'2-digit',month:'short',year:'numeric'}) : 'Date unavailable'
  const filters = [{id:'all',label:'All',count:all.length},{id:'analyses',label:'Analyses',count:analyses.length},{id:'drafts',label:'Agreement drafts',count:drafts.length}]
  return <div className="page-container history-page">
    <PageIntro eyebrow="Your saved work" title="History" description="Your document analyses and agreement drafts, ready to revisit."><Link to="/analyse" className="btn btn--primary btn--sm">+ New analysis</Link><Link to="/agreements" className="btn btn--ghost btn--sm">+ New agreement</Link></PageIntro>
    <div className="history-controls"><div className="history-filters" role="group" aria-label="History type">{filters.map(item => <button key={item.id} type="button" aria-pressed={filter === item.id} className={filter === item.id ? 'history-filter history-filter--active' : 'history-filter'} onClick={() => setParams(previous => {const next = new URLSearchParams(previous);next.set('type', item.id);return next})}>{item.label}<span>{item.count}</span></button>)}</div><button type="button" className="btn btn--ghost btn--sm" disabled={loading || !!deleting} onClick={refresh}>{loading ? 'Refreshing…' : 'Refresh'}</button></div>
    <label className="history-search"><span className="label">Search history</span><input className="input" type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by document or draft title" /></label>
    {Object.entries(errors).map(([key, message]) => <div key={key} className="alert alert--error" role="alert">{key === 'drafts' ? 'Agreement drafts: ' : key === 'analyses' ? 'Analyses: ' : ''}{message}{key !== 'action' && <button type="button" className="history-retry" disabled={loading} onClick={refresh}>Retry</button>}</div>)}
    {loading && all.length === 0 ? <p role="status" style={{color:'var(--ink-3)'}}>Loading history…</p> : visible.length === 0 ? <div className="empty-state card"><h3>{query ? 'No matching items' : Object.keys(errors).length ? 'No items to show' : filter === 'drafts' ? 'No saved agreement drafts yet' : filter === 'analyses' ? 'No analyses yet' : 'Your history is empty'}</h3><p>{query ? 'Try another title or history filter.' : filter === 'drafts' ? 'Use Save draft in Create agreement to add a draft to History.' : 'Analyse a document or save an agreement draft to find it here.'}</p>{!query && <Link to={filter === 'analyses' ? '/analyse' : '/agreements'} className="btn btn--primary">{filter === 'analyses' ? 'Analyse a document' : 'Create an agreement'}</Link>}</div> : <div className="analyses-list">
      {visible.map(item => <div key={item.key} className="analysis-row card history-row">
        <div className="analysis-row__info"><div className="analysis-row__file"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg><span>{item.title || 'Untitled document'}</span></div><div className="analysis-row__meta"><span className={`history-kind history-kind--${item.kind}`}>{item.kind === 'draft' ? 'Agreement draft' : 'Analysis'}</span><span>{item.kind === 'draft' ? 'Updated ' : ''}{dateLabel(item.date)}</span>{item.kind === 'analysis' && item.ai_powered && <span className="ai-badge">✦ AI</span>}</div></div>
        {item.kind === 'analysis' && <div className="analysis-row__score"><span className="risk-badge" style={{color:item.risk_color.text,background:item.risk_color.bg,borderColor:item.risk_color.border}}>{item.risk_label}</span><span className="score-num" style={{color:item.risk_color.text}}>{item.risk_score}</span></div>}
        <div className="analysis-row__actions"><Link to={item.kind === 'draft' ? `/agreements?draft=${item.id}&view=preview&from=history` : `/results/${item.id}`} className="btn btn--ghost btn--sm" aria-label={`View ${item.title || 'document'}`}>View</Link><button type="button" className="btn btn--danger-ghost btn--sm" disabled={!!deleting || loading} onClick={() => remove(item)} aria-label={`Delete ${item.title || 'document'}`}>{deleting === item.key ? 'Deleting…' : 'Delete'}</button></div>
      </div>)}
    </div>}
    <p className="history-note">Drafts appear here after you save them. Unsaved generated drafts are not added to History.</p>
  </div>
}

const RISK_ORDER = { high: 0, medium: 1, low: 2, ok: 3 }

export function ResultDetail({ admin = false }) {
  const { id } = useParams()
  const endpoint = admin ? '/admin/analyses' : '/analyses'
  const backPath = admin ? '/admin/analyses' : '/results'
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const [analysis, setAnalysis] = useState(null)
  const [sort, setSort]         = useState('default')
  const [flags, setFlags]       = useState([])

  useEffect(() => {
    setError('')
    setAnalysis(null)
    api.get(`${endpoint}/${id}`).then(r => {
      setAnalysis(r.data)
      setFlags(r.data.flags || [])
    }).catch(err => setError(getErrorMessage(err, 'Could not load this analysis.')))
  }, [id, endpoint])

  const sortedFlags = () => {
    const f = [...flags]
    if (sort === 'high') return f.sort((a,b) => RISK_ORDER[a.risk] - RISK_ORDER[b.risk])
    if (sort === 'low')  return f.sort((a,b) => RISK_ORDER[b.risk] - RISK_ORDER[a.risk])
    if (sort === 'az')   return f.sort((a,b) => a.title.localeCompare(b.title))
    return f
  }

  const del = async () => {
    if (!await psConfirmDialog('Delete this analysis?')) return
    try {
      await api.delete(`${endpoint}/${id}`)
      navigate(backPath)
    } catch (err) { setError(getErrorMessage(err, 'Could not delete analysis.')) }
  }

  if (error && !analysis) return <div className="page-container"><Link to={backPath} className="back-link">← All analyses</Link><p className="alert alert--error" role="alert">{error}</p></div>

  if (!analysis) return <div className="page-container"><p style={{color:'var(--ink-3)'}}>Loading…</p></div>

  const rc   = analysis.risk_color
  const circ = 2 * Math.PI * 40
  const dash = circ - (analysis.risk_score / 100) * circ

  const flagColor = risk => ({
    high:   {text:'#b81c1c', bg:'var(--danger-bg)', border:'var(--border)', left:'#b81c1c'},
    medium: {text:'#b85c00', bg:'var(--warn-bg)',   border:'var(--border)', left:'#b85c00'},
    low:    {text:'#2563eb', bg:'var(--surface-2)', border:'var(--border)', left:'#2563eb'},
    ok:     {text:'#2d7a4f', bg:'var(--success-bg)',border:'var(--border)', left:'#2d7a4f'},
  }[risk] || {text:'#2d7a4f', bg:'var(--success-bg)', border:'var(--border)', left:'#2d7a4f'})

  const flagLabel = risk => ({high:'HIGH RISK', medium:'MEDIUM RISK', low:'LOW RISK'}[risk] || 'LOOKS OK')

  const catLabel = cat => cat === 'ip' ? 'Intellectual Property' : cat.charAt(0).toUpperCase() + cat.slice(1)
  const barColor = v => v >= 60 ? 'var(--danger)' : v >= 35 ? 'var(--warn)' : v >= 10 ? '#3b82f6' : 'var(--success)'

  return (
    <div className="page-container">
      <Link to={backPath} className="back-link">← All analyses</Link>
      {error && <p className="alert alert--error" role="alert">{error}</p>}

      <PageIntro eyebrow={admin ? "Administration · Document review" : "From fine print to clarity"} title="Your contract review" description="Explore the findings, check the original wording, and decide what to ask next." />
      <div className="card results-header animate-fade-in">
        <div className="results-header__left">
          <div className="results-header__meta">
            <h2 className="results-header__filename">{analysis.file_name}</h2>
            <p className="results-header__date">
              Analysed {new Date(analysis.created_at).toLocaleDateString()}
              <> · <span className="ai-badge">{analysis.ai_powered ? '✦ AI-powered' : 'Built-in rules'}</span></>
            </p>
          </div>
          <div className="results-stats">
            <div className="stat"><span className="stat__value">{analysis.word_count?.toLocaleString()}</span><span className="stat__label">Words</span></div>
            <div className="stat"><span className="stat__value">{analysis.clause_count}</span><span className="stat__label">Estimated clauses</span></div>
            <div className="stat"><span className="stat__value">{flags.length}</span><span className="stat__label">Flags</span></div>
          </div>
          <p className="results-summary">{analysis.summary}</p>
          <div className="results-header__actions results-actions-grid">
            {!admin && <EmailButton small endpoint={`/analyses/${id}/email`} />}
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => window.print()}>Print report</button>
            <button type="button" className="btn btn--danger-ghost btn--sm" onClick={del}>Delete</button>
            <Link className="btn btn--primary btn--sm" to={admin ? `/admin/analyses/${id}/chat` : `/results/${id}/chat`}>Ask Us</Link>
          </div>
        </div>

        <div className="results-header__right"> 
          <div className="score-ring">
            <svg width="120" height="120" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="40" fill="none" stroke="var(--surface-3)" strokeWidth="8"/>
              <circle cx="50" cy="50" r="40" fill="none" stroke={rc.text} strokeWidth="8"
                strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={dash}
                style={{transform:'rotate(-90deg)',transformOrigin:'50% 50%',transition:'stroke-dashoffset 1s ease'}}/>
            </svg>
            <div className="score-ring__text">
              <span className="score-ring__num">{analysis.risk_score}</span>
              <span className="score-ring__label" style={{color:rc.text}}>{analysis.risk_label}</span>
            </div>
          </div>
          <div className="category-bars">
            <p style={{fontSize:'calc(11px * var(--app-text-scale, 1))',lineHeight:1.6,color:'var(--ink-3)',margin:'0 0 12px'}}>Category risk indicators · 0–100, not probabilities. Scores reflect supported findings. Zero means no scored issue was identified, not that the topic is absent or guaranteed safe.</p>
            {analysis.categories && Object.entries(analysis.categories).map(([cat, val]) => (
              <div key={cat} className="cat-bar">
                <div className="cat-bar__head">
                  <span>{catLabel(cat)}</span>
                  <span style={{color:barColor(val),fontFamily:'var(--font-mono)',fontSize:'calc(12px * var(--app-text-scale, 1))'}}>{val}</span>
                </div>
                <div className="cat-bar__track">
                  <div className="cat-bar__fill" style={{width:`${val}%`,background:barColor(val)}}></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flags-section animate-fade-in" style={{animationDelay:'.1s'}}>
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:'12px',marginBottom:'16px'}}>
          <h2 className="section-heading" style={{marginBottom:0}}>Flagged clauses <span className="badge-count">{flags.length}</span></h2>
          <div style={{display:'flex',gap:'8px',alignItems:'center'}}>
            <span style={{fontSize:'calc(13px * var(--app-text-scale, 1))',color:'var(--ink-3)'}}>Sort by:</span>
            {[['default','Default'],['high','High first'],['low','Low first'],['az','A–Z']].map(([s, label]) => (
              <button key={s} className={`btn btn--ghost btn--sm ${sort===s?'active-sort':''}`} onClick={() => setSort(s)}>{label}</button>
            ))}
          </div>
        </div>

        {flags.length === 0 && <p className="form-hint">No supported findings were identified by this analysis. Review the full agreement; this does not establish that it is complete or safe.</p>}
        {sortedFlags().map(flag => {
          const fc = flagColor(flag.risk)
          return (
            <div key={flag.id} className="flag-card" style={{'--flag-left':fc.left, borderColor:fc.border, background:fc.bg}}>
              <div className="flag-card__header">
                <h3 className="flag-card__title">{flag.title}</h3>
                <span className="risk-badge" style={{color:fc.text, background:fc.bg, borderColor:fc.border}}>{flagLabel(flag.risk)}</span>
              </div>
              {flag.source && <p style={{fontSize:'calc(11px * var(--app-text-scale, 1))',color:'var(--ink-3)',margin:'4px 0 10px'}}>{flag.source}</p>}
              {flag.text && <blockquote className="flag-card__excerpt">"{flag.text}"</blockquote>}
              <p className="flag-card__explanation">{flag.explanation}</p>
              {flag.suggestion && (
                <div className="flag-card__suggestion">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                  <strong>Suggestion:</strong> {flag.suggestion}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default Results
