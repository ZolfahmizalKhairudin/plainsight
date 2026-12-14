import RollingNumber from '../components/RollingNumber'
import PressButton, { PressLink } from '../components/PressButton'
import LoadingSkeleton, { SkeletonBlock } from '../components/LoadingSkeleton'
import RiskBadge from '../components/RiskBadge'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import api, { assetUrl, getErrorMessage } from '../services/api'
import PageIntro from '../components/PageIntro'
import AppIcon from '../components/AppIcon'
import { GlassChoices } from '../components/GlassControls'
import useLiquidGlass from '../services/useLiquidGlass'
import './MemberHome.css'

const workTypes = ['all', 'analysis', 'draft']

const dateLabel = value => {
  const date = new Date(value)
  return value && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : 'Date unavailable'
}

function WelcomeTitle({ play, children: greeting }) {
  const [shouldType] = useState(() => play && !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [visibleCount, setVisibleCount] = useState(0)
  const characters =
    typeof Intl.Segmenter === 'function'
      ? Array.from(new Intl.Segmenter().segment(greeting), ({ segment }) => segment)
      : Array.from(greeting)
  const characterCount = characters.length

  useEffect(() => {
    if (!shouldType) return

    let count = 0
    const timer = window.setInterval(() => {
      if (document.getElementById('initial-splash')) return

      count += 1
      setVisibleCount(count)
      if (count >= characterCount) window.clearInterval(timer)
    }, 45)

    return () => window.clearInterval(timer)
  }, [shouldType, characterCount])

  if (!shouldType || visibleCount >= characterCount) return greeting

  return (
    <>
      <span className="ps-sr-only">{greeting}</span>
      <span aria-hidden="true">
        {characters.slice(0, visibleCount).join('')}
        <span className="typing-caret">
          <span className="typing-caret__bar" />
        </span>
        <span className="typing-rest">{characters.slice(visibleCount).join('')}</span>
      </span>
    </>
  )
}

export default function MemberHome() {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const playWelcome = location.state?.animateWelcome === true
  const [records, setRecords] = useState({ analyses: null, drafts: null })
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(true)
  const [reload, setReload] = useState(0)
  const [filter, setFilter] = useState('all')
  const glass = useLiquidGlass()
  useEffect(() => {
    if (!playWelcome) return
    // Clear the sign-in flag from this history entry so refresh and Back cannot replay it.
    const { animateWelcome, ...state } = location.state
    navigate({ pathname: location.pathname, search: location.search, hash: location.hash }, { replace: true, state })
  }, [location, navigate, playWelcome])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setErrors({})
    Promise.allSettled([
      api.get('/analyses', { signal: controller.signal }),
      api.get('/agreements', { signal: controller.signal }),
    ]).then(results => {
      if (controller.signal.aborted) return
      const next = { analyses: null, drafts: null },
        issues = {}
      results.forEach((result, index) => {
        const key = index === 0 ? 'analyses' : 'drafts'
        if (result.status === 'fulfilled' && Array.isArray(result.value.data)) next[key] = result.value.data
        else
          issues[key] = getErrorMessage(
            result.reason || {},
            `Could not load your ${key === 'drafts' ? 'saved drafts' : 'analyses'}.`
          )
      })
      setRecords(next)
      setErrors(issues)
      setLoading(false)
    })
    return () => controller.abort()
  }, [user.id, reload])

  const work = [
    ...(records.analyses || []).map(item => ({
      id: `analysis-${item.id}`,
      kind: 'analysis',
      title: item.file_name,
      date: item.created_at,
      href: `/results/${item.id}`,
      risk: item.risk_label,
      riskLevel: item.risk_level,
    })),
    ...(records.drafts || []).map(item => ({
      id: `draft-${item.id}`,
      kind: 'draft',
      title: item.title,
      date: item.updated_at,
      href: `/agreements?draft=${item.id}&view=preview&from=history`,
    })),
  ].sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0) || a.id.localeCompare(b.id))
  const visible = work.filter(item => filter === 'all' || filter === item.kind).slice(0, 5)
  const firstName = user.first_name || user.name?.split(' ')[0] || 'there'
  const greeting = `Welcome back, ${firstName}.`
  const unavailable = Object.keys(errors).length > 0

  return (
    <div className="page-container member-home">
      <PageIntro
        eyebrow="Your workspace"
        title={
          <WelcomeTitle key={greeting} play={playWelcome}>
            {greeting}
          </WelcomeTitle>
        }
        description="Pick up where you left off, or start with something new."
      >
        <PressLink className="btn btn--ghost btn--sm" to="/profile">
          Your profile <AppIcon name="arrow" size={16} />
        </PressLink>
      </PageIntro>

      <section
        ref={glass.ref}
        className={`member-hero${user?.cover ? ' member-hero--cover' : ''} ${glass.className}`}
        aria-labelledby="member-start-title"
      >
        {/* The cover photo from the profile, cropped 3:1 there, so the hero matches that shape. */}
        {user?.cover && (
          <img className="member-hero__art" src={assetUrl(user.cover)} alt="" aria-hidden="true" decoding="async" />
        )}
        <div className="member-hero__copy">
          <p className="refresh-eyebrow">A clearer next step</p>
          <h2 id="member-start-title">
            Your next move.
            <br />
            Made clearer.
          </h2>
          <p>Review an agreement you have, or create a draft for the one you need.</p>
          <div className="member-hero__actions">
            <PressLink to="/analyse" className="btn btn--primary">
              <AppIcon name="search" size={18} />
              Analyse a document
            </PressLink>
            <PressLink to="/agreements" className="btn btn--ghost">
              <AppIcon name="pen" size={18} />
              Create an agreement
            </PressLink>
            <PressLink to="/editor" className="btn btn--ghost">
              Improve a document <AppIcon name="arrow" size={16} />
            </PressLink>
          </div>
        </div>
        <div className="member-hero__steps">
          <div>
            <span>01</span>
            <p>
              <strong>Bring the details.</strong> A document, pasted text, or an agreement brief.
            </p>
          </div>
          <div>
            <span>02</span>
            <p>
              <strong>Take a closer look.</strong> Review findings, wording, and suggested terms.
            </p>
          </div>
          <div>
            <span>03</span>
            <p>
              <strong>Keep what matters.</strong> Save your work and revisit it in History.
            </p>
          </div>
        </div>
      </section>

      <section className="member-stats" aria-label="Your saved work" aria-busy={loading}>
        {[
          ['Analysed documents', records.analyses?.length, '/results?type=analyses', 'document'],
          ['Saved agreement drafts', records.drafts?.length, '/results?type=drafts', 'pen'],
          [
            'High-risk analyses',
            records.analyses?.filter(item => item.risk_level === 'high').length,
            '/results?type=analyses',
            'flag',
          ],
        ].map(([label, count, href, icon]) => (
          <Link to={href} className="member-stat" key={label}>
            <span className="member-stat__icon">
              <AppIcon name={icon} size={21} />
            </span>
            <div>
              <strong>{loading ? <SkeletonBlock width="2em" /> : count == null ? '—' : <RollingNumber value={count} />}</strong>
              <span>{label}</span>
            </div>
            <AppIcon name="arrow" size={17} />
          </Link>
        ))}
      </section>

      <section className="member-recent card" aria-labelledby="member-recent-title" aria-busy={loading}>
        <header className="member-recent__heading">
          <div>
            <p className="refresh-eyebrow">Continue your work</p>
            <h2 id="member-recent-title">Your recent work.</h2>
            <p>Your latest saved analyses and agreement drafts.</p>
          </div>
          <Link to="/results" className="member-history-link">
            View all history <AppIcon name="arrow" size={17} />
          </Link>
        </header>
        <GlassChoices
          className="member-filters"
          aria-label="Recent work type"
          options={['All work', 'Analyses', 'Drafts']}
          value={workTypes.indexOf(filter)}
          onChange={index => setFilter(workTypes[index])}
        />
        {unavailable && (
          <div className="member-load-error" role="alert">
            {Object.values(errors).map(message => (
              <p key={message}>{message}</p>
            ))}
            <PressButton
              type="button"
              className="btn btn--ghost btn--sm"
              disabled={loading}
              onClick={() => setReload(n => n + 1)}
            >
              Retry loading
            </PressButton>
          </div>
        )}
        {loading ? (
          <LoadingSkeleton label="Loading your recent work…" />
        ) : visible.length ? (
          <div className="member-work-list ps-stagger">
            {visible.map(item => (
              <Link key={item.id} to={item.href} className="member-work-row">
                <span className="member-work-row__icon">
                  <AppIcon name={item.kind === 'draft' ? 'pen' : 'document'} />
                </span>
                <div className="member-work-row__info">
                  <strong>{item.title || 'Untitled document'}</strong>
                  <span>
                    {item.kind === 'draft' ? 'Agreement draft' : 'Document analysis'} · {dateLabel(item.date)}
                  </span>
                </div>
                {item.kind === 'draft' ? (
                  <span className="member-work-row__tag">Draft</span>
                ) : (
                  <RiskBadge level={item.riskLevel} label={item.risk} />
                )}
                <AppIcon name="arrow" size={18} />
              </Link>
            ))}
          </div>
        ) : (
          <div className="member-empty">
            <span className="member-empty__icon">
              <AppIcon name={filter === 'draft' ? 'pen' : 'document'} size={30} />
            </span>
            <h3>
              {unavailable
                ? 'Your workspace is ready.'
                : filter === 'draft'
                  ? 'Your next agreement starts here.'
                  : filter === 'analysis'
                    ? 'Your first review is a good place to start.'
                    : 'A fresh page. Your next chapter.'}
            </h3>
            <p>
              {unavailable
                ? 'Use Retry loading to check your saved work.'
                : 'Saved work will appear here when you analyse a document or save an agreement draft.'}
            </p>
            <PressLink to={filter === 'draft' ? '/agreements' : '/analyse'} className="btn btn--primary btn--sm">
              {filter === 'draft' ? 'Create an agreement' : 'Start an analysis'}
            </PressLink>
          </div>
        )}
      </section>
      <p className="member-review-note">
        AI-assisted findings and drafts support your review. Check important details against the original document.
      </p>
    </div>
  )
}
