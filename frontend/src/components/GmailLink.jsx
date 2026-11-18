import { PressAnchor } from './PressButton'
export default function GmailLink({ inline = false, compact = false }) {
  const web = 'https://mail.google.com/mail/u/0/'
  if (compact)
    return (
      <a className="gmail-link--compact" href={web} target="_blank" rel="noopener noreferrer">
        Open Gmail <span aria-hidden="true">↗</span>
      </a>
    )

  const ua = navigator.userAgent
  const android = /Android/i.test(ua)
  const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const href = android
    ? `intent://mail.google.com/mail/u/0/#Intent;scheme=https;package=com.google.android.gm;S.browser_fallback_url=${encodeURIComponent(web)};end`
    : ios
      ? 'googlegmail://'
      : web
  const links = (
    <>
      <PressAnchor
        className="btn btn--primary"
        href={href}
        target={android || ios ? undefined : '_blank'}
        rel="noopener noreferrer"
      >
        Open Gmail
      </PressAnchor>
      {(android || ios) && (
        <PressAnchor className="btn btn--ghost" href={web} target="_blank" rel="noopener noreferrer">
          Open Gmail in browser
        </PressAnchor>
      )}
    </>
  )
  return inline ? links : <div className="gmail-actions">{links}</div>
}
