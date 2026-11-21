// One way to confirm a change anywhere in the app: notify('Profile updated.').
// The Toaster in App.jsx shows it; errors stay longer and are announced assertively.
export const NOTIFY_EVENT = 'plainsight:notify'
export const MAX_NOTICES = 3

let nextId = 1

/** Builds a notice. Tones: success, error, info. */
export function createNotice(message, tone = 'success') {
  const safeTone = ['success', 'error', 'info'].includes(tone) ? tone : 'info'
  return { id: nextId++, message: String(message), tone: safeTone, duration: safeTone === 'error' ? 7000 : 4500 }
}

/** Adds a notice to the stack: newest last, the same message is not shown twice, at most MAX_NOTICES. */
export function addNotice(list, notice) {
  const others = list.filter(item => item.message !== notice.message)
  return [...others, notice].slice(-MAX_NOTICES)
}

export function notify(message, tone = 'success') {
  if (!message || typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(NOTIFY_EVENT, { detail: createNotice(message, tone) }))
}
