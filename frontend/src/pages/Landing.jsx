import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../AuthContext'

const FEATURES = [
  ['M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z|M14 2v6h6|M16 13H8|M16 17H8', 'Multi-format Upload', 'Support for PDF, DOCX, and plain text contracts. Drag-and-drop or paste directly.'],
  ['M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z|M12 9v4|M12 17h.01', 'Red Flag Detection', 'AI identifies unusual penalties, one-sided obligations, and ambiguous clauses in seconds.'],
  ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', 'Instant Risk Scoring', 'Get a 0–100 risk score with breakdown by category: liability, payment, IP, and confidentiality.'],
  ['M12 20h9|M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z', 'Plain Language Summary', 'Every clause translated from legalese into plain English.'],
  ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4|M7 10l5 5 5-5|M12 15V3', 'Export Reports', 'Download a full analysis report with all findings and recommendations.'],
  ['M3 11l19-9-9 19-2-8-8-2z', 'AI-Powered', 'AI-powered contract analysis — understand context human reviewers might miss.'],
]

const PREVIEW_FLAGS = [
  ['Unlimited Indemnification', 'high'],
  ['Unilateral Termination', 'high'],
  ['IP Assignment Clause', 'high'],
  ['Auto-Renewal Clause', 'medium'],
  ['Extended Payment Terms', 'medium'],
]

export default function Landing() {
  const { user } = useAuth()
  const [typed, setTyped] = useState(0)

  const first = user ? 'Welcome, ' : 'Understand any contract '
  const highlighted = user ? (user.first_name || user.name || 'there') : 'before'
  const last = user ? '.' : ' you sign.'
  const total = first.length + highlighted.length + last.length

  useEffect(() => {
    let count = 0
    setTyped(0)

    const timer = setInterval(() => {
      count += 1
      setTyped(count)

      if (count >= total) {
        clearInterval(timer)
      }
    }, 45)

    return () => clearInterval(timer)
  }, [first, highlighted, last, total])

  const circ = 2 * Math.PI * 38
  const dash = circ - (72 / 100) * circ

  return (
    <div className="landing">
      <section className="hero">
        <div className="hero__inner animate-fade-in">
          <div className="badge">AI-Powered Legal Analysis</div>
          <h1 className="hero__title">
  {first.slice(0, typed)}
  <em>
    {highlighted.slice(0, Math.max(0, typed - first.length))}
  </em>
  {last.slice(
    0,
    Math.max(0, typed - first.length - highlighted.length)
  )}
  <span className="typing-cursor" aria-hidden="true">|</span>
</h1>

<p className="hero__sub">
  {user
    ? 'Upload your agreement and start an AI analysis with one click. Understand the risks, obligations, and key terms before you sign.'
    : 'Plainsight scans your legal agreements for red flags, risky clauses, and hidden obligations — in seconds. No legal degree required.'}
</p>
          <div className="hero__cta">
            {user ? <>
              <Link to="/analyse" className="btn btn--primary btn--lg">Analyse a document</Link>
              <Link to="/results" className="btn btn--ghost btn--lg">View history</Link>
            </> : <>
              <Link to="/signup" className="btn btn--primary btn--lg">Get started free</Link>
              <Link to="/login"  className="btn btn--ghost btn--lg">Sign in</Link>
            </>}
          </div>
          <p className="hero__note">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            Files are processed securely and never shared.
          </p>
        </div>

        <div className="hero__card animate-fade-in" style={{animationDelay:'.15s'}}>
          <div className="risk-preview">
            <div className="risk-preview__score">
              <svg width="100" height="100" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="38" fill="none" stroke="var(--surface-3)" strokeWidth="8"/>
                <circle cx="50" cy="50" r="38" fill="none" stroke="var(--danger)" strokeWidth="8"
                  strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={dash}
                  style={{transform:'rotate(-90deg)',transformOrigin:'50% 50%'}}/>
              </svg>
              <div className="risk-preview__score-text">
                <span className="risk-preview__num">72</span>
                <span className="risk-preview__label" style={{color:'var(--danger)'}}>HIGH RISK</span>
              </div>
            </div>
            <div className="risk-preview__flags">
              {PREVIEW_FLAGS.map(([title, risk]) => (
                <div key={title} className={`flag-chip flag-chip--${risk}`}>
                  <span className="flag-chip__dot"></span>{title}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="features">
        <div className="features__inner">
          <h2 className="section-title">Everything you need to review contracts with confidence</h2>
          <div className="features__grid">
            {FEATURES.map(([paths, title, desc]) => (
              <div key={title} className="feature-card">
                <div className="feature-card__icon">
                  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    {paths.split('|').map((d, i) => <path key={i} d={d}/>)}
                  </svg>
                </div>
                <h3 className="feature-card__title">{title}</h3>
                <p className="feature-card__desc">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="cta-section">
        <div className="cta-section__inner">
          <h2>Ready to review your first contract?</h2>
          <p>Join thousands of individuals and businesses who use Plainsight to read the fine print.</p>
          {user
            ? <Link to="/analyse" className="btn btn--primary btn--lg">Analyse a document</Link>
            : <Link to="/signup"  className="btn btn--primary btn--lg">Create free account</Link>}
        </div>
      </section>
    </div>
  )
}
