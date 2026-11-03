import type {
  AvailabilityUpdateLog,
  IndicativePriceRecord,
  MedUserProfile,
  MedicineAliasRecord,
  MedicineRecord,
  PharmacyInventoryRecord,
  PharmacyRecord,
  PharmacyUserMembership,
  SavedMedicineRecord,
  StockAlertRequest,
  VerificationRecord,
} from '../types';

export const DEMO_MED_USERS: Record<string, MedUserProfile> = {
  'uid-patient-adwoa': {
    uid: 'uid-patient-adwoa',
    displayName: 'Adwoa Mensima',
    email: 'adwoa@medfind.gh',
    role: 'public_user',
    city: 'Accra',
    createdAt: '2026-01-10T08:00:00Z',
  },
  'uid-pharm-ernest': {
    uid: 'uid-pharm-ernest',
    displayName: 'Pharm. Kojo Asante (Ernest Chemists Osu)',
    email: 'kojo.osu@ernestchemists.example.gh',
    role: 'pharmacy_operator',
    city: 'Accra',
    createdAt: '2026-01-05T08:00:00Z',
  },
  'uid-admin-dr-esi': {
    uid: 'uid-admin-dr-esi',
    displayName: 'Pharm. Esi Quansah (Catalogue Moderator)',
    email: 'moderator@medfind.gh',
    role: 'admin',
    city: 'Accra',
    createdAt: '2026-01-01T08:00:00Z',
  },
};

export const SEED_MEDICINES: MedicineRecord[] = [
  {
    id: 'med-artemether-lumefantrine',
    genericName: 'Artemether + Lumefantrine',
    strengthForm: '20mg / 120mg Dispersible / Tablet (24-tab pack)',
    category: 'Antimalarial (ACT)',
    requiresPrescription: false,
    isVerified: true,
    status: 'ACTIVE',
    updatedAt: '2026-10-15T09:00:00Z',
  },
  {
    id: 'med-amoxicillin-clavulanate',
    genericName: 'Amoxicillin + Clavulanic Acid',
    strengthForm: '625mg Film-Coated Tablet (14-tab pack)',
    category: 'Antibacterial (Prescription Only)',
    requiresPrescription: true,
    isVerified: true,
    status: 'ACTIVE',
    updatedAt: '2026-10-15T09:00:00Z',
  },
  {
    id: 'med-amlodipine-5',
    genericName: 'Amlodipine Besylate',
    strengthForm: '5mg Tablet (28-tab pack)',
    category: 'Cardiovascular (Prescription Only)',
    requiresPrescription: true,
    isVerified: true,
    status: 'ACTIVE',
    updatedAt: '2026-10-15T09:00:00Z',
  },
  {
    id: 'med-metformin-500',
    genericName: 'Metformin Hydrochloride',
    strengthForm: '500mg Tablet (30-tab pack)',
    category: 'Endocrine (Prescription Only)',
    requiresPrescription: true,
    isVerified: true,
    status: 'ACTIVE',
    updatedAt: '2026-10-15T09:00:00Z',
  },
  {
    id: 'med-ors-zinc',
    genericName: 'Oral Rehydration Salts (ORS) + Zinc Sulphate',
    strengthForm: 'Low-Osmolarity Sachets + 20mg Zinc Co-Pack',
    category: 'Fluid & Electrolyte Replacement',
    requiresPrescription: false,
    isVerified: true,
    status: 'ACTIVE',
    updatedAt: '2026-10-15T09:00:00Z',
  },
];

export const SEED_ALIASES: MedicineAliasRecord[] = [
  {
    id: 'alias-coartem',
    medicineId: 'med-artemether-lumefantrine',
    aliasName: 'Coartem 20/120',
    normalizedAlias: 'coartem20120',
    createdAt: '2026-01-10T08:00:00Z',
  },
  {
    id: 'alias-lonart',
    medicineId: 'med-artemether-lumefantrine',
    aliasName: 'Lonart DS / 24',
    normalizedAlias: 'lonart',
    createdAt: '2026-01-10T08:00:00Z',
  },
  {
    id: 'alias-augmentin',
    medicineId: 'med-amoxicillin-clavulanate',
    aliasName: 'Augmentin 625',
    normalizedAlias: 'augmentin625',
    createdAt: '2026-01-10T08:00:00Z',
  },
  {
    id: 'alias-norvasc',
    medicineId: 'med-amlodipine-5',
    aliasName: 'Norvasc 5mg',
    normalizedAlias: 'norvasc5mg',
    createdAt: '2026-01-10T08:00:00Z',
  },
  {
    id: 'alias-glucophage',
    medicineId: 'med-metformin-500',
    aliasName: 'Glucophage 500',
    normalizedAlias: 'glucophage500',
    createdAt: '2026-01-10T08:00:00Z',
  },
];

