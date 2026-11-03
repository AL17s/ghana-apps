import { buildCooldownReportId } from '../domain/queueWeighting';
import type {
  FacilityLocation,
  FavouriteLocationRecord,
  HistoricalWaitPattern,
  InstitutionRecord,
  ModerationActionRecord,
  OfficialInstitutionUpdate,
  QueueReportRecord,
  QueueUserProfile,
} from '../types';

export const DEMO_QUEUE_USERS: Record<string, QueueUserProfile> = {
  'uid-reporter-ama': {
    uid: 'uid-reporter-ama',
    displayName: 'Ama Serwaa',
    email: 'ama.serwaa@queuegh.org',
    role: 'community_reporter',
    assignedInstitutionId: '',
    city: 'Accra',
    createdAt: '2026-02-01T08:00:00Z',
  },
  'uid-operator-korlebu': {
    uid: 'uid-operator-korlebu',
    displayName: 'Nurse Kwame Boateng (Korle Bu Desk)',
    email: 'opd.desk@kbth.gov.gh',
    role: 'institution_operator',
    assignedInstitutionId: 'inst-kbth',
    city: 'Accra',
    createdAt: '2026-01-15T07:30:00Z',
  },
  'uid-admin-naa': {
    uid: 'uid-admin-naa',
    displayName: 'Naa Ayeley Mensah (QueueGH Moderator)',
    email: 'moderator@queuegh.org',
    role: 'admin',
    assignedInstitutionId: '',
    city: 'Accra',
    createdAt: '2026-01-01T08:00:00Z',
  },
};

export const SEED_INSTITUTIONS: InstitutionRecord[] = [
  {
    id: 'inst-kbth',
    name: 'Korle Bu Teaching Hospital',
    category: 'HOSPITAL',
    verifiedOperatorUid: 'uid-operator-korlebu',
    standardFeeNotePesewas: 5_000, // GHS 50.00 folder/OPD card indicative reference
    isVerified: true,
    status: 'ACTIVE',
    createdAt: '2026-01-05T08:00:00Z',
  },
  {
    id: 'inst-dvla',
    name: 'Driver and Vehicle Licensing Authority (DVLA)',
    category: 'GOVERNMENT',
    verifiedOperatorUid: '',
    standardFeeNotePesewas: 24_000, // GHS 240.00 licence renewal reference
    isVerified: true,
    status: 'ACTIVE',
    createdAt: '2026-01-05T08:00:00Z',
  },
  {
    id: 'inst-gcb',
    name: 'GCB Bank PLC',
    category: 'BANK',
    verifiedOperatorUid: '',
    standardFeeNotePesewas: 0,
    isVerified: true,
    status: 'ACTIVE',
    createdAt: '2026-01-05T08:00:00Z',
  },
  {
    id: 'inst-nia',
    name: 'National Identification Authority (Ghana Card)',
    category: 'GOVERNMENT',
    verifiedOperatorUid: '',
    standardFeeNotePesewas: 0,
    isVerified: true,
    status: 'ACTIVE',
    createdAt: '2026-01-05T08:00:00Z',
  },
  {
    id: 'inst-ecg',
    name: 'Electricity Company of Ghana (ECG)',
    category: 'UTILITY',
    verifiedOperatorUid: '',
    standardFeeNotePesewas: 0,
    isVerified: true,
    status: 'ACTIVE',
    createdAt: '2026-01-05T08:00:00Z',
  },
];

