import { firstPage } from './firstPage'

/** The loading-skeleton shape for each page, so a page loads into an outline of itself. */
export const PAGE_SKELETONS = {
  Landing: 'landing',
  MemberHome: 'home',
  Login: 'auth',
  Signup: 'auth',
  ForgotPassword: 'auth',
  VerifyEmailChange: 'auth',
  Analyse: 'fields',
  Compare: 'fields',
  Results: 'rows',
  ResultDetail: 'report',
  ContractChat: 'chat',
  CreateAgreement: 'document',
  DocumentEditor: 'document',
  Profile: 'profile',
  Settings: 'fields',
  AdminDashboard: 'dashboard',
  AdminUsers: 'table',
  AdminAnalyses: 'table',
  SavedAgreements: 'table',
  AdminDocuments: 'table',
  AdminEditUser: 'fields',
}

const ADMIN_PAGES = new Set(['AdminDashboard', 'AdminUsers', 'AdminAnalyses', 'SavedAgreements', 'AdminDocuments', 'AdminEditUser'])

/** Which skeleton to show for a URL, and whether it sits inside the admin console. */
export function skeletonFor(pathname, signedIn) {
  const page = firstPage(pathname, signedIn)
  return { layout: PAGE_SKELETONS[page] || 'rows', admin: ADMIN_PAGES.has(page) }
}
