import { useLayoutEffect, useRef, useState } from 'react'
import Icon from './Icon'

/** An icon that changes with state. The outgoing icon blurs as it fades out (motion.css). */
export default function SwapIcon({ name, ...props }) {
  const last = useRef(name)
  const [gone, setGone] = useState(null)

  useLayoutEffect(() => {
    if (last.current === name) return
    setGone({ name: last.current, key: `${last.current}-${Date.now()}` })
    last.current = name
  }, [name])

  return (
    <span className="ps-swap-icon" data-swapping={gone ? '' : undefined}>
      <Icon key={name} name={name} {...props} className="ps-swap-icon__in" />
      {gone && (
        <Icon key={gone.key} name={gone.name} {...props} className="ps-swap-icon__out" onAnimationEnd={() => setGone(null)} />
      )}
    </span>
  )
}
