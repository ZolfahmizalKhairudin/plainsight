import { useRef } from 'react'

// Optical filters are disabled for the performance-focused presentation.
// Shared controls retain their CSS material, press feedback and smooth dragging.
export function useGlassAvailable() {
  return false
}

export default function useLiquidGlass() {
  const surface = useRef(null)
  return { ref: surface, className: '' }
}
