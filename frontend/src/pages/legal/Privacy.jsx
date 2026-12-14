import LegalPage from './LegalPage'

const sections = [
  [
    'What Plainsight stores',
    <>
      <ul>
        <li>
          <strong>Your account:</strong> your name, username, email address and role, and your company if you add
          one. Your password is stored only as a one-way hash, never as the password itself.
        </li>
        <li>
          <strong>Your profile images:</strong> a profile picture and cover photo, if you upload them.
        </li>
        <li>
          <strong>Your saved work:</strong> agreement reviews (including the agreement text), agreement drafts and
          their versions, and documents you edit.
        </li>
        <li>
          <strong>Sign-in safety:</strong> counts of failed sign-in attempts and email codes sent, so that accounts
          cannot be guessed or flooded with email.
        </li>
      </ul>
    </>,
  ],
  [
    'Documents you upload',
    <>
      <p>
        An uploaded file goes to private, temporary storage. Plainsight reads the text out of it and then deletes the
        file. A daily clean-up removes any upload that was left behind. Text you choose to keep, such as a saved review,
        stays in your account until you delete it.
      </p>
      <p>Uploads are limited to 10 MiB, and extracted or pasted text to 100,000 characters.</p>
    </>,
  ],
  [
    'Services that help run Plainsight',
    <>
      <p>Plainsight shares only what each service needs to do its job:</p>
      <ul>
        <li>
          <strong>Google Gemini</strong> receives the relevant text of your document to review it, draft agreements
          and answer your questions about it.
        </li>
        <li>
          <strong>Supabase</strong> hosts the database and the private file storage.
        </li>
        <li>
          <strong>Vercel</strong> hosts the website and its server.
        </li>
        <li>
          <strong>Brevo</strong> sends account emails, such as verification codes and password-reset links.
        </li>
        <li>
          <strong>Google sign-in</strong>, if you use it, tells Plainsight your name and your verified email address.
          Plainsight never sees your Google password.
        </li>
        <li>
          <strong>Inkfolk</strong> draws the default avatar for people without a profile picture. Your browser asks
          Inkfolk for an image using a code made from your account number. Your name and email are not sent.
        </li>
      </ul>
      <p>Plainsight does not sell your data and does not show advertising.</p>
    </>,
  ],
  [
    'In your browser',
    <p>
      Your browser keeps your sign-in session and your theme choice in its local storage. Signing out removes the
      session.
    </p>,
  ],
  [
    'Deleting your account',
    <p>
      You can delete your account at any time in Settings. This removes your account and everything tied to it: saved
      reviews, drafts, edited documents and profile images. One record is kept for 60 days: a coded fingerprint of
      your email address and the date, so the same address cannot open a new account straight away. It cannot be
      turned back into your email address.
    </p>,
  ],
  [
    'About this policy',
    <p>
      Plainsight is a Computer Science final-year project at Universiti Teknologi MARA (UiTM). If this policy changes,
      the date at the top of this page changes with it.
    </p>,
  ],
]

export default function Privacy() {
  return (
    <LegalPage
      title="Privacy policy"
      updated="14 December 2026"
      intro="What Plainsight keeps about you, who helps run it, and how to remove it."
      sections={sections}
      other={{ to: '/terms', label: 'Terms of use' }}
    />
  )
}
