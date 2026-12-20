export type FloodRole =
  | 'public_user'
  | 'community_reporter'
  | 'moderator'
  | 'verified_authority'
  | 'administrator';

export type SeverityLevel = 'ankle_deep' | 'knee_deep' | 'waist_deep' | 'flash_surge';
export type ConfidenceFreshness = 'FRESH' | 'DECAYING' | 'STALE' | 'RECEDED';
export type RoadPassability = 'PASSABLE' | 'CAUTION' | 'LIKELY_IMPASSABLE' | 'AUTHORITY_CLOSED';

export interface EmergencyContact {
  id: string;
  agency: string;
  shortNumber: string;
  altNumber: string;
  scope: string;
  verifiedOfficial: true;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: FloodRole;
  createdAt: string;
  updatedAt: string;
}

export interface FloodLocation {
  id: string;
  name: string;
  corridor: string;
  city: string;
  region: string;
}

export interface FloodRoad {
  id: string;
  name: string;
  locationId: string;
  corridorType: 'highway' | 'arterial' | 'bridge_underpass';
}

export interface FloodReport {
  id: string;
  reporterUid: string;
  locationId: string;
  locationName: string;
  roadId: string;
  roadName: string;
  severity: SeverityLevel;
  note: string;
  photoLink?: string;
  aiSuggestedSeverity?: SeverityLevel;
  aiConfidenceLabel?: 'unverified';
  reportedAt: string;
  moderationStatus: 'active' | 'hidden';
}

export interface FloodConfirmation {
  id: string;
  reportId: string;
  uid: string;
  kind: 'still_flooded' | 'water_receded';
  note: string;
  createdAt: string;
}

export interface FloodAlert {
  id: string;
  locationId: string;
  locationName: string;
  title: string;
  severity: SeverityLevel;
  issuedByLabel: string;
  authorityConfirmed: boolean;
  active: boolean;
  issuedAt: string;
}

export interface OfficialFloodUpdate {
  id: string;
  authorityName: string;
  roadId: string;
  roadName: string;
  passabilityOverride: 'CLOSED' | 'PASSABLE' | 'CAUTION';
  message: string;
  submittedByUid: string;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  verifiedByUid?: string;
  publishedAt: string;
}

export interface EvaluatedFloodReport {
  report: FloodReport;
  ageHours: number;
  freshness: ConfidenceFreshness;
  confidenceScore: number;
  stillFloodedCount: number;
  waterRecededCount: number;
  communitySupported: boolean;
}
