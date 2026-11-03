export type MedUserRole =
  | 'public_user'
  | 'pharmacy_operator'
  | 'moderator'
  | 'admin';

export interface MedUserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: MedUserRole;
  city: string;
  createdAt: string;
}

export interface MedicineRecord {
  id: string;
  genericName: string;
  strengthForm: string;
  category: string;
  requiresPrescription: boolean;
  isVerified: boolean;
  status: 'ACTIVE' | 'ARCHIVED';
  updatedAt: string;
}

export interface MedicineAliasRecord {
  id: string;
  medicineId: string;
  aliasName: string;
  normalizedAlias: string;
  createdAt: string;
}

export interface PharmacyRecord {
  id: string;
  name: string;
  licenceReference: string;
  city: string;
  neighbourhood: string;
  landmarkDirections: string;
  contactPhone: string;
  openingHours: string;
  isVerified: boolean;
  status: 'ACTIVE' | 'ARCHIVED';
  createdAt: string;
}

export interface PharmacyUserMembership {
  id: string; // {uid}_{pharmacyId}
  uid: string;
  pharmacyId: string;
  staffTitle: string;
  isActive: boolean;
  assignedAt: string;
}

export type ReportedStockStatus = 'IN_STOCK' | 'OUT_OF_STOCK';
export type DisplayStockStatus = 'in stock' | 'unconfirmed' | 'out of stock';

export interface PharmacyInventoryRecord {
  id: string; // {pharmacyId}_{medicineId}
  pharmacyId: string;
  medicineId: string;
  reportedStatus: ReportedStockStatus;
  packUnitLabel: string;
  updatedByUid: string;
  lastReportedAt: string; // ISO
}

export interface IndicativePriceRecord {
  id: string; // {pharmacyId}_{medicineId}
  pharmacyId: string;
  medicineId: string;
  indicativePricePesewas: number; // positive integer pesewas
  priceDate: string; // YYYY-MM-DD
  packUnitLabel: string;
  updatedByUid: string;
  updatedAt: string;
}

export interface AvailabilityUpdateLog {
  id: string;
  pharmacyId: string;
  medicineId: string;
  reportedStatus: ReportedStockStatus;
  indicativePricePesewas: number;
  priceDate: string;
  actorUid: string;
  createdAt: string;
}

export interface SavedMedicineRecord {
  id: string; // {uid}_{medicineId}
  uid: string;
  medicineId: string;
  createdAt: string;
}

export interface StockAlertRequest {
  id: string;
  uid: string;
  medicineId: string;
  preferredCity: string;
  status: 'ACTIVE' | 'PAUSED';
  createdAt: string;
}

export interface VerificationRecord {
  id: string;
  actorUid: string;
  targetType: 'MEDICINE' | 'PHARMACY' | 'INVENTORY';
  targetId: string;
  action: string;
  notes: string;
  createdAt: string;
}

export interface EvaluatedStockFreshness {
  displayStatus: DisplayStockStatus;
  ageHours: number;
  isWithinFreshnessWindow: boolean;
}
