import { useEffect, useRef } from 'react'
import { bandFor, scoreOf } from '../../services/riskExplanation'
import { FINDINGS, READ, SAMPLE } from './content'
import { clamp, drive, easeOutCubic, lerp, range } from './scroll'

// Beats, as windows of the stage's scroll progress:
// 0.00–0.08  the agreement and the panel settle in
// for each finding k, starting at START[k]:
//   -0.07–+0.01  the page moves so the clause sits in view
//    0.00–+0.08  the highlighter sweeps the clause
//   +0.06–+0.14  the plain-English card lands
//   +0.08–+0.16  the score counts up to its new total
// 0.80–0.90  the verdict appears
const START = [0.12, 0.36, 0.6]
const VERDICT = [0.8, 0.9]
const READING = [0.04, 0.8]

// The same scoring the real reports use (scoring v4): 60, then 74, then 83.
const TOTALS = FINDINGS.map((_, k) => scoreOf(FINDINGS.slice(0, k + 1).map(f => ({ risk: f.risk }))))
const RISK_WORD = { high: 'High', medium: 'Medium', low: 'Low' }

export default function ReadStage() {
  const stage = useRef(null)

  useEffect(() => {
    const root = stage.current
    const sheet = root.querySelector('.tide-paper__sheet')
    const windowEl = root.querySelector('.tide-paper__window')
    const marks = [...root.querySelectorAll('.tide-clause__mark')]
    const flags = [...root.querySelectorAll('.tide-clause__flag')]
    const cards = [...root.querySelectorAll('.tide-finding')]
    const score = root.querySelector('.tide-score__value')
    const band = root.querySelector('.tide-score__band')
    const meter = root.querySelector('.tide-score__meter i')
    const counter = root.querySelector('.tide-read__count')
    const verdict = root.querySelector('.tide-read__verdict')
    const intro = root.querySelectorAll('.tide-read__in')
    const narrow = window.matchMedia('(max-width: 900px)')

    // Where the page has to sit so each flagged clause is in view. Measured, then reused every frame.
    let stops = []
    const measure = () => {
      const view = windowEl.clientHeight
      const max = Math.max(0, sheet.scrollHeight - view)
      stops = marks.map(mark => clamp(mark.closest('.tide-clause').offsetTop - view * 0.3, 0, max))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(windowEl)
    document.fonts?.ready.then(measure)

    let lastBand = ''
    let lastCount = -1
    const stop = drive(root, p => {
      const settle = easeOutCubic(range(p, 0, 0.08))
      intro.forEach(el => {
        el.style.opacity = String(settle)
        el.style.transform = `translate3d(0, ${(1 - settle) * 32}px, 0)`
      })

      // The page glides from one flagged clause to the next.
      let y = 0
      START.forEach((s, k) => {
        y = lerp(y, stops[k] ?? 0, easeOutCubic(range(p, s - 0.07, s + 0.01)))
      })
      sheet.style.transform = `translate3d(0, ${-y}px, 0)`

      let shown = 0
      START.forEach((s, k) => {
        const hl = easeOutCubic(range(p, s, s + 0.08))
        marks[k].style.setProperty('--hl', hl.toFixed(3))
        flags[k].style.opacity = String(easeOutCubic(range(p, s + 0.04, s + 0.1)))

        const inK = easeOutCubic(range(p, s + 0.06, s + 0.14))
        // On a phone the cards share one spot, so each one gives way to the next.
        const next = START[k + 1] === undefined ? 0 : easeOutCubic(range(p, START[k + 1] + 0.06, START[k + 1] + 0.14))
        const out = narrow.matches ? next : 0
        cards[k].style.opacity = String(inK * (1 - out))
        cards[k].style.transform = `translate3d(0, ${(1 - inK) * 28 - out * 12}px, 0)`
        const fold = !narrow.matches && next > 0.5 ? 'true' : 'false'
        if (cards[k].dataset.compact !== fold) cards[k].dataset.compact = fold

        // The windows follow each other, so each count starts where the previous one ended.
        shown = lerp(shown, TOTALS[k], easeOutCubic(range(p, s + 0.08, s + 0.16)))
      })
      const value = Math.round(shown)
      score.textContent = String(value)
      meter.style.transform = `scaleX(${(shown / 100).toFixed(4)})`
      const level = bandFor(value).level
      if (level !== lastBand) {
        lastBand = level
        root.dataset.band = level
        band.textContent = level === 'ok' ? 'No issues scored yet' : `${bandFor(value).label} risk`
      }

      const read = Math.round(range(p, ...READING) * SAMPLE.clauses.length)
      if (read !== lastCount) {
        lastCount = read
        counter.textContent = `${String(read).padStart(2, '0')} / ${SAMPLE.clauses.length}`
      }

      const v = easeOutCubic(range(p, ...VERDICT))
      verdict.style.opacity = String(v)
      verdict.style.transform = `translate3d(0, ${(1 - v) * 16}px, 0)`
    })
    return () => {
      stop()
      ro.disconnect()
    }
  }, [])

  return (
    <section ref={stage} className="tide-stage tide-read" id="tide-read" aria-labelledby="tide-read-title" data-band="ok">
      <div className="tide-stage__pin">
        <div className="tide-wrap tide-read__grid">
          <header className="tide-read__head tide-read__in">
            <p className="tide-eyebrow">{READ.eyebrow}</p>
            <h2 id="tide-read-title">
              {READ.title[0]}
              <br />
              {READ.title[1]} <em className="tide-serif">{READ.serif}</em> {READ.last}
            </h2>
          </header>

          <div className="tide-paper tide-read__in">
            <div className="tide-paper__bar" aria-hidden="true">
              <span className="tide-paper__kicker">{SAMPLE.kicker}</span>
              <span>
                Clauses read <b className="tide-read__count">00 / {SAMPLE.clauses.length}</b>
              </span>
            </div>
            <div className="tide-paper__window">
              <article className="tide-paper__sheet" aria-label={`${SAMPLE.title}, a sample agreement`}>
                <h3>{SAMPLE.title}</h3>
                <ol>
                  {SAMPLE.clauses.map(clause => (
                    <li key={clause.n} className="tide-clause">
                      <span className="tide-clause__n">{clause.n}</span>
                      <p>
                        {clause.finding === undefined ? (
                          clause.text
                        ) : (
                          <>
                            <mark className="tide-clause__mark">{clause.text}</mark>
                            <span className="tide-clause__flag" data-risk={FINDINGS[clause.finding].risk}>
                              {RISK_WORD[FINDINGS[clause.finding].risk]} · {FINDINGS[clause.finding].category}
                            </span>
                          </>
                        )}
                      </p>
                    </li>
                  ))}
                </ol>
              </article>
            </div>
          </div>

          <div className="tide-read__panel tide-read__in">
            <div className="tide-score" aria-hidden="true">
              <span className="tide-score__label">Risk score</span>
              <span className="tide-score__value">0</span>
              <span className="tide-score__of">/ 100</span>
              <span className="tide-score__band">No issues scored yet</span>
              <span className="tide-score__meter">
                <i />
              </span>
            </div>
            <ol className="tide-findings" aria-label="Findings in the sample agreement">
              {FINDINGS.map(finding => (
                <li key={finding.title} className="tide-finding" data-risk={finding.risk}>
                  <span className="tide-finding__tag">
                    {RISK_WORD[finding.risk]} · {finding.category}
                  </span>
                  <strong>{finding.title}</strong>
                  <p>{finding.plain}</p>
                  <p className="tide-finding__ask">{finding.ask}</p>
                </li>
              ))}
            </ol>
            <p className="tide-read__verdict">
              <b>
                High risk · {TOTALS.at(-1)} / 100 · {FINDINGS.length} findings
              </b>
              {READ.verdict}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
