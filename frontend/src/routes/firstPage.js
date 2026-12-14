/**
 * Which page a first visit to a URL will show, so its code can start downloading
 * while the session is restored. Must match the routes in App.jsx.
 */
export function firstPage(pathname, signedIn) {
  const path = pathname.replace(/\/+$/, '') || '/'
  if (path === '/') return signedIn ? 'MemberHome' : 'Landing'
  const guest = { '/login': 'Login', '/signup': 'Signup' }[path]
  if (guest) return signedIn ? 'MemberHome' : guest
  const open = {
    '/forgot-password': 'ForgotPassword',
    '/verify-email-change': 'VerifyEmailChange',
    '/privacy': 'Privacy',
    '/terms': 'Terms',
  }[path]
  if (open) return open
  if (!signedIn) return 'Login'
  const fixed = {
    '/analyse': 'Analyse',
    '/compare': 'Compare',
    '/results': 'Results',
    '/agreements': 'CreateAgreement',
    '/editor': 'DocumentEditor',
    '/profile': 'Profile',
    '/settings': 'Settings',
    '/admin': 'AdminDashboard',
    '/admin/users': 'AdminUsers',
    '/admin/analyses': 'AdminAnalyses',
    '/admin/agreements': 'SavedAgreements',
    '/admin/documents': 'AdminDocuments',
  }[path]
  if (fixed) return fixed
  if (/^\/results\/[^/]+\/chat$/.test(path)) return 'ContractChat'
  if (/^\/results\/[^/]+$/.test(path)) return 'ResultDetail'
  if (/^\/admin\/users\/[^/]+\/edit$/.test(path)) return 'AdminEditUser'
  return null
}
