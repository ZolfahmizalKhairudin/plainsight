import { PageSkeleton } from '../components/LoadingSkeleton'
import SourceViewer from '../components/SourceViewer'
import { confirmDialog as psConfirmDialog } from '../services/dialogs'
import { useState, useEffect, useMemo } from 'react'
import Icon from '../components/Icon'
import { Link, useNavigate, useParams } from 'react-router-dom'
import './ResultDetail.css'
import api, { getErrorMessage } from '../services/api'
import ReportSummary from './results/ReportSummary'
import ReviewMethod from './results/ReviewMethod'
import MarkedAgreement from './results/MarkedAgreement'
import { markedRows } from './results/markedRows'
import RiskOverview from './results/RiskIndicators'
import ReviewQuestions from './results/ReviewQuestions'
import './ResultsActions.css'
import './ResultsRiskChart.css'
import './History.css'

export default function ResultDetail({ admin = false }) {
  const { id } = useParams()
  const endpoint = admin ? '/admin/analyses' : '/analyses'
  const backPath = admin ? '/admin/analyses' : '/results'
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const [analysis, setAnalysis] = useState(null)
  const [flags, setFlags] = useState([])
  const [text, setText] = useState(null)
  const [textState, setTextState] = useState('loading')
  const [current, setCurrent] = useState(null)
  const [read, setRead] = useState(() => new Set())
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
        setCurrent(r.data.flags?.[0]?.id ?? null)
      })
      .catch(err => {
        if (!controller.signal.aborted) setError(getErrorMessage(err, 'Could not load this analysis.'))
      })
    // The stored wording of the agreement, so findings can be marked where they sit.
    setText(null)
    setTextState('loading')
    api
      .get(`${endpoint}/${id}/source`, { signal: controller.signal })
      .then(r => {
        setText(r.data?.text || null)
        setTextState(r.data?.text ? 'ready' : 'missing')
      })
      .catch(() => {
        if (!controller.signal.aborted) setTextState('missing')
      })
    return () => controller.abort()
  }, [id, endpoint])

  const rows = useMemo(() => markedRows(text, flags), [text, flags])
  const order = useMemo(() => rows.flatMap(row => row.flags.map(flag => flag.id)), [rows])

  // Moving on marks the clause as read and brings the next one forward.
  const goNext = (fromId, nextId) => {
    setRead(previous => new Set(previous).add(fromId))
    setCurrent(nextId)
    const target = document.getElementById(`flag-${nextId}`)
    if (!target) return
    target.focus({ preventScroll: true })
    target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' })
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

  if (!analysis) return <PageSkeleton layout="report" label="Loading contract review…" />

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

      <ReportSummary
        analysis={analysis}
        id={id}
        admin={admin}
        flags={flags}
        onDelete={del}
      />
      {flags.length === 0 ? (
        <p className="form-hint">
          No supported findings were identified by this analysis. Review the full agreement; this does not establish
          that it is complete or safe.
        </p>
      ) : textState === 'loading' ? (
        <p className="form-hint" role="status">Opening the agreement…</p>
      ) : (
        <>
          {textState === 'missing' && (
            <p className="form-hint eb-sheet__notice">
              The full wording of this agreement was not kept, so only the marked passages are shown.
            </p>
          )}
          <MarkedAgreement rows={rows} order={order} current={current} read={read} onSelect={setCurrent} onNext={goNext} />
        </>
      )}
      <details className="report-scoring">
        <summary>
          How this was scored and checked <Icon name="chevron-down" size={16} />
        </summary>
        {analysis.summary && <p className="report-head__summary">{analysis.summary}</p>}
        <RiskOverview analysis={analysis} />
        {analysis.review && <ReviewMethod review={analysis.review} />}
        {analysis.review?.questions?.length > 0 && (
          <ReviewQuestions questions={analysis.review.questions} onOpenSource={openSource} />
        )}
      </details>
      {sourceOpen && (
        <SourceViewer analysisId={id} admin={admin} finding={sourceFinding} onClose={() => setSourceOpen(false)} />
      )}
    </div>
  )
}