export const SEED_PHARMACIES: PharmacyRecord[] = [
  {
    id: 'pharm-ernest-osu',
    name: 'Ernest Chemists Retail — Osu Ring Road East',
    licenceReference: 'PCG-GAR-01482',
    city: 'Accra',
    neighbourhood: 'Osu Ring Road East',
    landmarkDirections: 'Near Danquah Circle footbridge, Ring Road East',
    contactPhone: '0302778910',
    openingHours: 'Mon–Sun 07:30 – 22:00',
    isVerified: true,
    status: 'ACTIVE',
    createdAt: '2026-01-05T08:00:00Z',
  },
  {
    id: 'pharm-kama-adum',
    name: 'Kama Pharmacy — Adum Pampaso',
    licenceReference: 'PCG-ASH-00914',
    city: 'Kumasi',
    neighbourhood: 'Adum Pampaso',
    landmarkDirections: 'Opposite Wesley Methodist Cathedral lane, Adum',
    contactPhone: '0322024511',
    openingHours: 'Mon–Sat 08:00 – 21:00',
    isVerified: true,
    status: 'ACTIVE',
    createdAt: '2026-01-06T08:00:00Z',
  },
  {
    id: 'pharm-topup-tema',
    name: 'Top-Up Pharmacy — Tema Community 9',
    licenceReference: 'PCG-GAR-02219',
    city: 'Tema',
    neighbourhood: 'Community 9 General Hospital Road',
    landmarkDirections: '150m from Tema General Hospital main roundabout',
    contactPhone: '0303308812',
    openingHours: '24 Hours Daily',
    isVerified: true,
    status: 'ACTIVE',
    createdAt: '2026-01-08T08:00:00Z',
  },
];

export const SEED_PHARMACY_USERS: PharmacyUserMembership[] = [
  {
    id: 'uid-pharm-ernest_pharm-ernest-osu',
    uid: 'uid-pharm-ernest',
    pharmacyId: 'pharm-ernest-osu',
    staffTitle: 'Superintendent Pharmacist',
    isActive: true,
    assignedAt: '2026-01-05T08:30:00Z',
  },
];

export function createDynamicSeedInventory(nowMs: number = Date.now()): PharmacyInventoryRecord[] {
  const h6 = new Date(nowMs - 6 * 3_600_000).toISOString(); // Fresh (<48h -> 'in stock')
  const h14 = new Date(nowMs - 14 * 3_600_000).toISOString(); // Fresh (<48h -> 'in stock')
  const h72 = new Date(nowMs - 72 * 3_600_000).toISOString(); // Stale (>48h -> 'unconfirmed')

  return [
    {
      id: 'pharm-ernest-osu_med-artemether-lumefantrine',
      pharmacyId: 'pharm-ernest-osu',
      medicineId: 'med-artemether-lumefantrine',
      reportedStatus: 'IN_STOCK',
      packUnitLabel: '24-tablet blister pack',
      updatedByUid: 'uid-pharm-ernest',
      lastReportedAt: h6,
    },
    {
      id: 'pharm-ernest-osu_med-amoxicillin-clavulanate',
      pharmacyId: 'pharm-ernest-osu',
      medicineId: 'med-amoxicillin-clavulanate',
      reportedStatus: 'IN_STOCK',
      packUnitLabel: '14-tablet pack',
      updatedByUid: 'uid-pharm-ernest',
      lastReportedAt: h14,
    },
    {
      id: 'pharm-kama-adum_med-artemether-lumefantrine',
      pharmacyId: 'pharm-kama-adum',
      medicineId: 'med-artemether-lumefantrine',
      reportedStatus: 'IN_STOCK',
      packUnitLabel: '24-tablet blister pack',
      updatedByUid: 'uid-admin-dr-esi',
      lastReportedAt: h72, // Older than 48h -> MUST display 'unconfirmed'!
    },
    {
      id: 'pharm-topup-tema_med-amlodipine-5',
      pharmacyId: 'pharm-topup-tema',
      medicineId: 'med-amlodipine-5',
      reportedStatus: 'IN_STOCK',
      packUnitLabel: '28-tablet pack',
      updatedByUid: 'uid-admin-dr-esi',
      lastReportedAt: h6,
    },
  ];
}

