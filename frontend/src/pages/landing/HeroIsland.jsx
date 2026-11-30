import { useEffect, useLayoutEffect, useRef, useState } from 'react'

// An illustrative review, told one step at a time in a pill that resizes to fit each step.
const STEPS = [
  { tone: 'idle', text: 'Reading · Tenancy agreement.pdf' },
  { tone: 'high', text: 'Clause 4 · Indemnity reaches the landlord’s own negligence' },
  { tone: 'medium', text: 'Clause 3 · Deposit is non-refundable' },
  { tone: 'ok', text: 'Each finding checked against the source wording' },
]

export default function HeroIsland() {
  const [step, setStep] = useState(0)
  const [width, setWidth] = useState(null)
  const textRef = useRef(null)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => setStep(value => (value + 1) % STEPS.length), 2800)
    return () => window.clearInterval(timer)
  }, [])

  useLayoutEffect(() => {
    if (textRef.current) setWidth(textRef.current.scrollWidth)
  }, [step])

  const current = STEPS[step]
  return (
    <div className="ps-island" data-tone={current.tone} aria-hidden="true">
      <span className="ps-island__pulse" />
      <span className="ps-island__window" style={width ? { width } : undefined}>
        <span ref={textRef} key={step} className="ps-island__text">
          {current.text}
        </span>
      </span>
      <span className="ps-island__tag">Example</span>
    </div>
  )
}
