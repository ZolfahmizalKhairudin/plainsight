import { useSyncExternalStore } from 'react'
const media = window.matchMedia('(prefers-color-scheme: dark)')
function snapshot() {
  let mode = 'system'
  try {
    const saved = localStorage.getItem('theme')
    if (['light', 'dark', 'system'].includes(saved)) mode = saved
  } catch {}
  const theme = mode === 'system' ? (media.matches ? 'dark' : 'light') : mode
  return `${mode}:${theme}`
}
function apply() {
  const [mode, theme] = snapshot().split(':')
  document.documentElement.dataset.theme = theme
  document.documentElement.dataset.themeMode = mode
  document.documentElement.style.colorScheme = theme
}
function subscribe(notify) {
  const update = event => {
    if (event?.type === 'storage' && event.key !== 'theme' && event.key !== null) return
    apply()
    notify()
  }
  window.addEventListener('plainsight:theme', update)
  window.addEventListener('storage', update)
  media.addEventListener('change', update)
  return () => {
    window.removeEventListener('plainsight:theme', update)
    window.removeEventListener('storage', update)
    media.removeEventListener('change', update)
  }
}
function setMode(mode) {
  if (!['light', 'dark', 'system'].includes(mode)) return
  try {
    localStorage.setItem('theme', mode)
  } catch {
    return
  }
  apply()
  window.dispatchEvent(new Event('plainsight:theme'))
}
apply()
export function useTheme() {
  const value = useSyncExternalStore(subscribe, snapshot)
  const [mode, theme] = value.split(':')
  return { mode, theme, setMode }
}
