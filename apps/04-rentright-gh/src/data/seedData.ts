import type {
  InformationalGuide,
  MaintenanceRequest,
  ModerationLogEntry,
  PropertyListing,
  RentExpiryReminder,
  RentPaymentRecord,
  RentUserProfile,
  TenancyRecord,
} from '../types';

export const DEMO_USERS: Record<string, RentUserProfile> = {
  'uid-landlord-ekow': {
    uid: 'uid-landlord-ekow',
    displayName: 'Ekow Mensah',
    email: 'ekow.mensah@rentright.gh',
    role: 'landlord',
    city: 'Accra',
    createdAt: '2026-01-05T08:30:00Z',
  },
  'uid-tenant-akosua': {
    uid: 'uid-tenant-akosua',
    displayName: 'Akosua Boateng',
    email: 'akosua.boateng@rentright.gh',
    role: 'tenant',
    city: 'Accra',
    createdAt: '2026-01-06T09:15:00Z',
  },
  'uid-manager-sulemana': {
    uid: 'uid-manager-sulemana',
    displayName: 'Alhaji Sulemana Issah',
    email: 'sulemana.issah@rentright.gh',
    role: 'property_manager',
    city: 'Tema',
    createdAt: '2026-01-07T10:00:00Z',
  },
  'uid-unrelated-efua': {
    uid: 'uid-unrelated-efua',
    displayName: 'Efua Koomson (Unrelated Tenant)',
    email: 'efua.koomson@rentright.gh',
    role: 'tenant',
    city: 'Kumasi',
    createdAt: '2026-02-01T11:20:00Z',
  },
  'uid-admin-kofi': {
    uid: 'uid-admin-kofi',
    displayName: 'Kofi Owusu-Ansah (Directory Admin)',
    email: 'admin@rentright.gh',
    role: 'admin',
    city: 'Accra',
    createdAt: '2026-01-01T08:00:00Z',
  },
};

export const SEED_PROPERTIES: PropertyListing[] = [
  {
    id: 'prop-adjiringanor-01',
    ownerUid: 'uid-landlord-ekow',
    managerUid: 'uid-manager-sulemana',
    title: 'Cedar Court 2-Bedroom Self-Contained',
    neighbourhood: 'East Legon — Adjiringanor',
    city: 'Accra',
    landmarkDirections: '250m off Ability Square road, opposite Melcom Mini',
    unitCount: 4,
    monthlyAskPesewas: 280_000, // GHS 2,800.00
    isPublicListing: true,
    moderationStatus: 'APPROVED',
    createdAt: '2026-01-10T09:00:00Z',
  },
  {
    id: 'prop-tema-c11-02',
    ownerUid: 'uid-landlord-ekow',
    managerUid: 'uid-manager-sulemana',
    title: 'Harbour View Chamber & Hall Self-Contained',
    neighbourhood: 'Tema Community 11',
    city: 'Tema',
    landmarkDirections: 'Behind SOS Hermann Gmeiner wall, tarred lane',
    unitCount: 6,
    monthlyAskPesewas: 145_000, // GHS 1,450.00
    isPublicListing: true,
    moderationStatus: 'APPROVED',
    createdAt: '2026-01-14T11:00:00Z',
  },
  {
    id: 'prop-ahodwo-03',
    ownerUid: 'uid-unrelated-efua',
    managerUid: '',
    title: 'Ahodwo Roundabout Annex Studio',
    neighbourhood: 'Ahodwo',
    city: 'Kumasi',
    landmarkDirections: 'Near Melcom Ahodwo junction, separate ECG prepaid meter',
    unitCount: 2,
    monthlyAskPesewas: 95_000, // GHS 950.00
    isPublicListing: true,
    moderationStatus: 'PENDING',
    createdAt: '2026-09-12T14:00:00Z',
  },
];

