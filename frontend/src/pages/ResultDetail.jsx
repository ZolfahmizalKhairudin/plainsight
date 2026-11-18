import PressButton from '../components/PressButton'
import { PageSkeleton } from '../components/LoadingSkeleton'
import SourceViewer from '../components/SourceViewer'
import PageIntro from '../components/PageIntro'
import SelectionRail from '../components/SelectionRail'
import { confirmDialog as psConfirmDialog } from '../services/dialogs'
import { useState, useEffect } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import api, { getErrorMessage } from '../services/api'
import ReportSummary from './results/ReportSummary'
import ReviewMethod from './results/ReviewMethod'
import FlagCard from './results/FlagCard'
import ReviewQuestions from './results/ReviewQuestions'
import './ResultsActions.css'
import './ResultsRiskChart.css'
import './History.css'

const RISK_ORDER = { high: 0, medium: 1, low: 2, ok: 3 }

export default function ResultDetail({ admin = false }) {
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
      <ReportSummary
        analysis={analysis}
        id={id}
        admin={admin}
        flagCount={flags.length}
        onReadSource={() => openSource()}
        onDelete={del}
      />

      {analysis.review && <ReviewMethod review={analysis.review} />}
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
        {sortedFlags().map(flag => (
          <FlagCard key={flag.id} flag={flag} onOpenSource={openSource} />
        ))}
      </div>
      {analysis.review?.questions?.length > 0 && (
        <ReviewQuestions questions={analysis.review.questions} onOpenSource={openSource} />
      )}
      {sourceOpen && (
        <SourceViewer analysisId={id} admin={admin} finding={sourceFinding} onClose={() => setSourceOpen(false)} />
      )}
    </div>
  )
}
