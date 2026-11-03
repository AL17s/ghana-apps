import type {
  ChangeSuggestionRecord,
  GovUserProfile,
  PublicServiceGuide,
  SavedChecklistRecord,
  ServiceFeeTier,
  ServiceOfficeRecord,
  VerificationLogEntry,
} from '../types';

export const DEMO_GOV_USERS: Record<string, GovUserProfile> = {
  'uid-cit-afua': {
    uid: 'uid-cit-afua',
    displayName: 'Afua Pokuaa',
    email: 'afua@govguide.gh',
    role: 'citizen',
    city: 'Accra',
    createdAt: '2026-01-10T08:00:00Z',
  },
  'uid-rev-kweku': {
    uid: 'uid-rev-kweku',
    displayName: 'Kweku Baffour (Statutory Content Reviewer)',
    email: 'reviewer@govguide.gh',
    role: 'content_reviewer',
    city: 'Accra',
    createdAt: '2026-01-02T08:00:00Z',
  },
  'uid-admin-yaa': {
    uid: 'uid-admin-yaa',
    displayName: 'Yaa Asantewaa Mensah (Chief Editor & Admin)',
    email: 'admin@govguide.gh',
    role: 'admin',
    city: 'Kumasi',
    createdAt: '2026-01-01T08:00:00Z',
  },
};

export const SEED_SERVICES: PublicServiceGuide[] = [
  {
    id: 'svc-passport-biometric',
    title: 'Ghana Biometric Passport Application & Renewal',
    agencyName: 'Passport Office — Ministry of Foreign Affairs & Regional Integration',
    category: 'TRAVEL',
    summary:
      'Official online application, biometric capture booking, and collection steps for 32-page and 48-page Ghana biometric passports.',
    requirements: [
      'Valid Ghana Card (National Identification Card) with matching personal details',
      'Birth Certificate (for first-time applicants) or expiring passport (for renewals)',
      'Digital payment receipt from official passport portal (MTN MoMo, Telecel Cash, or GCB/Ecobank)',
      'Confirmed Pac Booking Slip for your selected Passport Application Centre (PAC)',
    ],
    steps: [
      'Sign in on passport.mfa.gov.gh and create a Standard or Expedited application.',
      'Pay the statutory application fee digitally through the Ghana.gov integrated checkout.',
      'Select an appointment date at a regional Passport Application Centre (Ridge, Tema, Kumasi, Tamale, Takoradi, Ho).',
      'Attend biometric capture in person with original Ghana Card and supporting documents.',
    ],
    officialPortalUrl: 'https://passport.mfa.gov.gh',
    sourceCitation:
      'Ministry of Foreign Affairs & Regional Integration — Fees and Charges (Miscellaneous Provisions) Schedule',
    lastVerifiedDate: '2026-10-15',
    verificationStatus: 'VERIFIED',
    isPublished: true,
    updatedAt: '2026-10-15T09:00:00Z',
  },
  {
    id: 'svc-ghana-card-first',
    title: 'Ghana Card (ECOWAS Identity Card) First-Time Issuance & Replacement',
    agencyName: 'National Identification Authority (NIA)',
    category: 'IDENTITY',
    summary:
      'Mandatory national biometric identity card used across banking, SIM registration, SSNIT, NHIS, and GRA TIN.',
    requirements: [
      'Valid Ghanaian Birth Certificate OR valid Ghana Passport (or two Ghana-Card-holding relatives vouching under oath)',
      'Digital Address (GhanaPostGPS code) of current residence',
      'Police Extract Report (required only for lost/stolen card replacement)',
    ],
    steps: [
      'Book an appointment or visit an active NIA Regional / District Registration Office.',
      'Present primary citizenship proof for verification by NIA Registration Officer.',
      'Complete 10-fingerprint, iris, and facial photograph capture.',
      'Collect printed Ghana Card upon SMS/slip confirmation.',
    ],
    officialPortalUrl: 'https://nia.gov.gh',
    sourceCitation: 'National Identification Authority (NIA) Statutory Registration Guidelines',
    lastVerifiedDate: '2026-10-20',
    verificationStatus: 'VERIFIED',
    isPublished: true,
    updatedAt: '2026-10-20T09:00:00Z',
  },
  {
    id: 'svc-orc-sole-prop',
    title: 'Business Name (Sole Proprietorship) Registration',
    agencyName: 'Office of the Registrar of Companies (ORC)',
    category: 'BUSINESS',
    summary:
      'Register a Ghanaian trading or enterprise business name using your Ghana Card (which serves as GRA TIN).',
    requirements: [
      'Proprietor Ghana Card number (linked with GRA Taxpayer Identification)',
      'Proposed unique business name and principal nature of business',
      'GhanaPostGPS Digital Address of principal place of business',
    ],
    steps: [
      'Conduct name availability check at orc.gov.gh or an ORC Regional Office.',
      'Complete Form A (Business Name Registration) accurately.',
      'Pay statutory registration fee at the on-site Ghana.gov / bank teller.',
      'Collect Certificate of Registration (Form B) and Certified True Copy.',
    ],
    officialPortalUrl: 'https://orc.gov.gh',
    sourceCitation: 'Office of the Registrar of Companies (ORC) Statutory Fee Charter',
    lastVerifiedDate: '2026-10-12',
    verificationStatus: 'VERIFIED',
    isPublished: true,
    updatedAt: '2026-10-12T09:00:00Z',
  },
  {
    id: 'svc-draft-drone-permit',
    title: 'Commercial Drone (RPAS) Import & Flight Permit (Draft Under Review)',
    agencyName: 'Ghana Civil Aviation Authority (GCAA)',
    category: 'TRANSPORT',
    summary: 'Unverified editorial draft awaiting GCAA current tariff gazette check.',
    requirements: ['not yet verified'],
    steps: ['not yet verified'],
    officialPortalUrl: 'https://gcaa.com.gh',
    sourceCitation: '',
    lastVerifiedDate: '',
    verificationStatus: 'NOT_YET_VERIFIED',
    isPublished: false,
    updatedAt: '2026-11-01T10:00:00Z',
  },
];