export const SEED_PRICES: IndicativePriceRecord[] = [
  {
    id: 'pharm-ernest-osu_med-artemether-lumefantrine',
    pharmacyId: 'pharm-ernest-osu',
    medicineId: 'med-artemether-lumefantrine',
    indicativePricePesewas: 4_850, // GHS 48.50
    priceDate: '2026-11-02',
    packUnitLabel: '24-tablet blister pack',
    updatedByUid: 'uid-pharm-ernest',
    updatedAt: '2026-11-02T10:00:00Z',
  },
  {
    id: 'pharm-ernest-osu_med-amoxicillin-clavulanate',
    pharmacyId: 'pharm-ernest-osu',
    medicineId: 'med-amoxicillin-clavulanate',
    indicativePricePesewas: 9_500, // GHS 95.00
    priceDate: '2026-11-02',
    packUnitLabel: '14-tablet pack',
    updatedByUid: 'uid-pharm-ernest',
    updatedAt: '2026-11-02T10:00:00Z',
  },
  {
    id: 'pharm-kama-adum_med-artemether-lumefantrine',
    pharmacyId: 'pharm-kama-adum',
    medicineId: 'med-artemether-lumefantrine',
    indicativePricePesewas: 4_500, // GHS 45.00
    priceDate: '2026-10-30',
    packUnitLabel: '24-tablet blister pack',
    updatedByUid: 'uid-admin-dr-esi',
    updatedAt: '2026-10-30T10:00:00Z',
  },
  {
    id: 'pharm-topup-tema_med-amlodipine-5',
    pharmacyId: 'pharm-topup-tema',
    medicineId: 'med-amlodipine-5',
    indicativePricePesewas: 3_200, // GHS 32.00
    priceDate: '2026-11-02',
    packUnitLabel: '28-tablet pack',
    updatedByUid: 'uid-admin-dr-esi',
    updatedAt: '2026-11-02T09:00:00Z',
  },
];

export const SEED_AVAILABILITY_LOGS: AvailabilityUpdateLog[] = [
  {
    id: 'upd-001',
    pharmacyId: 'pharm-ernest-osu',
    medicineId: 'med-artemether-lumefantrine',
    reportedStatus: 'IN_STOCK',
    indicativePricePesewas: 4_850,
    priceDate: '2026-11-02',
    actorUid: 'uid-pharm-ernest',
    createdAt: '2026-11-02T10:00:00Z',
  },
];

export const SEED_SAVED_MEDICINES: SavedMedicineRecord[] = [
  {
    id: 'uid-patient-adwoa_med-artemether-lumefantrine',
    uid: 'uid-patient-adwoa',
    medicineId: 'med-artemether-lumefantrine',
    createdAt: '2026-10-20T09:00:00Z',
  },
];

export const SEED_ALERTS: StockAlertRequest[] = [
  {
    id: 'alrt-001',
    uid: 'uid-patient-adwoa',
    medicineId: 'med-metformin-500',
    preferredCity: 'Accra',
    status: 'ACTIVE',
    createdAt: '2026-10-22T11:00:00Z',
  },
];

export const SEED_VERIFICATIONS: VerificationRecord[] = [
  {
    id: 'ver-001',
    actorUid: 'uid-admin-dr-esi',
    targetType: 'PHARMACY',
    targetId: 'pharm-ernest-osu',
    action: 'VERIFIED_PCG_LICENCE',
    notes: 'Confirmed Pharmacy Council Ghana registration PCG-GAR-01482.',
    createdAt: '2026-01-05T09:00:00Z',
  },
];
