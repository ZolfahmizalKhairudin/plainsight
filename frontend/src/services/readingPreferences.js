import { useSyncExternalStore } from 'react'
const KEY = 'plainsight.textSize'
export const TEXT_SIZES = [
  { id: 'default', label: 'Default', scale: 1.125, mobileScale: 1 },
  { id: 'large', label: 'Large', scale: 1.25, mobileScale: 1.12 },
  { id: 'extra-large', label: 'Extra large', scale: 1.4, mobileScale: 1.25 },
]
const compactScreen = window.matchMedia('screen and (max-width: 700px)')
const valid = value => TEXT_SIZES.some(option => option.id === value)
let current = 'default'
try {
  const saved = localStorage.getItem(KEY)
  if (valid(saved)) current = saved
} catch {}
function apply() {
  document.documentElement.dataset.textSize = current
  const preference = TEXT_SIZES.find(item => item.id === current)
  const scale = compactScreen.matches ? preference.mobileScale : preference.scale
  document.documentElement.style.setProperty('--app-text-scale', String(scale))
}
function subscribe(notify) {
  const update = event => {
    if (event.type === 'storage') {
      if (event.key !== KEY && event.key !== null) return
      current = valid(event.newValue) ? event.newValue : 'default'
    }
    apply()
    notify()
  }
  window.addEventListener('plainsight:text-size', update)
  window.addEventListener('storage', update)
  compactScreen.addEventListener('change', update)
  return () => {
    window.removeEventListener('plainsight:text-size', update)
    window.removeEventListener('storage', update)
    compactScreen.removeEventListener('change', update)
  }
}
function setSize(value) {
  if (!valid(value)) return false
  current = value
  let saved = true
  try {
    localStorage.setItem(KEY, value)
  } catch {
    saved = false
  }
  apply()
  window.dispatchEvent(new Event('plainsight:text-size'))
  window.dispatchEvent(new Event('resize'))
  return saved
}
apply()
export function useTextSize() {
  const size = useSyncExternalStore(subscribe, () => current)
  return { size, setSize }
}
