import { useEffect, useRef, useState } from 'react'
import { ROUTE } from './content'
import { clamp, drive, easeOutCubic, range } from './scroll'

// One leg per step, drawn in its own slice of the stage's progress.
// 0.06–0.92  the four legs draw one after another; the rider follows the leg being drawn
const WINDOW = [0.06, 0.92]

// The route: wide and gentle on a desktop, a tall zigzag on a phone. Each leg ends at a step.
const WIDE = {
  view: '0 0 1200 320',
  nodes: [
    [90, 230],
    [420, 110],
    [760, 220],
    [1110, 90],
  ],
  legs: ['M40 270 C 70 250, 60 235, 90 230', 'M90 230 C 220 210, 300 110, 420 110', 'M420 110 C 560 110, 620 220, 760 220', 'M760 220 C 900 220, 980 90, 1110 90'],
}
const TALL = {
  view: '0 0 360 640',
  nodes: [
    [70, 90],
    [290, 250],
    [70, 410],
    [290, 570],
  ],
  legs: ['M70 20 C 70 50, 70 70, 70 90', 'M70 90 C 70 190, 290 150, 290 250', 'M290 250 C 290 350, 70 310, 70 410', 'M70 410 C 70 510, 290 470, 290 570'],
}

export default function RouteStage() {
  const stage = useRef(null)
  const [tall, setTall] = useState(() => window.matchMedia('(max-width: 700px)').matches)
  const route = tall ? TALL : WIDE

  useEffect(() => {
    const media = window.matchMedia('(max-width: 700px)')
    const update = () => setTall(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    const root = stage.current
    const legs = [...root.querySelectorAll('.tide-route__leg')]
    const nodes = [...root.querySelectorAll('.tide-route__node')]
    const rider = root.querySelector('.tide-route__rider')
    const steps = [...root.querySelectorAll('.tide-route__step')]
    const bars = [...root.querySelectorAll('.tide-route__bars i')]
    const counter = root.querySelector('.tide-route__count')
    const lengths = legs.map(path => path.getTotalLength())
    let current = -1

    return drive(root, p => {
      const u = range(p, ...WINDOW) * legs.length
      const active = clamp(Math.floor(u), 0, legs.length - 1)
      legs.forEach((path, i) => {
        const k = easeOutCubic(clamp(u - i))
        path.style.strokeDashoffset = String(1 - k)
        nodes[i].dataset.on = k > 0.98 ? 'true' : 'false'
        if (i === active) {
          const pt = path.getPointAtLength(lengths[i] * k)
          rider.setAttribute('transform', `translate(${pt.x} ${pt.y})`)
        }
      })
      if (active !== current) {
        current = active
        steps.forEach((el, i) => (el.dataset.active = String(i === active)))
        bars.forEach((el, i) => (el.dataset.on = String(i <= active)))
        counter.textContent = `Step ${String(active + 1).padStart(2, '0')} / ${String(legs.length).padStart(2, '0')}`
      }
    })
  }, [tall])

  return (
    <section ref={stage} className="tide-stage tide-route" aria-labelledby="tide-route-title">
      <div className="tide-stage__pin">
        <div className="tide-wrap tide-route__grid">
          <header className="tide-route__head">
            <p className="tide-eyebrow">{ROUTE.eyebrow}</p>
            <h2 id="tide-route-title">{ROUTE.title}</h2>
            <p className="tide-route__count tide-mono" aria-hidden="true">
              Step 01 / 04
            </p>
            <span className="tide-route__bars" aria-hidden="true">
              {ROUTE.steps.map(step => (
                <i key={step.title} />
              ))}
            </span>
          </header>

          <svg className="tide-route__map" viewBox={route.view} aria-hidden="true" key={route.view}>
            <g className="tide-route__ghost">
              {route.legs.map(d => (
                <path key={d} d={d} />
              ))}
            </g>
            <g>
              {route.legs.map(d => (
                <path key={d} className="tide-route__leg" d={d} pathLength="1" strokeDasharray="1 1" strokeDashoffset="1" />
              ))}
            </g>
            {route.nodes.map(([x, y], i) => (
              <g key={i} className="tide-route__node" transform={`translate(${x} ${y})`} data-on="false">
                <circle r="16" />
                <text dy="5">{i + 1}</text>
              </g>
            ))}
            <g className="tide-route__rider">
              <circle r="12" className="tide-route__halo" />
              <circle r="5" />
            </g>
          </svg>

          <ol className="tide-route__steps">
            {ROUTE.steps.map((step, i) => (
              <li key={step.title} className="tide-route__step" data-active={i === 0 ? 'true' : 'false'}>
                <span className="tide-mono">0{i + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
