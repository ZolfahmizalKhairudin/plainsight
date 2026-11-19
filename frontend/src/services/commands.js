// Command bar logic: which commands a visitor sees, and how a typed query ranks them.
// Kept free of React so it can be tested on its own.

const MEMBER_PAGES = [
  ['Home', '/', 'Your workspace'],
  ['Analyse a document', '/analyse', 'Upload or paste an agreement'],
  ['Compare versions', '/compare', 'See what changed between two drafts'],
  ['Create an agreement', '/agreements', 'Draft from a brief'],
  ['Improve a document', '/editor', 'Review suggested edits'],
  ['History', '/results', 'Saved analyses and drafts'],
  ['Profile', '/profile', 'Your details and photos'],
  ['Settings', '/settings', 'Account, email and password'],
]
const ADMIN_PAGES = [
  ['Admin console', '/admin', 'Overview and activity'],
  ['Users', '/admin/users', 'Manage accounts'],
  ['All analyses', '/admin/analyses', 'Names and dates only'],
  ['Saved agreements', '/admin/agreements', 'Names and dates only'],
  ['Documents', '/admin/documents', 'Stored document records'],
]
const GUEST_PAGES = [
  ['Home', '/', 'What Plainsight does'],
  ['Sign in', '/login', 'Open your account'],
  ['Create an account', '/signup', 'Start for free'],
  ['Forgot password', '/forgot-password', 'Reset by email'],
]

/** Every command for this visitor, before any search. */
export function buildCommands({ user, theme, textSizes = [], recent = [] }) {
  const page = group => ([title, to, hint]) => ({ id: `go:${to}`, group, title, hint, to })
  const list = []
  if (user) {
    list.push(...MEMBER_PAGES.map(page('Go to')))
    if (user.is_admin) list.push(...ADMIN_PAGES.map(page('Administration')))
    list.push(...recent.map(item => ({ ...item, group: 'Recent work' })))
  } else list.push(...GUEST_PAGES.map(page('Go to')))

  for (const mode of ['light', 'dark', 'system'])
    list.push({
      id: `theme:${mode}`,
      group: 'Preferences',
      title: `Display mode: ${mode[0].toUpperCase()}${mode.slice(1)}`,
      hint: theme === mode ? 'Current' : 'Switch',
      action: { type: 'theme', value: mode },
      keywords: 'theme appearance colour',
    })
  for (const size of textSizes)
    list.push({
      id: `text:${size.id}`,
      group: 'Preferences',
      title: `Text size: ${size.label}`,
      hint: 'Reading comfort',
      action: { type: 'text-size', value: size.id },
      keywords: 'font zoom bigger smaller',
    })
  list.push({ id: 'top', group: 'Preferences', title: 'Back to top', hint: 'Scroll up', action: { type: 'top' } })
  if (user)
    list.push({ id: 'sign-out', group: 'Account', title: 'Sign out', hint: 'Asks first', action: { type: 'sign-out' } })
  return list
}

/** Score one text against a query: 0 means no match, higher is better. */
export function matchScore(text, query) {
  const haystack = text.toLowerCase()
  const needle = query.trim().toLowerCase()
  if (!needle) return 1
  if (haystack.startsWith(needle)) return 100 - haystack.length / 100
  const words = haystack.split(/[^a-z0-9]+/)
  if (words.some(word => word.startsWith(needle))) return 80 - haystack.length / 100
  if (haystack.includes(needle)) return 60 - haystack.length / 100
  // Letters in order, such as "crag" for "Create an agreement".
  let at = 0
  for (const letter of needle) {
    at = haystack.indexOf(letter, at)
    if (at < 0) return 0
    at += 1
  }
  return 20 - haystack.length / 100
}

// Hints and keywords only count for whole-word or in-text matches, never loose letter matches.
const hintScore = (text, query) => {
  const score = matchScore(text, query)
  return score >= 50 ? score * 0.6 : 0
}

/** Commands that match the query, best first; group order is kept when the query is empty. */
export function filterCommands(commands, query) {
  if (!query.trim()) return commands
  return commands
    .map((command, index) => ({
      command,
      index,
      score: Math.max(
        matchScore(command.title, query),
        hintScore(`${command.hint || ''} ${command.keywords || ''}`, query)
      ),
    }))
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(item => item.command)
}

/** Whether a key press happened while the visitor was typing somewhere. */
export function isTyping(target) {
  if (!target || typeof target !== 'object') return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!target.isContentEditable
}
