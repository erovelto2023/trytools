// Legal hub content: checklists and document options.

export type LegalCategory = {
  id: string;
  title: string;
  summary: string;
  items: string[];
};

export const LEGAL_CHECKLIST: LegalCategory[] = [
  {
    id: 'marriage-license',
    title: 'Marriage license',
    summary: 'Apply, pay and collect the license before the ceremony.',
    items: [
      'Check the license rules for your state or country',
      'Confirm the waiting period after you apply',
      'Book the license appointment',
      'Collect photo IDs and proof of age',
      'Bring proof of any past marriage ending',
      'Check the license expiry date and ceremony window',
      'Pay the license fee',
      'Keep a copy of the application'
    ]
  },
  {
    id: 'ceremony',
    title: 'Ceremony legality',
    summary: 'Make sure the ceremony itself is valid.',
    items: [
      'Confirm the license must be used in the same jurisdiction',
      'Check the rules for a destination wedding',
      'Confirm the legal wording for the vows',
      'Check if you need a separate civil ceremony',
      'Confirm the ceremony start time leaves room for signing',
      'Plan who carries the license to the venue'
    ]
  },
  {
    id: 'officiant',
    title: 'Officiant and witnesses',
    summary: 'The officiant files the signed license after the ceremony.',
    items: [
      'Confirm the officiant is registered in your area',
      'Ask the officiant to file the signed license',
      'Agree the filing deadline with the officiant',
      'Confirm the number of witnesses needed',
      'Ask two witnesses to stay for the signing',
      "Check the officiant's fee and travel terms"
    ]
  },
  {
    id: 'vendor-contracts',
    title: 'Vendor contracts',
    summary: 'Every booking needs a written contract.',
    items: [
      'Get every quote in writing',
      'Check the deposit amount and due date',
      'Check the cancellation and refund terms',
      'Check the postponement terms',
      'Confirm what the price includes',
      'Check the payment schedule',
      'Note the final headcount deadline',
      'Keep a signed copy of each contract',
      'Confirm who holds the liability insurance'
    ]
  },
  {
    id: 'venue-permits',
    title: 'Venue and permits',
    summary: 'Check what the venue allows before you plan the details.',
    items: [
      'Confirm the venue allows your ceremony type',
      'Check the noise and end-time rules',
      'Get a permit for a public park or beach',
      'Check parking and road closure permits',
      "Confirm the venue's insurance requirements",
      "Ask for the venue's emergency plan",
      'Check the rules for candles, sparklers and confetti'
    ]
  },
  {
    id: 'insurance',
    title: 'Insurance',
    summary: 'Many venues ask for event insurance.',
    items: [
      'Check if the venue requires event insurance',
      'Compare one-day event policies',
      'Confirm what the policy covers',
      'Add vendor liability certificates to your file',
      'Check the cancellation cover limit',
      'Note the policy claim deadline'
    ]
  },
  {
    id: 'prenup',
    title: 'Prenup and postnup',
    summary: 'Use the Prenup builder, then sign with legal advice.',
    items: [
      'Decide if you want an agreement',
      'List assets and debts for both of you',
      'Hire a separate lawyer for each of you',
      'Sign at least 30 days before the wedding',
      'Notarize the signed agreement',
      'Store the original in a safe place',
      'Set a date to review the agreement'
    ]
  },
  {
    id: 'name-change',
    title: 'Name change',
    summary: 'Start with the certificate, then work down this list.',
    items: [
      'Order certified copies of the certificate',
      'Update Social Security records',
      "Update your driver's license or state ID",
      'Update your passport',
      'Update bank and credit card accounts',
      'Update employer and payroll records',
      'Update insurance policies',
      'Update your will and beneficiaries'
    ]
  },
  {
    id: 'tax-finance',
    title: 'Tax and finance',
    summary: 'Review money matters before the tax year ends.',
    items: [
      'Choose your filing status for next year',
      'Check how marriage changes your tax withholding',
      'Update beneficiary forms',
      'Decide on joint or separate accounts',
      'Check student loan repayment rules',
      'Check the rules for joint debt',
      'Update your budget for shared costs'
    ]
  },
  {
    id: 'estate',
    title: 'Estate planning',
    summary: 'Name each other on the papers that matter.',
    items: [
      'Write or update your will',
      'Name each other on retirement accounts',
      'Update life insurance beneficiaries',
      'Set up a financial power of attorney',
      'Set up a health care proxy',
      'Add a HIPAA release for your spouse',
      'List your digital accounts and passwords',
      'Store the documents where you both can find them'
    ]
  },
  {
    id: 'immigration',
    title: 'Immigration',
    summary: 'Only if one of you is not a citizen of the wedding country.',
    items: [
      'Check which visa or permit applies to you',
      'Collect evidence of a real relationship',
      'Check the income rules for a sponsor',
      'Book the medical exam',
      'Keep copies of every form you send',
      'Note the travel rules while a case is open',
      'Ask an immigration lawyer about your timeline'
    ]
  },
  {
    id: 'records',
    title: 'Documents and records',
    summary: 'One folder for every legal paper.',
    items: [
      'Make a folder for legal papers',
      'Scan every signed document',
      'Save a backup in the cloud',
      'Keep a list of renewal and expiry dates',
      'Note who holds each original',
      'Set a reminder to review the folder'
    ]
  },
  {
    id: 'after',
    title: 'After the wedding',
    summary: 'The license is not the certificate. Follow up.',
    items: [
      'Confirm the officiant filed the license',
      'Order certified copies of the certificate',
      'Check the certificate for spelling errors',
      'Send copies to your insurers',
      'File the name change forms',
      'Update your emergency contacts'
    ]
  },
  {
    id: 'destination',
    title: 'Destination wedding',
    summary: 'A wedding abroad may not be valid at home.',
    items: [
      'Check if your home country accepts the marriage',
      'Ask about an apostille or translation',
      'Confirm the residency rule at the venue',
      'Check the waiting period in that country',
      'Plan a legal ceremony at home if needed',
      'Keep all receipts and stamps'
    ]
  }
];

export const DOCUMENT_TYPES = [
  'Vendor contract',
  'Venue contract',
  'Marriage license',
  'Marriage certificate',
  'Prenup',
  'Permit',
  'Insurance',
  'Other'
];

export const DOCUMENT_STATUSES = ['Draft', 'Awaiting signature', 'Signed', 'Filed', 'Expired'];

export const DOCUMENT_STATUS_STYLES: Record<string, { bg: string; text: string }> = {
  Draft: { bg: '#F1F0F4', text: '#6F6A7C' },
  'Awaiting signature': { bg: '#FEF3C7', text: '#8A5A0B' },
  Signed: { bg: '#E9F5EC', text: '#2E7D32' },
  Filed: { bg: '#F1EAFB', text: '#5C34A6' },
  Expired: { bg: '#FDECEC', text: '#8C1D24' }
};

export const US_STATES = [
  'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut', 'Delaware',
  'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky',
  'Louisiana', 'Maine', 'Maryland', 'Massachusetts', 'Michigan', 'Minnesota', 'Mississippi',
  'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey', 'New Mexico',
  'New York', 'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma', 'Oregon', 'Pennsylvania',
  'Rhode Island', 'South Carolina', 'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont',
  'Virginia', 'Washington', 'West Virginia', 'Wisconsin', 'Wyoming'
];
