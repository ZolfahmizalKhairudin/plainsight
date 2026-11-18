import { PressLink } from '../components/PressButton'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { GlassChoices, GlassPanel } from '../components/GlassControls'
import './LandingExperience.css'
import './HomeContractPreview.css'

const CHAPTERS = [
  {
    label: 'Bring it in',
    title: 'Your agreement.\nA clearer beginning.',
    text: 'Drop in a PDF, Word document, or text file. Prefer to copy and paste? That works too. Start with the agreement you already have.',
    detail: 'PDF · DOCX · TXT · Pasted text',
  },
  {
    label: 'Look closer',
    title: 'Small print.\nBig implications.',
    text: 'AI helps surface clauses that deserve your attention, from one-sided obligations to unusual penalties. See the wording behind each finding, so you can review it in context.',
    detail: 'Flagged clauses. Context included.',
  },
  {
    label: 'See the picture',
    title: 'Know where\nto focus.',
    text: 'An overall risk score and a breakdown across five categories help you prioritise your review. Move from a wall of words to a clearer view of your agreement.',
    detail: 'Liability · Payment · IP · Confidentiality · Termination',
  },
]

function Icon({ name, size = 24, ...props }) {
  const paths = {
    arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
    down: <path d="M12 4v16m-6-6 6 6 6-6" />,
    file: (
      <>
        <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6" />
        <path d="M8 13h8m-8 4h6" />
      </>
    ),
    upload: (
      <>
        <path d="M12 16V4m-5 5 5-5 5 5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
      </>
    ),
    flag: (
      <>
        <path d="M5 21V4m0 0c4-4 10 4 14 0v10c-4 4-10-4-14 0" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    download: (
      <>
        <path d="M12 3v12m-5-5 5 5 5-5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
      </>
    ),
    grip: (
      <>
        <circle cx="9" cy="5" r="1" />
        <circle cx="15" cy="5" r="1" />
        <circle cx="9" cy="12" r="1" />
        <circle cx="15" cy="12" r="1" />
        <circle cx="9" cy="19" r="1" />
        <circle cx="15" cy="19" r="1" />
      </>
    ),
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {paths[name]}
    </svg>
  )
}

// Product illustrations are deliberately labelled examples, never live results.
function HeroPreview() {
  const [plain, setPlain] = useState(false)
  return (
    <section className="ps-contract-demo ps-wrap" aria-label="Interactive contract example">
      <header className="ps-contract-demo__top">
        <span>
          <Icon name="file" size={19} />
          Your agreement, in focus.
        </span>
        <span>Illustrative demo</span>
      </header>
      <div className="ps-contract-demo__grid">
        <div className="ps-contract-demo__document">
          <GlassChoices
            className="ps-contract-demo__switch"
            aria-label="Example wording"
            options={['Original wording', 'Plain English']}
            value={Number(plain)}
            onChange={index => setPlain(index === 1)}
          />
          <div className="ps-contract-demo__paper" aria-live="polite" aria-atomic="true">
            <p className="ps-demo-kicker">SERVICE AGREEMENT · EXAMPLE</p>
            <h2>{plain ? 'What this means for you.' : 'The details make a difference.'}</h2>
            <span className="ps-contract-demo__clause">08 / Liability</span>
            <p className="ps-contract-demo__quote">
              {plain ? (
                <>
                  You could have to cover <mark>claims of any size.</mark> This clause sets no financial limit on your
                  responsibility.
                </>
              ) : (
                <>
                  The client shall indemnify the provider against <mark>all claims, without limitation,</mark> arising
                  from the services.
                </>
              )}
            </p>
            <div className="ps-paper-lines" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
            <p className="ps-contract-demo__footnote">
              {plain
                ? 'A question to ask: can a reasonable liability cap be added?'
                : 'Switch to Plain English to see the meaning behind the wording.'}
            </p>
          </div>
        </div>
        <aside className="ps-contract-demo__insight" aria-label="Example finding">
          <p className="ps-demo-kicker">A CLOSER LOOK</p>
          <span className="ps-contract-demo__flag">
            <Icon name="flag" size={24} />
          </span>
          <span className="ps-contract-demo__risk">High risk · Liability</span>
          <h3>
            See the clause.
            <br />
            Understand the concern.
          </h3>
          <p>An unlimited liability clause could leave you exposed to costs beyond the value of the agreement.</p>
          <div className="ps-contract-demo__recommendation">
            <Icon name="check" size={18} />
            <span>Consider discussing a financial cap before signing.</span>
          </div>
          <span className="ps-contract-demo__sample">Sample finding, not an analysis of your document.</span>
        </aside>
      </div>
      <div className="ps-contract-demo__bottom">
        <span>From fine print to a clearer perspective.</span>
        <a className="ps-text-link" href="#how-it-works">
          See how it works <Icon name="down" size={16} />
        </a>
      </div>
    </section>
  )
}

function UploadVisual() {
  return (
    <div className="ps-upload-art">
      <div className="ps-file-stack">
        <div className="ps-file-stack__back" />
        <div className="ps-file-stack__sheet">
          <Icon name="file" size={34} />
          <span>YOUR AGREEMENT</span>
          <i />
          <i />
          <i />
          <i />
        </div>
      </div>
      <div className="ps-upload-well">
        <Icon name="upload" size={28} />
        <strong>A little less paperwork.</strong>
        <span>Upload a file or paste your text</span>
      </div>
      <div className="ps-formats">
        <span>PDF</span>
        <span>DOCX</span>
        <span>TXT</span>
      </div>
    </div>
  )
}

function FlagVisual() {
  return (
    <div className="ps-flag-art">
      <div className="ps-demo-document">
        <div className="ps-demo-document__heading">
          <Icon name="file" size={18} />
          <span>Service agreement</span>
        </div>
        <span className="ps-demo-kicker">08 / LIABILITY</span>
        <p>
          The client agrees to <mark>indemnify the provider against all claims, without limitation.</mark>
        </p>
        <div className="ps-paper-lines">
          <i />
          <i />
          <i />
        </div>
      </div>
      <div className="ps-finding">
        <span className="ps-finding__symbol">
          <Icon name="flag" size={22} />
        </span>
        <div>
          <span className="ps-finding__level">High risk · Liability</span>
          <strong>Unlimited liability</strong>
          <p>No financial limit is specified. Consider requesting a cap.</p>
        </div>
      </div>
    </div>
  )
}

const EXAMPLE_CATEGORIES = [
  ['Liability', 80],
  ['Payment', 45],
  ['Intellectual property', 25],
  ['Confidentiality', 35],
  ['Termination', 60],
]

function ScoreVisual() {
  return (
    <div className="ps-score-art">
      <div className="ps-score-ring">
        <svg viewBox="0 0 160 160">
          <circle className="ps-score-ring__track" cx="80" cy="80" r="65" />
          <circle className="ps-score-ring__value" cx="80" cy="80" r="65" pathLength="100" strokeDasharray="62 100" />
        </svg>
        <div>
          <strong>
            62<span>/100</span>
          </strong>
          <span>Overall risk</span>
        </div>
      </div>
      <div className="ps-demo-categories">
        {EXAMPLE_CATEGORIES.map(([name, value]) => (
          <div className="ps-demo-category" key={name}>
            <div>
              <span>{name}</span>
              <strong>{value}</strong>
            </div>
            <div className="ps-demo-category__track">
              <i style={{ '--bar': `${value}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function StoryVisual({ step }) {
  return (
    <GlassPanel className={`ps-product-stage ps-product-stage--${step}`} aria-hidden="true">
      <div className="ps-stage-label">
        <span className="ps-stage-label__dot" />
        Plainsight<span>Illustrative preview</span>
      </div>
      {step === 0 ? <UploadVisual /> : step === 1 ? <FlagVisual /> : <ScoreVisual />}
    </GlassPanel>
  )
}

/** One passive, frame-throttled listener. Native scrolling is never intercepted. */
function useStoryMotion(rootRef, stepRefs, setActive) {
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const heroPhoto = root.querySelector('.ps-hero__photo')
    const hero = heroPhoto?.closest('.ps-hero')
    let observer
    let frame = 0
    let active = 0
    const revealAll = () => {
      root.dataset.motion = 'off'
      root.style.removeProperty('--photo-scale')
      root.querySelectorAll('.ps-reveal').forEach(el => el.classList.add('is-visible'))
    }
    const update = () => {
      frame = 0
      if (preference.matches) return
      if (hero && document.documentElement.dataset.glassPerformance !== 'economy') {
        const rect = hero.getBoundingClientRect()
        if (rect.bottom > 0 && rect.top < window.innerHeight) {
          const progress = Math.max(0, Math.min(1, -rect.top / rect.height))
          root.style.setProperty('--photo-scale', String(1.055 - progress * 0.055))
        }
      }
      const target = window.innerHeight * 0.54
      let nearest = 0
      let distance = Infinity
      stepRefs.current.forEach((el, index) => {
        if (!el) return
        const box = el.getBoundingClientRect()
        const next = Math.abs(box.top + box.height / 2 - target)
        if (next < distance) {
          nearest = index
          distance = next
        }
      })
      if (active !== nearest) {
        active = nearest
        setActive(nearest)
      }
    }
    const onScroll = () => {
      if (!frame && !preference.matches) frame = requestAnimationFrame(update)
    }
    const configure = () => {
      observer?.disconnect()
      if (preference.matches || !('IntersectionObserver' in window)) {
        revealAll()
        return
      }
      root.dataset.motion = 'on'
      observer = new IntersectionObserver(
        entries => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible')
              observer.unobserve(entry.target)
            }
          })
        },
        { rootMargin: '0px 0px -6% 0px', threshold: 0.08 }
      )
      root.querySelectorAll('.ps-reveal:not(.is-visible)').forEach(el => observer.observe(el))
      onScroll()
    }
    // Keyboard navigation must never land on an invisible call to action.
    const onFocus = event => event.target.closest('.ps-reveal')?.classList.add('is-visible')
    configure()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    preference.addEventListener('change', configure)
    root.addEventListener('focusin', onFocus)
    return () => {
      observer?.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      preference.removeEventListener('change', configure)
      root.removeEventListener('focusin', onFocus)
    }
  }, [rootRef, stepRefs, setActive])
}

export default function Landing() {
  const { user } = useAuth()
  const rootRef = useRef(null)
  const stepRefs = useRef([])
  const [active, setActive] = useState(0)
  useStoryMotion(rootRef, stepRefs, setActive)
  const start = user ? '/analyse' : '/signup'
  const draft = user ? '/agreements' : '/signup'

  return (
    <div className="ps-landing" ref={rootRef}>
      <section className="ps-hero" aria-labelledby="ps-hero-title">
        <div className="ps-hero__copy ps-wrap">
          <p className="ps-eyebrow">
            {user
              ? `Welcome back${user.first_name ? `, ${user.first_name}` : ''}.`
              : 'A clearer way to read contracts.'}
          </p>
          <h1 id="ps-hero-title">
            Before you sign.
            <br />
            <span>See it in Plainsight.</span>
          </h1>
          <p className="ps-hero__intro">
            The fine print has a lot to say.
            <br className="ps-desktop-break" /> Discover the risks, understand the terms, and decide your next move.
          </p>
          <div className="ps-hero__actions">
            <PressLink to={start} className="ps-button">
              {user ? 'Analyse a document' : 'Get started free'}
              <Icon name="arrow" size={19} />
            </PressLink>
            <a href="#how-it-works" className="ps-text-link">
              Explore Plainsight <Icon name="down" size={17} />
            </a>
          </div>
        </div>
        <HeroPreview />
      </section>

      <section className="ps-story ps-wrap" id="how-it-works" aria-labelledby="ps-story-title">
        <header className="ps-section-heading ps-reveal">
          <p className="ps-eyebrow">Meet your contract, again.</p>
          <h2 id="ps-story-title">
            Less searching.
            <br />
            <span>More understanding.</span>
          </h2>
          <p>Follow your agreement from upload to a more informed review.</p>
        </header>
        <div className="ps-story__layout">
          <div className="ps-story__steps">
            {CHAPTERS.map((chapter, index) => (
              <article
                key={chapter.label}
                className={`ps-chapter${active === index ? ' is-active' : ''}`}
                id={`ps-chapter-${index}`}
                ref={el => {
                  stepRefs.current[index] = el
                }}
              >
                <div className="ps-chapter__copy ps-reveal">
                  <p className="ps-chapter__number">
                    <span>0{index + 1}</span>
                    {chapter.label}
                  </p>
                  <h3>
                    {chapter.title.split('\n').map((line, i) => (
                      <span key={line}>
                        {i > 0 && <br />}
                        {line}
                      </span>
                    ))}
                  </h3>
                  <p>{chapter.text}</p>
                  <p className="ps-chapter__detail">{chapter.detail}</p>
                </div>
                <div className="ps-chapter__mobile-visual ps-reveal">
                  <StoryVisual step={index} />
                </div>
              </article>
            ))}
          </div>
          <div className="ps-story__sticky" aria-hidden="true">
            <div className="ps-scene-stack">
              {CHAPTERS.map((chapter, index) => (
                <div key={chapter.label} className={`ps-scene${active === index ? ' is-active' : ''}`}>
                  <StoryVisual step={index} />
                </div>
              ))}
            </div>
            <div className="ps-story-progress">
              {CHAPTERS.map((chapter, index) => (
                <span key={chapter.label} className={active === index ? 'is-active' : ''}>
                  <i />
                  {chapter.label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="ps-meaning" aria-labelledby="ps-meaning-title">
        <div className="ps-wrap">
          <header className="ps-section-heading ps-reveal">
            <p className="ps-eyebrow">The words behind the wording.</p>
            <h2 id="ps-meaning-title">
              Legal language.
              <br />
              <span>Human understanding.</span>
            </h2>
            <p>
              Plain-language explanations help you understand a flagged clause and the questions you might want to ask.
            </p>
          </header>
          <div className="ps-translation ps-reveal">
            <div className="ps-translation__original">
              <p className="ps-demo-kicker">THE CLAUSE · EXAMPLE</p>
              <blockquote>
                “Either party may terminate this agreement upon provision of thirty (30) days’ prior written notice to
                the other party.”
              </blockquote>
              <div className="ps-paper-lines">
                <i />
                <i />
              </div>
            </div>
            <div className="ps-translation__connector">
              <Icon name="arrow" size={28} />
            </div>
            <div className="ps-translation__plain">
              <span className="ps-plain-label">
                <Icon name="check" size={18} />
                In plain English
              </span>
              <p>
                Either side can end the agreement.
                <br />
                <strong>Give 30 days’ written notice first.</strong>
              </p>
              <span className="ps-translation__note">Illustrative explanation</span>
            </div>
          </div>
        </div>
      </section>

      <section className="ps-next ps-wrap" aria-labelledby="ps-next-title">
        <header className="ps-section-heading ps-reveal">
          <p className="ps-eyebrow">Beyond the first read.</p>
          <h2 id="ps-next-title">
            Keep the clarity.
            <br />
            <span>Move things forward.</span>
          </h2>
        </header>
        <div className="ps-next__grid">
          <article className="ps-next-feature ps-reveal">
            <div className="ps-next-feature__visual ps-draft-art" aria-hidden="true">
              <div className="ps-mini-label">Agreement workspace · Preview</div>
              <div className="ps-draft-sheet">
                <span className="ps-demo-kicker">YOUR NEXT BEGINNING</span>
                <strong>Tenancy agreement</strong>
                {['Parties & premises', 'Duration & payment', 'Duties & responsibilities', 'Signatures'].map(
                  (title, i) => (
                    <div className="ps-draft-row" key={title}>
                      <Icon name="grip" size={16} />
                      <span>0{i + 1}</span>
                      {title}
                      <Icon name="check" size={14} />
                    </div>
                  )
                )}
              </div>
            </div>
            <div className="ps-next-feature__copy">
              <h3>
                A starting point.
                <br />
                Made your own.
              </h3>
              <p>
                Create an agreement draft, edit the wording, and arrange its sections. Keep building until it reflects
                what you need.
              </p>
              <Link to={draft} className="ps-text-link">
                Create an agreement <Icon name="arrow" size={18} />
              </Link>
            </div>
          </article>
          <article className="ps-next-feature ps-reveal">
            <div className="ps-next-feature__visual ps-report-art" aria-hidden="true">
              <div className="ps-mini-label">Your review, ready to revisit</div>
              <div className="ps-report-sheet">
                <Icon name="file" size={32} />
                <span>PLAINSIGHT</span>
                <strong>
                  Contract
                  <br />
                  analysis report.
                </strong>
                <div className="ps-paper-lines">
                  <i />
                  <i />
                  <i />
                </div>
                <div className="ps-report-sheet__footer">
                  <span>Findings & recommendations</span>
                  <Icon name="download" size={20} />
                </div>
              </div>
            </div>
            <div className="ps-next-feature__copy">
              <h3>
                A review you can
                <br />
                come back to.
              </h3>
              <p>
                Revisit saved analyses in History. Print or save your findings as a report, ready for your next
                conversation.
              </p>
              <Link to={user ? '/results' : '/signup'} className="ps-text-link">
                {user ? 'Open your history' : 'Start your first review'} <Icon name="arrow" size={18} />
              </Link>
            </div>
          </article>
        </div>
      </section>

      <section className="ps-finale ps-wrap ps-reveal" aria-labelledby="ps-finale-title">
        <p className="ps-eyebrow">Your next move starts with understanding.</p>
        <h2 id="ps-finale-title">
          Read it.
          <br />
          <span>See it. Understand it.</span>
        </h2>
        <p>Bring your agreement. Get a clearer perspective.</p>
        <PressLink to={start} className="ps-button">
          {user ? 'Analyse a document' : 'Create your free account'} <Icon name="arrow" size={20} />
        </PressLink>
        <p className="ps-finale__note">
          AI-assisted review to help you ask better questions.
          <br />
          It doesn’t replace professional legal advice.
        </p>
      </section>
    </div>
  )
}