export const SEED_SERVICE_FEES: ServiceFeeTier[] = [
  {
    id: 'fee-pass-32-std',
    serviceId: 'svc-passport-biometric',
    tierLabel: '32-Page Biometric Passport (Standard Service)',
    feePesewas: 50_000, // GHS 500.00
    isFeeVerified: true,
    processingTimeline: 'Standard statutory window',
    lastVerifiedDate: '2026-10-15',
    sourceCitation: 'MFA Parliamentary Approved Fees Schedule',
  },
  {
    id: 'fee-pass-48-std',
    serviceId: 'svc-passport-biometric',
    tierLabel: '48-Page Biometric Passport (Standard Service)',
    feePesewas: 64_400, // GHS 644.00
    isFeeVerified: true,
    processingTimeline: 'Standard statutory window',
    lastVerifiedDate: '2026-10-15',
    sourceCitation: 'MFA Parliamentary Approved Fees Schedule',
  },
  {
    id: 'fee-pass-courier',
    serviceId: 'svc-passport-biometric',
    tierLabel: 'Optional Regional Special Courier Add-On',
    feePesewas: 0,
    isFeeVerified: false, // Demonstrates mandatory 'not yet verified' display!
    processingTimeline: 'not yet verified',
    lastVerifiedDate: '',
    sourceCitation: 'not yet verified',
  },
  {
    id: 'fee-nia-first',
    serviceId: 'svc-ghana-card-first',
    tierLabel: 'First-Time Mass / District Office Registration',
    feePesewas: 0, // GHS 0.00 statutory free first issue at mass/district desk
    isFeeVerified: true,
    processingTimeline: 'Same-day / scheduled collection',
    lastVerifiedDate: '2026-10-20',
    sourceCitation: 'NIA Official Public Tariff Notice',
  },
  {
    id: 'fee-orc-bn',
    serviceId: 'svc-orc-sole-prop',
    tierLabel: 'Sole Proprietorship Business Name Registration',
    feePesewas: 10_000, // GHS 100.00
    isFeeVerified: true,
    processingTimeline: '5–10 working days',
    lastVerifiedDate: '2026-10-12',
    sourceCitation: 'ORC Fee Charter',
  },
];

