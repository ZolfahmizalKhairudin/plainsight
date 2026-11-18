import { useState } from 'react'
import { GlassChoices } from '../../components/GlassControls'
import Icon from './Icon'

// Product illustrations are deliberately labelled examples, never live results.
export default function HeroPreview() {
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
