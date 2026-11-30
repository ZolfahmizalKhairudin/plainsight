// Every word on the landing page. The sample agreement is invented for illustration.

export const HERO = {
  eyebrow: 'Contract review · Reads English & Bahasa Melayu',
  lines: ['Before you sign,', 'see it in'],
  serif: 'plain',
  last: 'sight.',
  sub: 'Upload a tenancy, a freelance brief or a sale agreement. Plainsight finds the clauses that matter, explains them in plain English and scores the risk from 0 to 100.',
  cta: 'Get started free',
  ctaMember: 'Analyse a document',
  secondary: 'Watch it read a contract',
  facts: ['PDF · DOCX · TXT', 'Two review passes', 'Free to start'],
}

/** The sample agreement on the pinned stage. Clauses with a finding are the ones the scroll reads. */
export const SAMPLE = {
  title: 'Tenancy Agreement',
  kicker: 'Sample · for illustration',
  clauses: [
    { n: '1.1', text: 'The Landlord lets and the Tenant takes the premises at No. 14, Jalan Bunga Raya for a term of twelve (12) months.' },
    { n: '2.1', text: 'The monthly rent is RM1,800, payable on or before the 1st day of each month.' },
    { n: '3.2', text: 'The Tenant shall keep the interior of the premises in good and tenantable repair.' },
    {
      n: '4.2',
      text: 'The Tenant shall indemnify the Landlord against any and all claims, losses and costs howsoever arising.',
      finding: 0,
    },
    { n: '5.1', text: 'The Tenant shall not sublet or part with possession of the premises without written consent.' },
    { n: '6.1', text: 'The security deposit of RM3,600 is non-refundable in all circumstances.', finding: 1 },
    { n: '7.3', text: 'The Landlord may enter the premises at reasonable times upon giving prior notice.' },
    { n: '8.1', text: 'Utilities shall be paid by the Tenant directly to the relevant providers.' },
    {
      n: '9.3',
      text: 'This Agreement renews automatically for a further twelve (12) months unless cancelled in writing ninety (90) days before expiry.',
      finding: 2,
    },
    { n: '10.1', text: 'Any notice shall be given in writing to the addresses stated above.' },
    { n: '11.2', text: 'This Agreement is governed by the laws of Malaysia.' },
    { n: '12.1', text: 'Signed by the parties on the date first written above.' },
  ],
}

export const FINDINGS = [
  {
    risk: 'high',
    category: 'Liability',
    title: 'Unlimited indemnity',
    plain: 'You could pay for anything that goes wrong, even what isn’t your fault. There is no limit.',
    ask: 'Ask for a cap, and for damage you didn’t cause to be excluded.',
  },
  {
    risk: 'medium',
    category: 'Payment',
    title: 'Deposit never returned',
    plain: 'RM3,600 stays with the landlord, even if you leave the place spotless.',
    ask: 'Ask for the deposit back, less fair repair costs.',
  },
  {
    risk: 'medium',
    category: 'Termination',
    title: 'Renews on its own',
    plain: 'Miss a date three months before the end and you are tied in for another year.',
    ask: 'Ask for a shorter notice period, or no automatic renewal.',
  },
]

export const READ = {
  eyebrow: 'Watch it read',
  title: ['Twelve clauses.', 'Three worth a'],
  serif: 'second',
  last: 'look.',
  verdict: 'Every finding points to the exact words it came from, so you can check it yourself.',
}

export const VALUE = {
  eyebrow: 'What you get',
  title: 'A clearer view, clause by clause.',
  cards: [
    {
      title: 'A score you can trace',
      text: 'Open “Why this risk?” and follow the score from 0 to its final number, one finding at a time.',
    },
    {
      title: 'Plain English beside the wording',
      text: 'Each flagged clause keeps its original wording next to what it means for you and what to ask.',
    },
    {
      title: 'Questions, not guesses',
      text: 'When a concern depends on missing context, it becomes a question to ask instead of a scored finding.',
    },
  ],
}

export const ROUTE = {
  eyebrow: 'From upload to answer',
  title: 'Read twice, so you don’t have to guess.',
  steps: [
    { title: 'Upload', body: 'A PDF, a Word file or pasted text. Scanned pages are read with OCR, up to 12 per request.' },
    { title: 'First read', body: 'The whole agreement is read and every concern quotes its exact words, up to 30 of them.' },
    {
      title: 'Second read',
      body: 'Each concern is checked again against the full agreement, its definitions and exceptions. What doesn’t hold is dropped.',
    },
    {
      title: 'Your report',
      body: 'A score from 0 to 100, plain-English explanations, and a chat that answers from your document.',
    },
  ],
}

export const DRAFT = {
  eyebrow: 'Starting from nothing?',
  title: 'Need one written instead?',
  text: 'Describe the arrangement and Plainsight drafts an agreement you can edit section by section, with the details still to fill in marked as blanks.',
  types: ['Tenancy', 'Freelance / services', 'Non-disclosure', 'Employment', 'Sale of goods', 'Partnership'],
  link: 'Create an agreement',
}

export const CLOSE = {
  wordmark: 'PLAINSIGHT',
  line: 'Read it. Understand it. Then decide.',
  cta: 'Create your free account',
  ctaMember: 'Analyse a document',
  note: 'AI-assisted review to help you ask better questions. It doesn’t replace professional legal advice.',
}