export const SEED_LOCATIONS: FacilityLocation[] = [
  {
    id: 'loc-kbth-polyclinic',
    institutionId: 'inst-kbth',
    institutionName: 'Korle Bu Teaching Hospital',
    category: 'HOSPITAL',
    branchName: 'Korle Bu Polyclinic OPD & NHIS Desk',
    city: 'Accra',
    neighbourhood: 'Korle Gonno / Korle Bu',
    landmarkDirections: 'Opposite Korle Bu Medical School main gate, off Guggisberg Ave',
    serviceDesks: ['OPD Triage', 'NHIS Biometric Verification', 'Dispensary Pharmacy'],
    openingHours: 'Mon–Sun 06:30 – 18:00',
    status: 'ACTIVE',
  },
  {
    id: 'loc-dvla-37',
    institutionId: 'inst-dvla',
    institutionName: 'Driver and Vehicle Licensing Authority (DVLA)',
    category: 'GOVERNMENT',
    branchName: 'DVLA 37 / Cantonments Licensing Office',
    city: 'Accra',
    neighbourhood: '37 Liberation Road',
    landmarkDirections: 'Behind 37 Military Hospital lorry station, Javan Road',
    serviceDesks: ['Biometric Capture', 'Roadworthy Inspection', 'Licence Collection'],
    openingHours: 'Mon–Fri 08:00 – 16:30',
    status: 'ACTIVE',
  },
  {
    id: 'loc-gcb-kejetia',
    institutionId: 'inst-gcb',
    institutionName: 'GCB Bank PLC',
    category: 'BANK',
    branchName: 'GCB Kumasi Kejetia / Harper Road Branch',
    city: 'Kumasi',
    neighbourhood: 'Adum / Kejetia',
    landmarkDirections: 'Adjacent Kejetia New Market roundabout, Adum',
    serviceDesks: ['Bulk Cash & Teller', 'MoMo / E-Zwich Desk', 'Customer Enquiries'],
    openingHours: 'Mon–Fri 08:30 – 16:00',
    status: 'ACTIVE',
  },
  {
    id: 'loc-nia-shiashie',
    institutionId: 'inst-nia',
    institutionName: 'National Identification Authority (Ghana Card)',
    category: 'GOVERNMENT',
    branchName: 'NIA Head Office Registration Centre',
    city: 'Accra',
    neighbourhood: 'Shiashie / East Legon',
    landmarkDirections: 'Near Tetteh Quarshie Interchange, Liberation Road',
    serviceDesks: ['Card Replacement', 'PIN / Biometric Update', 'Card Issuance'],
    openingHours: 'Mon–Fri 07:30 – 16:00',
    status: 'ACTIVE',
  },
  {
    id: 'loc-ecg-tema',
    institutionId: 'inst-ecg',
    institutionName: 'Electricity Company of Ghana (ECG)',
    category: 'UTILITY',
    branchName: 'ECG Tema Community 1 District Office',
    city: 'Tema',
    neighbourhood: 'Community 1 Site 2',
    landmarkDirections: 'Near Tema Metropolitan Assembly & Greenwich Meridian Mosque',
    serviceDesks: ['Prepaid Smart Card Faults', 'New Meter Application', 'Billing'],
    openingHours: 'Mon–Fri 08:00 – 16:30',
    status: 'ACTIVE',
  },
];

export function createDynamicSeedReports(nowMs: number = Date.now()): QueueReportRecord[] {
  const m12 = nowMs - 12 * 60_000;
  const m28 = nowMs - 28 * 60_000;
  const m40 = nowMs - 40 * 60_000;
  const m19 = nowMs - 19 * 60_000;
  const m240 = nowMs - 240 * 60_000;

  const r1 = buildCooldownReportId('uid-seed-1', 'loc-kbth-polyclinic', m12);
  const r2 = buildCooldownReportId('uid-seed-2', 'loc-kbth-polyclinic', m28);
  const r3 = buildCooldownReportId('uid-seed-3', 'loc-kbth-polyclinic', m40);
  const r4 = buildCooldownReportId('uid-seed-4', 'loc-dvla-37', m19);
  const r5 = buildCooldownReportId('uid-seed-5', 'loc-gcb-kejetia', m240);

  return [
    {
      id: r1.id,
      locationId: 'loc-kbth-polyclinic',
      institutionId: 'inst-kbth',
      reporterUid: 'uid-seed-1',
      reporterHandle: 'Kobby A.',
      queueLevel: 'BUSY',
      observedWaitMinutes: 65,
      peopleAheadEstimate: 28,
      serviceDesk: 'NHIS Biometric Verification',
      isUnofficialCommunityReport: true,
      moderationStatus: 'ACTIVE',
      cooldownBucket: r1.cooldownBucket,
      createdAt: new Date(m12).toISOString(),
    },
    {
      id: r2.id,
      locationId: 'loc-kbth-polyclinic',
      institutionId: 'inst-kbth',
      reporterUid: 'uid-seed-2',
      reporterHandle: 'Mansa O.',
      queueLevel: 'BUSY',
      observedWaitMinutes: 55,
      peopleAheadEstimate: 22,
      serviceDesk: 'OPD Triage',
      isUnofficialCommunityReport: true,
      moderationStatus: 'ACTIVE',
      cooldownBucket: r2.cooldownBucket,
      createdAt: new Date(m28).toISOString(),
    },
    {
      id: r3.id,
      locationId: 'loc-kbth-polyclinic',
      institutionId: 'inst-kbth',
      reporterUid: 'uid-seed-3',
      reporterHandle: 'Yaw D.',
      queueLevel: 'BUSY',
      observedWaitMinutes: 70,
      peopleAheadEstimate: 30,
      serviceDesk: 'NHIS Biometric Verification',
      isUnofficialCommunityReport: true,
      moderationStatus: 'ACTIVE',
      cooldownBucket: r3.cooldownBucket,
      createdAt: new Date(m40).toISOString(),
    },
    {
      id: r4.id,
      locationId: 'loc-dvla-37',
      institutionId: 'inst-dvla',
      reporterUid: 'uid-seed-4',
      reporterHandle: 'Sulemana I.',
      queueLevel: 'MODERATE',
      observedWaitMinutes: 35,
      peopleAheadEstimate: 14,
      serviceDesk: 'Biometric Capture',
      isUnofficialCommunityReport: true,
      moderationStatus: 'ACTIVE',
      cooldownBucket: r4.cooldownBucket,
      createdAt: new Date(m19).toISOString(),
    },
    {
      id: r5.id,
      locationId: 'loc-gcb-kejetia',
      institutionId: 'inst-gcb',
      reporterUid: 'uid-seed-5',
      reporterHandle: 'Abena K.',
      queueLevel: 'LIGHT',
      observedWaitMinutes: 15,
      peopleAheadEstimate: 6,
      serviceDesk: 'Bulk Cash & Teller',
      isUnofficialCommunityReport: true,
      moderationStatus: 'ACTIVE',
      cooldownBucket: r5.cooldownBucket,
      createdAt: new Date(m240).toISOString(), // >180 min ago -> demonstrates stale handling!
    },
  ];
}

