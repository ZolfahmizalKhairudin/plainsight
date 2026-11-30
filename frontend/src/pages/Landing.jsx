import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { PressLink } from '../components/PressButton'
import { useAuth } from '../AuthContext'
import { useMagnetic } from '../services/pointerEffects'
import Icon from './landing/Icon'
import ReadStage from './landing-tide/ReadStage'
import RouteStage from './landing-tide/RouteStage'
import { CLOSE, DRAFT, HERO, VALUE } from './landing-tide/content'
import { fitText, scrollToTarget, startScroll, watchReveals } from './landing-tide/scroll'
import './landing-tide/Tide.css'

/**
 * The landing page. Its one scroll moment: a sample agreement stays pinned while the scroll reads
 * it, highlighting each risky clause, landing its plain-English card and counting the score up.
 */
export default function Landing() {
  const { user } = useAuth()
  const root = useRef(null)
  const wordmark = useRef(null)
  useMagnetic(root, '.tide-cta')
  const start = user ? '/analyse' : '/signup'
  const draft = user ? '/agreements' : '/signup'

  useEffect(() => {
    const el = root.current
    el.dataset.motion = 'on' // reveal targets start hidden only once this script runs
    const stopScroll = startScroll()
    const stopReveals = watchReveals(el)
    const stopFit = fitText(wordmark.current)
    return () => {
      stopScroll()
      stopReveals()
      stopFit()
    }
  }, [])

  return (
    <div className="tide" ref={root}>
      <section className="tide-hero" aria-labelledby="tide-hero-title">
        <div className="tide-wrap">
          <p className="tide-eyebrow tide-hero__in" style={{ '--i': 0 }}>
            {HERO.eyebrow}
          </p>
          <h1 id="tide-hero-title" className="tide-hero__title">
            <span className="tide-hero__in" style={{ '--i': 1 }}>
              {HERO.lines[0]}
            </span>
            <span className="tide-hero__in" style={{ '--i': 2 }}>
              {HERO.lines[1]} <em className="tide-serif">{HERO.serif}</em> {HERO.last}
            </span>
          </h1>
          <p className="tide-hero__sub tide-hero__in" style={{ '--i': 3 }}>
            {HERO.sub}
          </p>
          <div className="tide-hero__actions tide-hero__in" style={{ '--i': 4 }}>
            <PressLink to={start} className="tide-cta">
              {user ? HERO.ctaMember : HERO.cta}
              <Icon name="arrow" size={19} />
            </PressLink>
            <a
              href="#tide-read"
              className="tide-link"
              onClick={event => {
                event.preventDefault()
                scrollToTarget('#tide-read')
              }}
            >
              {HERO.secondary} <Icon name="down" size={17} />
            </a>
          </div>
          <ul className="tide-hero__facts tide-hero__in" style={{ '--i': 5 }}>
            {HERO.facts.map(fact => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        </div>
      </section>

      <ReadStage />

      <section className="tide-section tide-value" aria-labelledby="tide-value-title">
        <div className="tide-wrap">
          <header className="tide-section__head" data-reveal>
            <p className="tide-eyebrow">{VALUE.eyebrow}</p>
            <h2 id="tide-value-title">{VALUE.title}</h2>
          </header>
          <ul className="tide-value__cards">
            {VALUE.cards.map((card, i) => (
              <li key={card.title} className="tide-card" data-reveal style={{ '--i': i }}>
                <span className="tide-mono">0{i + 1}</span>
                <h3>{card.title}</h3>
                <p>{card.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <RouteStage />

      <section className="tide-section tide-draft" aria-labelledby="tide-draft-title">
        <div className="tide-wrap tide-draft__grid">
          <header data-reveal>
            <p className="tide-eyebrow">{DRAFT.eyebrow}</p>
            <h2 id="tide-draft-title">{DRAFT.title}</h2>
            <p>{DRAFT.text}</p>
            <Link to={draft} className="tide-link">
              {DRAFT.link} <Icon name="arrow" size={18} />
            </Link>
          </header>
          <ul className="tide-draft__types" aria-label="Agreement types">
            {DRAFT.types.map((type, i) => (
              <li key={type} data-reveal style={{ '--i': i }}>
                {type}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="tide-close" aria-labelledby="tide-close-title">
        <div className="tide-wrap">
          <p className="tide-close__line" data-reveal>
            {CLOSE.line}
          </p>
          <div className="tide-close__actions" data-reveal>
            <PressLink to={start} className="tide-cta">
              {user ? CLOSE.ctaMember : CLOSE.cta}
              <Icon name="arrow" size={19} />
            </PressLink>
          </div>
          <p className="tide-close__note">{CLOSE.note}</p>
          <div className="tide-close__mark">
            <h2 id="tide-close-title" ref={wordmark} className="tide-wordmark">
              {CLOSE.wordmark}
            </h2>
          </div>
        </div>
      </section>
    </div>
  )
}
