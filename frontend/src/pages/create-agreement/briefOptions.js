// Agreement types and the extra questions shown for each one.

export const TYPES = [
  'Tenancy',
  'Freelance / services',
  'Non-disclosure',
  'Employment',
  'Sale of goods',
  'Partnership',
  'Other',
]

export const EMPTY = {
  agreement_type: 'Tenancy',
  custom_type: '',
  language: 'English',
  jurisdiction: '',
  party_one: '',
  party_two: '',
  start_date: '',
  purpose: '',
  payment: '',
  duration: '',
  special_terms: '',
  details: {},
}

export const HINTS = {
  Tenancy: 'Describe the property, permitted use, rent, deposit and responsibilities for maintenance.',
  'Freelance / services': 'Describe the work, deliverables, milestones, approval process and revision limits.',
  'Non-disclosure': 'Describe what is confidential, why it is shared, who receives it and permitted uses.',
  Employment: 'Describe the role, duties, work location, hours, compensation and proposed start date.',
  'Sale of goods': 'Describe the goods, quantity, quality, delivery, price and acceptance arrangements.',
  Partnership: 'Describe the venture, contributions, responsibilities, decision-making and profit sharing.',
  Other: 'Describe what each party will do and what you want this agreement to achieve.',
}

export const DETAIL_FIELDS = {
  Tenancy: [
    ['premises', 'Property and permitted use', 'Full address, included areas and permitted use'],
    ['maintenance', 'Repairs and maintenance', 'Who handles routine repairs, damage and utilities?'],
    ['handover', 'Deposit and handover', 'Inventory, condition, deposit deductions and return process'],
  ],
  'Freelance / services': [
    ['deliverables', 'Deliverables and milestones', 'Specific outputs, dates and dependencies'],
    ['acceptance', 'Approval and revisions', 'Who approves, how feedback is given and revision limits'],
    ['ownership', 'Ownership and use', 'Existing tools, final deliverables and intended use rights'],
  ],
  'Non-disclosure': [
    ['information', 'Information and purpose', 'What is shared, why, and permitted recipients'],
    ['exceptions', 'Exceptions and required disclosures', 'Public information, prior knowledge and disclosure process'],
    ['return', 'Return or destruction', 'How information is returned or deleted'],
  ],
  Employment: [
    ['role', 'Role and working arrangements', 'Duties, reporting, location and hours'],
    ['benefits', 'Compensation and benefits', 'Salary, payment cycle, agreed benefits and leave'],
    ['review', 'Local review points', 'Known local requirements or unresolved employment terms'],
  ],
  'Sale of goods': [
    ['goods', 'Goods and specifications', 'Quantity, quality, description and included items'],
    ['delivery', 'Delivery and risk', 'Location, timing, delivery cost and handover'],
    ['acceptance', 'Acceptance and returns', 'Inspection, defects, returns and warranty arrangements'],
  ],
  Partnership: [
    ['contributions', 'Contributions and ownership', 'Money, property, work and proposed shares'],
    ['decisions', 'Decisions and authority', 'Voting, authority to commit the venture and records'],
    ['exit', 'Profit, loss and exit', 'Distribution, losses, withdrawal and winding up'],
  ],
}
