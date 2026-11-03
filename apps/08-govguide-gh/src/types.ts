export type GovUserRole =
  | 'citizen'
  | 'editor'
  | 'content_reviewer'
  | 'admin';

export interface GovUserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: GovUserRole;
  city: string;
  createdAt: string;
}

export type VerificationStatus = 'VERIFIED' | 'NOT_YET_VERIFIED';

export interface PublicServiceGuide {
  id: string;
  title: string;
  agencyName: string;
  category: 'IDENTITY' | 'TRAVEL' | 'TRANSPORT' | 'BUSINESS' | 'HEALTH_TAX';
  summary: string;
  requirements: string[];
  steps: string[];
  officialPortalUrl: string;
  sourceCitation: string;
  lastVerifiedDate: string; // YYYY-MM-DD when VERIFIED, '' when NOT_YET_VERIFIED
  verificationStatus: VerificationStatus;
  isPublished: boolean;
  updatedAt: string;
}

export interface ServiceFeeTier {
  id: string;
  serviceId: string;
  tierLabel: string;
  feePesewas: number; // integer >= 0
  isFeeVerified: boolean;
  processingTimeline: string;
  lastVerifiedDate: string;
  sourceCitation: string;
}

export interface ServiceOfficeRecord {
  id: string;
  serviceId: string;
  officeName: string;
  city: string;
  region: string;
  landmarkDirections: string;
  openingHours: string;
  isOfficeVerified: boolean;
  lastVerifiedDate: string;
}

export interface SavedChecklistRecord {
  id: string; // {uid}_{serviceId}
  uid: string;
  serviceId: string;
  completedItems: string[];
  updatedAt: string;
}

export interface ChangeSuggestionRecord {
  id: string;
  serviceId: string;
  submitterUid: string;
  note: string;
  officialReferenceUrl: string;
  status: 'OPEN' | 'REVIEWED' | 'ARCHIVED';
  createdAt: string;
}

export interface VerificationLogEntry {
  id: string;
  actorUid: string;
  serviceId: string;
  action: string;
  sourceCitation: string;
  verifiedDate: string;
  createdAt: string;
}
