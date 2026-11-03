export type UserRole =
  | 'tenant'
  | 'landlord'
  | 'property_manager'
  | 'moderator'
  | 'admin';

export interface RentUserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  city: string;
  createdAt: string;
}

export interface PropertyListing {
  id: string;
  ownerUid: string;
  managerUid: string;
  title: string;
  neighbourhood: string;
  city: string;
  landmarkDirections: string;
  unitCount: number;
  monthlyAskPesewas: number;
  isPublicListing: boolean;
  moderationStatus: 'APPROVED' | 'PENDING' | 'ARCHIVED';
  createdAt: string;
}

export interface TenancyRecord {
  id: string;
  propertyId: string;
  propertyTitle: string;
  unitLabel: string;
  landlordUid: string;
  landlordName: string;
  tenantUid: string;
  tenantName: string;
  managerUid: string;
  managerName: string;
  startDate: string; // YYYY-MM-DD
  agreedMonthlyRentPesewas: number;
  advanceMonthsAgreed: number;
  securityDepositPesewas: number;
  keyTermsSummary: string;
  status: 'ACTIVE' | 'ENDED';
  createdAt: string;
}

export type PaymentChannel = 'MOMO' | 'BANK_TRANSFER' | 'CASH';

export interface RentPaymentRecord {
  id: string;
  tenancyId: string;
  landlordUid: string;
  tenantUid: string;
  managerUid: string;
  amountPesewas: number;
  paymentDate: string; // YYYY-MM-DD
  channel: PaymentChannel;
  receiptReference: string;
  recordedByUid: string;
  verifiedByCounterparty: boolean;
  note: string;
  createdAt: string;
}

export type MaintenanceCategory =
  | 'PLUMBING'
  | 'ELECTRICAL'
  | 'ROOFING'
  | 'SECURITY'
  | 'GENERAL';

export type MaintenanceUrgency = 'LOW' | 'MEDIUM' | 'URGENT';

export type MaintenanceStatus =
  | 'OPEN'
  | 'ACKNOWLEDGED'
  | 'IN_PROGRESS'
  | 'RESOLVED'
  | 'CLOSED';

export interface MaintenanceStatusEvent {
  status: MaintenanceStatus;
  actorUid: string;
  timestamp: string;
  note: string;
}

export interface MaintenanceRequest {
  id: string;
  tenancyId: string;
  propertyTitle: string;
  unitLabel: string;
  landlordUid: string;
  tenantUid: string;
  managerUid: string;
  title: string;
  category: MaintenanceCategory;
  urgency: MaintenanceUrgency;
  description: string;
  photoReferenceUrl: string;
  estimatedCostPesewas: number;
  status: MaintenanceStatus;
  statusHistory: MaintenanceStatusEvent[];
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface RentExpiryReminder {
  id: string;
  tenancyId: string;
  landlordUid: string;
  tenantUid: string;
  managerUid: string;
  triggerDaysBeforeExpiry: number;
  channelNote: string;
  acknowledgedByTenant: boolean;
  createdAt: string;
}

export interface InformationalGuide {
  id: string;
  title: string;
  category: 'INSPECTION' | 'RECEIPTS' | 'RENT_ACT_INFO' | 'RENEWAL';
  summary: string;
  checklistPoints: string[];
  isLegalAdvice: false;
  updatedAt: string;
}

export interface ModerationLogEntry {
  id: string;
  actorUid: string;
  targetType: 'PROPERTY' | 'GUIDE';
  targetId: string;
  action: string;
  reason: string;
  createdAt: string;
}

export type CoverageStatus =
  | 'NO_PAYMENTS'
  | 'COVERED'
  | 'EXPIRING_WITHIN_60_DAYS'
  | 'EXPIRING_WITHIN_30_DAYS'
  | 'ARREARS';

export interface ComputedRentCoverage {
  tenancyId: string;
  totalPaidPesewas: number;
  verifiedPaidPesewas: number;
  paymentCount: number;
  fullMonthsCovered: number;
  proRataDaysCovered: number;
  coverageEndDate: string | null; // Inclusive final covered YYYY-MM-DD, null when zero paid
  nextRentDueDate: string; // YYYY-MM-DD
  daysRemaining: number; // Negative when in arrears
  arrearsPesewas: number;
  coverageStatus: CoverageStatus;
  informationalAct220Notice: string | null;
}