export const SEED_HISTORICAL_PATTERNS: HistoricalWaitPattern[] = [
  {
    id: 'pat-kbth-mon-morn',
    locationId: 'loc-kbth-polyclinic',
    dayOfWeek: 'MON',
    timeSlot: 'MORNING_07_10',
    typicalWaitMinutes: 85,
    sampleCount: 42,
    updatedAt: '2026-10-25T18:00:00Z',
  },
  {
    id: 'pat-kbth-mon-aft',
    locationId: 'loc-kbth-polyclinic',
    dayOfWeek: 'MON',
    timeSlot: 'AFTERNOON_13_16',
    typicalWaitMinutes: 38,
    sampleCount: 31,
    updatedAt: '2026-10-25T18:00:00Z',
  },
  {
    id: 'pat-dvla-wed-mid',
    locationId: 'loc-dvla-37',
    dayOfWeek: 'WED',
    timeSlot: 'MIDDAY_10_13',
    typicalWaitMinutes: 40,
    sampleCount: 27,
    updatedAt: '2026-10-25T18:00:00Z',
  },
];

export const SEED_OFFICIAL_UPDATES: OfficialInstitutionUpdate[] = [
  {
    id: 'off-kbth-01',
    locationId: 'loc-kbth-polyclinic',
    institutionId: 'inst-kbth',
    authorUid: 'uid-operator-korlebu',
    authorTitle: 'OPD Records Supervisor',
    statusBanner: 'HIGH_DEMAND',
    message:
      'Second NHIS biometric terminal opened at Window 3 to clear morning referrals faster.',
    isOfficialInstitutionUpdate: true,
    activeUntil: '2026-12-31T18:00:00Z',
    createdAt: '2026-11-02T08:15:00Z',
  },
];

export const SEED_FAVOURITES: FavouriteLocationRecord[] = [
  {
    id: 'uid-reporter-ama_loc-kbth-polyclinic',
    uid: 'uid-reporter-ama',
    locationId: 'loc-kbth-polyclinic',
    createdAt: '2026-10-10T09:00:00Z',
  },
];

export const SEED_MODERATION_ACTIONS: ModerationActionRecord[] = [
  {
    id: 'mod-q-01',
    actorUid: 'uid-admin-naa',
    targetType: 'INSTITUTION',
    targetId: 'inst-kbth',
    action: 'VERIFIED_OPERATOR',
    reason: 'Confirmed Korle Bu Polyclinic OPD desk staff credentials.',
    createdAt: '2026-01-16T09:00:00Z',
  },
];
