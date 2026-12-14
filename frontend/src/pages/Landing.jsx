import { PressLink } from '../components/PressButton'
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import './LandingExperience.css'
import './HomeContractPreview.css'

import Icon from './landing/Icon'
import HeroPreview from './landing/HeroPreview'
import StoryVisual from './landing/StoryVisuals'
import useStoryMotion from './landing/useStoryMotion'
import HeroIsland from './landing/HeroIsland'
import { useMagnetic, useTilt } from '../services/pointerEffects'
import { commandKeyLabel } from '../components/CommandPalette'

// Clause types the review looks for, shown as a moving strip under the hero.
const CLAUSES = [
  ['high', 'Unilateral termination'],
  ['medium', 'Automatic renewal'],
  ['high', 'Unlimited indemnity'],
  ['medium', 'Non-refundable deposit'],
  ['low', 'Late payment penalty'],
  ['ok', 'Governing law'],
  ['medium', 'Notice period'],
  ['high', 'Liability cap removed'],
  ['low', 'Confidentiality term'],
  ['ok', 'Intellectual property'],
]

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
    text: 'An overall risk level, a count of what was found, and a level for each of five categories help you prioritise your review. Move from a wall of words to a clearer view of your agreement.',
    detail: 'Liability · Payment · IP · Confidentiality · Termination',
  },
]

export default function Landing() {
  const { user } = useAuth()
  const rootRef = useRef(null)
  const stepRefs = useRef([])
  const [active, setActive] = useState(0)
  useStoryMotion(rootRef, stepRefs, setActive)
  useTilt(rootRef, '.ps-next-feature__visual, .ps-translation__original', 6)
  useMagnetic(rootRef, '.ps-button')
  const start = user ? '/analyse' : '/signup'
  const draft = user ? '/agreements' : '/signup'

  return (
    <div className="ps-landing" ref={rootRef}>
      <section className="ps-hero" aria-labelledby="ps-hero-title">
        <div className="ps-hero__copy ps-wrap">
          <HeroIsland />
          <p className="ps-eyebrow">
            {user
              ? `Welcome back${user.first_name ? `, ${user.first_name}` : ''}.`
              : 'A clearer way to read contracts.'}
          </p>
          <h1 id="ps-hero-title">
            <span className="ps-rise">Before you sign.</span>
            <br />
            <span className="ps-rise">See it in Plainsight.</span>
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
          <p className="ps-hero__keys">
            Press <kbd className="ps-kbd">{commandKeyLabel()}</kbd> <kbd className="ps-kbd">K</kbd> anywhere to jump
            to a page or setting.
          </p>
        </div>
        <HeroPreview />
      </section>

      <section
        className="ps-marquee"
        aria-label={`Clauses Plainsight looks for: ${CLAUSES.map(([, name]) => name).join(', ')}`}
      >
        <div className="ps-marquee__track" aria-hidden="true">
          {[0, 1].map(copy => (
            <div className="ps-marquee__set" key={copy}>
              {CLAUSES.map(([risk, name]) => (
                <span className="ps-marquee__item" data-risk={risk} key={name}>
                  <i />
                  {name}
                </span>
              ))}
            </div>
          ))}
        </div>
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
