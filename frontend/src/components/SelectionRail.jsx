import { forwardRef, useLayoutEffect, useRef } from 'react'

/** One measured highlight: follows real controls, including after text-size changes. */
const SelectionRail = forwardRef(function SelectionRail({ children, className = '', activeSelector = '[aria-pressed="true"]', ...props }, forwardedRef) {
  const root = useRef(null)
  useLayoutEffect(() => {
    const node = root.current
    const measure = () => {
      const active = node.querySelector(activeSelector)
      if (!active || !node.offsetWidth) { node.dataset.ready = 'false'; return }
      const outer = node.getBoundingClientRect(), box = active.getBoundingClientRect()
      node.style.setProperty('--rail-x', `${box.left - outer.left - node.clientLeft + node.scrollLeft}px`)
      node.style.setProperty('--rail-y', `${box.top - outer.top - node.clientTop + node.scrollTop}px`)
      node.style.setProperty('--rail-w', `${box.width}px`)
      node.style.setProperty('--rail-h', `${box.height}px`)
      node.dataset.ready = 'true'
    }
    measure()
    if (!('ResizeObserver' in window)) {
      window.addEventListener('resize', measure)
      return () => window.removeEventListener('resize', measure)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    Array.from(node.children).forEach(child => observer.observe(child))
    return () => observer.disconnect()
  })
  return <div ref={node => { root.current = node; if (typeof forwardedRef === 'function') forwardedRef(node); else if (forwardedRef) forwardedRef.current = node }} className={`ps-selection-rail ${className}`} {...props}>
    <span className="ps-selection-rail__glider" aria-hidden="true" />{children}
  </div>
})
export default SelectionRail
