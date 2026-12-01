import { createElement, useId } from 'react'
import { ICONS } from './hairline/icons'

// Hairline Icons (MIT): drawn on a 20px grid with a separate 16px drawing for small sizes.
// Icons draw in currentColor. Without a label they are hidden from screen readers.
const SMALL = 18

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
  const icon = ICONS[name]
  if (!icon) return null
  const drawing = size < SMALL && icon['16'] ? icon['16'] : icon['20']
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={drawing.viewBox}
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={drawing.strokeWidth || 1.75}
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
