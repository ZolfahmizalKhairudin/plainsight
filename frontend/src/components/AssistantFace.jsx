import { useEffect, useRef } from 'react'
import { Face } from '@bwnd/bbot/react'
import './AssistantFace.css'

// Plainsight's assistant face (bbot, MIT). The expression springs from one mood to the next;
// `reaction` fires a one-shot move (bounce, nod, shake…) whenever its value changes.
// bbot honours prefers-reduced-motion: no blinking, wandering or reactions.
export default function AssistantFace({ expression = 'idle', size = 40, reaction, track = false, label, className = '' }) {
  const face = useRef(null)
  useEffect(() => {
    if (reaction) face.current?.react(reaction)
  }, [reaction])
  return (
    <span
      className={`assistant-face ${className}`.trim()}
      style={{ width: size, height: size }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : 'true'}
    >
      <Face ref={face} size={size} expression={expression} track={track} />
    </span>
  )
}