export const SEED_SERVICE_OFFICES: ServiceOfficeRecord[] = [
  {
    id: 'off-pac-accra',
    serviceId: 'svc-passport-biometric',
    officeName: 'Accra Passport Application Centre (PAC)',
    city: 'Accra',
    region: 'Greater Accra',
    landmarkDirections: 'Kinbu / Old Ministries enclave near TUC Head Office',
    openingHours: 'Mon–Fri 08:00 – 16:30',
    isOfficeVerified: true,
    lastVerifiedDate: '2026-10-15',
  },
  {
    id: 'off-pac-kumasi',
    serviceId: 'svc-passport-biometric',
    officeName: 'Kumasi Passport Application Centre',
    city: 'Kumasi',
    region: 'Ashanti',
    landmarkDirections: 'Guggisberg Road, Adum near Regional Coordinating Council',
    openingHours: 'Mon–Fri 08:00 – 16:30',
    isOfficeVerified: true,
    lastVerifiedDate: '2026-10-15',
  },
  {
    id: 'off-nia-shiashie',
    serviceId: 'svc-ghana-card-first',
    officeName: 'NIA Head Office Registration Centre',
    city: 'Accra',
    region: 'Greater Accra',
    landmarkDirections: 'Shiashie off Liberation Road near Tetteh Quarshie Interchange',
    openingHours: 'Mon–Fri 07:30 – 16:00',
    isOfficeVerified: true,
    lastVerifiedDate: '2026-10-20',
  },
  {
    id: 'off-orc-accra',
    serviceId: 'svc-orc-sole-prop',
    officeName: 'Office of the Registrar of Companies Head Office',
    city: 'Accra',
    region: 'Greater Accra',
    landmarkDirections: ' Liberia Road, Ministries (adjacent Registrar-General complex)',
    openingHours: 'Mon–Fri 08:00 – 16:00',
    isOfficeVerified: true,
    lastVerifiedDate: '2026-10-12',
  },
];

export const SEED_SAVED_CHECKLISTS: SavedChecklistRecord[] = [
  {
    id: 'uid-cit-afua_svc-passport-biometric',
    uid: 'uid-cit-afua',
    serviceId: 'svc-passport-biometric',
    completedItems: ['Valid Ghana Card (National Identification Card) with matching personal details'],
    updatedAt: '2026-10-25T10:00:00Z',
  },
];

export const SEED_SUGGESTIONS: ChangeSuggestionRecord[] = [
  {
    id: 'sug-001',
    serviceId: 'svc-passport-biometric',
    submitterUid: 'uid-cit-afua',
    note: 'Please verify updated Ho Volta Regional PAC opening hours.',
    officialReferenceUrl: 'https://passport.mfa.gov.gh',
    status: 'OPEN',
    createdAt: '2026-10-29T12:00:00Z',
  },
];

export const SEED_VERIFICATION_LOGS: VerificationLogEntry[] = [
  {
    id: 'vlog-001',
    actorUid: 'uid-rev-kweku',
    serviceId: 'svc-passport-biometric',
    action: 'PUBLISHED_VERIFIED_GUIDE',
    sourceCitation: 'MFA Parliamentary Approved Fees Schedule',
    verifiedDate: '2026-10-15',
    createdAt: '2026-10-15T09:05:00Z',
  },
];
