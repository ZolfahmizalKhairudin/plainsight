import { createElement, useId, useLayoutEffect, useRef } from 'react'
import { ICONS } from './hairline/icons'

// Hairline Icons (MIT): drawn on a 20px grid with a separate 16px drawing for small sizes.
// Icons draw in currentColor. Without a label they are hidden from screen readers.
const SMALL = 18

// The set has only a down chevron; the other directions are the same drawing, turned.
const turned = degrees =>
  Object.fromEntries(
    Object.entries(ICONS['chevron-down']).map(([key, drawing]) => {
      const middle = Number(drawing.viewBox.split(' ')[2]) / 2
      return [key, { ...drawing, shapes: [['g', { transform: `rotate(${degrees} ${middle} ${middle})` }, drawing.shapes]] }]
    })
  )
const SHAPES = { ...ICONS, 'chevron-right': turned(-90), 'chevron-left': turned(90), 'chevron-up': turned(180) }

// The stroke follows the weight of the text beside the icon: the drawing's own width is the
// medium (500) weight, thinner next to regular text and heavier next to bold text.
const WEIGHT_SCALE = [
  [400, 0.86],
  [500, 1],
  [600, 1.14],
  [Infinity, 1.29],
]
const strokeFor = (base, weight) => {
  if (base > 3) return base // dot icons draw with a fat stroke on purpose
  const scale = WEIGHT_SCALE.find(([max]) => weight <= max)[1]
  return Math.round(base * scale * 100) / 100
}

function render(shape, uid, key) {
  const [tag, props, children] = shape
  const own = { ...props, key }
  // Masks reference each other by id; make ids unique per icon so two icons never collide.
  if (own.id) own.id = `${uid}-${own.id}`
  if (own.mask) own.mask = own.mask.replace('#', `#${uid}-`)
  return createElement(tag, own, children?.map((child, i) => render(child, uid, i)))
}

export default function Icon({ name, size = 20, label, className, ...props }) {
  const uid = useId().replace(/:/g, '')
  const ref = useRef(null)
  const icon = SHAPES[name]
  const drawing = icon && (size < SMALL && icon['16'] ? icon['16'] : icon['20'])
  const base = Number(drawing?.strokeWidth) || 1.75
  const fixed = props.strokeWidth != null

  useLayoutEffect(() => {
    const svg = ref.current
    if (!svg || fixed || !svg.parentElement) return
    const weight = Number(getComputedStyle(svg.parentElement).fontWeight) || 400
    svg.setAttribute('stroke-width', String(strokeFor(base, weight)))
  })

  if (!icon) return null
  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={drawing.viewBox}
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={base}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className ? `ps-icon ${className}` : 'ps-icon'}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : 'true'}
      focusable="false"
      data-icon={name}
      {...props}
    >
      {drawing.shapes.map((shape, i) => render(shape, uid, i))}
    </svg>
  )
}
