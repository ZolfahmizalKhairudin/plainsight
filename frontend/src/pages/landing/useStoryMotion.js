import { useEffect } from 'react'

export default function useStoryMotion(rootRef, stepRefs, setActive) {
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const heroPhoto = root.querySelector('.ps-hero__photo')
    const hero = heroPhoto?.closest('.ps-hero')
    let observer
    let frame = 0
    let active = 0
    const revealAll = () => {
      root.dataset.motion = 'off'
      heroPhoto?.style.removeProperty('--photo-scale')
      root.querySelectorAll('.ps-reveal').forEach(el => el.classList.add('is-visible'))
    }
    const update = () => {
      frame = 0
      if (preference.matches) return
      if (hero && document.documentElement.dataset.glassPerformance !== 'economy') {
        const rect = hero.getBoundingClientRect()
        if (rect.bottom > 0 && rect.top < window.innerHeight) {
          const progress = Math.max(0, Math.min(1, -rect.top / rect.height))
          // Set on the photo, not the whole page, so each scroll frame restyles only the photo.
          heroPhoto.style.setProperty('--photo-scale', String(1.055 - progress * 0.055))
        }
      }
      const target = window.innerHeight * 0.54
      let nearest = 0
      let distance = Infinity
      stepRefs.current.forEach((el, index) => {
        if (!el) return
        const box = el.getBoundingClientRect()
        const next = Math.abs(box.top + box.height / 2 - target)
        if (next < distance) {
          nearest = index
          distance = next
        }
      })
      if (active !== nearest) {
        active = nearest
        setActive(nearest)
      }
    }
    const onScroll = () => {
      if (!frame && !preference.matches) frame = requestAnimationFrame(update)
    }
    const configure = () => {
      observer?.disconnect()
      if (preference.matches || !('IntersectionObserver' in window)) {
        revealAll()
        return
      }
      root.dataset.motion = 'on'
      observer = new IntersectionObserver(
        entries => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible')
              observer.unobserve(entry.target)
            }
          })
        },
        { rootMargin: '0px 0px -6% 0px', threshold: 0.08 }
      )
      root.querySelectorAll('.ps-reveal:not(.is-visible)').forEach(el => observer.observe(el))
      onScroll()
    }
    // Keyboard navigation must never land on an invisible call to action.
    const onFocus = event => event.target.closest('.ps-reveal')?.classList.add('is-visible')
    configure()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    preference.addEventListener('change', configure)
    root.addEventListener('focusin', onFocus)
    return () => {
      observer?.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      preference.removeEventListener('change', configure)
      root.removeEventListener('focusin', onFocus)
    }
  }, [rootRef, stepRefs, setActive])
}
