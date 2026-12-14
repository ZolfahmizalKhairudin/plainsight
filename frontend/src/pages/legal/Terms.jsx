import LegalPage from './LegalPage'

const sections = [
  [
    'What Plainsight is',
    <p>
      Plainsight helps you read agreements: it flags clauses worth a closer look, explains them in plain language,
      drafts agreements and suggests edits. It was built as a Computer Science final-year project at Universiti
      Teknologi MARA (UiTM).
    </p>,
  ],
  [
    'Not legal advice',
    <p>
      Plainsight's findings, explanations and drafts are produced with AI and can be wrong or incomplete. They are a
      starting point for your own reading, not legal advice. Check anything important with a qualified lawyer before
      you sign or rely on it.
    </p>,
  ],
  [
    'Your account',
    <ul>
      <li>Keep your sign-in details to yourself. You are responsible for what happens in your account.</li>
      <li>Give a real email address. It is used to verify your account and to reset your password.</li>
      <li>You can delete your account at any time in Settings.</li>
    </ul>,
  ],
  [
    'Your documents',
    <>
      <p>
        What you upload and write stays yours. By using Plainsight, you let it process that content to give you
        reviews, drafts and answers, as described in the privacy policy.
      </p>
      <p>Only upload documents you are allowed to share.</p>
    </>,
  ],
  [
    'Fair use',
    <ul>
      <li>Do not try to reach other people's accounts or data, or get around sign-in and usage limits.</li>
      <li>Do not overload the service or use it to send unwanted email.</li>
      <li>Accounts that break these rules may be suspended or removed.</li>
    </ul>,
  ],
  [
    'The service',
    <p>
      Plainsight is provided as it is, without guarantees that it will always be available or free of errors.
      Features may change, and the service may end.
    </p>,
  ],
]

export default function Terms() {
  return (
    <LegalPage
      title="Terms of use"
      updated="14 December 2026"
      intro="The ground rules for using Plainsight."
      sections={sections}
      other={{ to: '/privacy', label: 'Privacy policy' }}
    />
  )
}