export const SEED_TENANCIES: TenancyRecord[] = [
  {
    id: 'ten-adjiringanor-b2',
    propertyId: 'prop-adjiringanor-01',
    propertyTitle: 'Cedar Court 2-Bedroom Self-Contained',
    unitLabel: 'Flat B2 (First Floor)',
    landlordUid: 'uid-landlord-ekow',
    landlordName: 'Ekow Mensah',
    tenantUid: 'uid-tenant-akosua',
    tenantName: 'Akosua Boateng',
    managerUid: 'uid-manager-sulemana',
    managerName: 'Alhaji Sulemana Issah',
    startDate: '2026-06-01',
    agreedMonthlyRentPesewas: 280_000, // GHS 2,800.00/mo
    advanceMonthsAgreed: 6,
    securityDepositPesewas: 280_000, // 1 month refundable deposit
    keyTermsSummary:
      'Separate ECG prepaid meter #042198871, Ghana Water shared borehole pump split equally across 4 flats, 60-day written renewal notice.',
    status: 'ACTIVE',
    createdAt: '2026-05-25T10:00:00Z',
  },
  {
    id: 'ten-tema-c11-a1',
    propertyId: 'prop-tema-c11-02',
    propertyTitle: 'Harbour View Chamber & Hall Self-Contained',
    unitLabel: 'Unit A1 (Ground Floor)',
    landlordUid: 'uid-landlord-ekow',
    landlordName: 'Ekow Mensah',
    tenantUid: 'uid-tenant-akosua',
    tenantName: 'Akosua Boateng',
    managerUid: '',
    managerName: '',
    startDate: '2026-01-01',
    agreedMonthlyRentPesewas: 145_000, // GHS 1,450.00/mo
    advanceMonthsAgreed: 12,
    securityDepositPesewas: 145_000,
    keyTermsSummary:
      'Family annex unit leased for younger sibling; separate water sub-meter; interior repainting at handover.',
    status: 'ACTIVE',
    createdAt: '2025-12-20T15:00:00Z',
  },
];

export const SEED_RENT_PAYMENTS: RentPaymentRecord[] = [
  {
    id: 'pay-adj-001',
    tenancyId: 'ten-adjiringanor-b2',
    landlordUid: 'uid-landlord-ekow',
    tenantUid: 'uid-tenant-akosua',
    managerUid: 'uid-manager-sulemana',
    amountPesewas: 1_680_000, // GHS 16,800.00 (6 months x GHS 2,800)
    paymentDate: '2026-05-28',
    channel: 'BANK_TRANSFER',
    receiptReference: 'GCB-TRF-20260528-8841',
    recordedByUid: 'uid-landlord-ekow',
    verifiedByCounterparty: true,
    note: 'Initial 6-month rent advance (Jun 2026 – Nov 2026 inclusive).',
    createdAt: '2026-05-28T13:10:00Z',
  },
  {
    id: 'pay-adj-002',
    tenancyId: 'ten-adjiringanor-b2',
    landlordUid: 'uid-landlord-ekow',
    tenantUid: 'uid-tenant-akosua',
    managerUid: 'uid-manager-sulemana',
    amountPesewas: 280_000, // GHS 2,800.00 (+1 month top-up through Dec 2026)
    paymentDate: '2026-10-15',
    channel: 'MOMO',
    receiptReference: 'MTN-MOMO-44910283712',
    recordedByUid: 'uid-tenant-akosua',
    verifiedByCounterparty: true,
    note: '1-month December extension agreed via MoMo.',
    createdAt: '2026-10-15T16:40:00Z',
  },
  {
    id: 'pay-tema-001',
    tenancyId: 'ten-tema-c11-a1',
    landlordUid: 'uid-landlord-ekow',
    tenantUid: 'uid-tenant-akosua',
    managerUid: '',
    amountPesewas: 1_450_000, // GHS 14,500.00 (10 months paid so far: Jan–Oct 2026)
    paymentDate: '2025-12-28',
    channel: 'BANK_TRANSFER',
    receiptReference: 'ECO-20251228-1190',
    recordedByUid: 'uid-landlord-ekow',
    verifiedByCounterparty: true,
    note: 'First 10 months advance paid upfront.',
    createdAt: '2025-12-28T11:05:00Z',
  },
];

