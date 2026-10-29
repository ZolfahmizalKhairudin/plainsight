import { confirmDialog as psConfirmDialog } from '../services/dialogs'
import { useState, useEffect } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import api, { getErrorMessage } from '../services/api'

export function Results() {
  const [analyses, setAnalyses] = useState([])
  const [loading, setLoading]   = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/analyses').then(r => setAnalyses(r.data))
      .catch(err => setError(getErrorMessage(err, 'Could not load analyses.')))
      .finally(() => setLoading(false))
  }, [])

  const del = async (id) => {
    if (!await psConfirmDialog('Delete this analysis?')) return
    try {
      await api.delete(`/analyses/${id}`)
      setAnalyses(a => a.filter(x => x.id !== id))
    } catch (err) { setError(getErrorMessage(err, 'Could not delete analysis.')) }
  }

  if (loading) return <div className="page-container"><p style={{color:'var(--ink-3)'}}>Loading…</p></div>

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">Analysis history</h1>
        <Link to="/analyse" className="btn btn--primary btn--sm">+ New analysis</Link>
      </div>

      {error && <div className="alert alert--error" role="alert">{error}</div>}
      {!error && analyses.length === 0 ? (
        <div className="empty-state card">
          <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="var(--ink-3)" strokeWidth="1.4" strokeLinecap="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
          <h3>No analyses yet</h3>
          <p>Upload your first contract to get started.</p>
          <Link to="/analyse" className="btn btn--primary">Analyse a document</Link>
        </div>
      ) : (
        <div className="analyses-list">
          {analyses.map((a, i) => (
            <div key={a.id} className="analysis-row card animate-fade-in" style={{animationDelay: `${i * 0.05}s`}}>
              <div className="analysis-row__info">
                <div className="analysis-row__file">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="var(--ink-2)" strokeWidth="1.8" strokeLinecap="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                  <span>{a.file_name}</span>
                </div>
                <div className="analysis-row__meta">
                  {new Date(a.created_at).toLocaleDateString('en-GB', {day:'2-digit',month:'short',year:'numeric'})}
                  {a.ai_powered && <> · <span className="ai-badge">✦ AI</span></>}
                </div>
              </div>
              <div className="analysis-row__score">
                <span className="risk-badge" style={{color:a.risk_color.text, background:a.risk_color.bg, borderColor:a.risk_color.border}}>{a.risk_label}</span>
                <span className="score-num" style={{color:a.risk_color.text}}>{a.risk_score}</span>
              </div>
              <div className="analysis-row__actions">
                <Link to={`/results/${a.id}`} className="btn btn--ghost btn--sm">View</Link>
                <button className="btn btn--danger-ghost btn--sm" onClick={() => del(a.id)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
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

      <div className="card results-header animate-fade-in">
        <div className="results-header__left">
          <div className="results-header__meta">
            <h1 className="results-header__filename">{analysis.file_name}</h1>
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
          <div className="results-header__actions">
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'stretch',
                gap: '10px',
              }}
            >
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => window.print()}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="14"
                  height="14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <polyline points="6 9 6 2 18 2 18 9" />
                  <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                  <rect x="6" y="14" width="12" height="8" />
                </svg>
                Print report
              </button>

              <button
                type="button"
                className="btn btn--danger-ghost btn--sm"
                onClick={del}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="14"
                  height="14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                </svg>
                Delete
              </button>
            </div>

            <Link
              className="btn btn--primary btn--sm"
              style={{ alignSelf: 'stretch', justifyContent: 'center' }}
              to={
                admin
                  ? `/admin/analyses/${id}/chat`
                  : `/results/${id}/chat`
              }
            >
                          Ask Us
            </Link>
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
            {analysis.categories && Object.entries(analysis.categories).map(([cat, val]) => (
              <div key={cat} className="cat-bar">
                <div className="cat-bar__head">
                  <span>{catLabel(cat)}</span>
                  <span style={{color:barColor(val),fontFamily:'var(--font-mono)',fontSize:'12px'}}>{val}</span>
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
            <span style={{fontSize:'13px',color:'var(--ink-3)'}}>Sort by:</span>
            {[['default','Default'],['high','High first'],['low','Low first'],['az','A–Z']].map(([s, label]) => (
              <button key={s} className={`btn btn--ghost btn--sm ${sort===s?'active-sort':''}`} onClick={() => setSort(s)}>{label}</button>
            ))}
          </div>
        </div>

        {sortedFlags().map(flag => {
          const fc = flagColor(flag.risk)
          return (
            <div key={flag.id} className="flag-card" style={{'--flag-left':fc.left, borderColor:fc.border, background:fc.bg}}>
              <div className="flag-card__header">
                <h3 className="flag-card__title">{flag.title}</h3>
                <span className="risk-badge" style={{color:fc.text, background:fc.bg, borderColor:fc.border}}>{flagLabel(flag.risk)}</span>
              </div>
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