export const SEED_MAINTENANCE: MaintenanceRequest[] = [
  {
    id: 'mnt-adj-01',
    tenancyId: 'ten-adjiringanor-b2',
    propertyTitle: 'Cedar Court 2-Bedroom Self-Contained',
    unitLabel: 'Flat B2 (First Floor)',
    landlordUid: 'uid-landlord-ekow',
    tenantUid: 'uid-tenant-akosua',
    managerUid: 'uid-manager-sulemana',
    title: 'Booster pump pressure switch clicking continuously',
    category: 'PLUMBING',
    urgency: 'MEDIUM',
    description:
      'Polytank booster pump cycles every 15 seconds even when all taps inside Flat B2 are shut; likely pressure switch or non-return valve.',
    photoReferenceUrl: '',
    estimatedCostPesewas: 35_000, // GHS 350.00
    status: 'IN_PROGRESS',
    statusHistory: [
      {
        status: 'OPEN',
        actorUid: 'uid-tenant-akosua',
        timestamp: '2026-10-25T08:15:00Z',
        note: 'Reported after morning water check.',
      },
      {
        status: 'IN_PROGRESS',
        actorUid: 'uid-manager-sulemana',
        timestamp: '2026-10-26T10:30:00Z',
        note: 'Plumber Kwesi booked with replacement pressure switch.',
      },
    ],
    createdByUid: 'uid-tenant-akosua',
    createdAt: '2026-10-25T08:15:00Z',
    updatedAt: '2026-10-26T10:30:00Z',
  },
];

export const SEED_REMINDERS: RentExpiryReminder[] = [
  {
    id: 'rem-adj-60d',
    tenancyId: 'ten-adjiringanor-b2',
    landlordUid: 'uid-landlord-ekow',
    tenantUid: 'uid-tenant-akosua',
    managerUid: 'uid-manager-sulemana',
    triggerDaysBeforeExpiry: 60,
    channelNote: 'Discuss 6-month renewal terms 60 days before coverage ends.',
    acknowledgedByTenant: true,
    createdAt: '2026-06-01T09:00:00Z',
  },
];

export const SEED_GUIDES: InformationalGuide[] = [
  {
    id: 'guide-rent-act-220',
    title: 'Understanding Rent Advances & Receipts in Ghana (Informational)',
    category: 'RENT_ACT_INFO',
    summary:
      'General civic overview of rent cards, written agreements, and Ghana Rent Act, 1963 (Act 220) — provided strictly as educational context, NOT legal advice.',
    checklistPoints: [
      'Always record exact payment dates, Ghana Cedi amounts, and MoMo/bank transaction IDs.',
      'Section 25 of the Rent Act, 1963 (Act 220) discusses residential rent advances beyond 6 months; consult the Rent Control Department for official guidance.',
      'Keep a signed joint inventory & ECG/GWCL meter reading log at move-in and handover.',
    ],
    isLegalAdvice: false,
    updatedAt: '2026-10-01T09:00:00Z',
  },
  {
    id: 'guide-move-in-inspection',
    title: 'Move-In ECG Prepaid & Ghana Water Meter Handover Checklist',
    category: 'INSPECTION',
    summary:
      'Prevent utility debt surprises before taking keys to a compound or self-contained flat.',
    checklistPoints: [
      'Check ECG prepaid meter balance and verify zero arrears or bypass tampers before loading credit.',
      'Photograph Ghana Water (GWCL) postpaid meter reading and confirm the last paid bill receipt.',
      'Test roof ceiling corners, toilet cisterns, and security burglar-proof locks together.',
    ],
    isLegalAdvice: false,
    updatedAt: '2026-10-05T12:00:00Z',
  },
];

export const SEED_MODERATION_LOGS: ModerationLogEntry[] = [
  {
    id: 'mod-001',
    actorUid: 'uid-admin-kofi',
    targetType: 'PROPERTY',
    targetId: 'prop-adjiringanor-01',
    action: 'APPROVED_LISTING',
    reason: 'Verified Accra landmark directions and transparent monthly GHS quote.',
    createdAt: '2026-01-10T10:00:00Z',
  },
];
