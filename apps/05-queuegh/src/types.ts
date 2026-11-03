export type QueueUserRole =
  | 'public_user'
  | 'community_reporter'
  | 'institution_operator'
  | 'moderator'
  | 'admin';

export interface QueueUserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: QueueUserRole;
  assignedInstitutionId: string; // "" when none
  city: string;
  createdAt: string;
}

export type InstitutionCategory = 'HOSPITAL' | 'BANK' | 'GOVERNMENT' | 'UTILITY';

export interface InstitutionRecord {
  id: string;
  name: string;
  category: InstitutionCategory;
  verifiedOperatorUid: string;
  standardFeeNotePesewas: number; // integer pesewas (0 if free walk-in)
  isVerified: boolean;
  status: 'ACTIVE' | 'ARCHIVED';
  createdAt: string;
}

export interface FacilityLocation {
  id: string;
  institutionId: string;
  institutionName: string;
  category: InstitutionCategory;
  branchName: string;
  city: string;
  neighbourhood: string;
  landmarkDirections: string;
  serviceDesks: string[];
  openingHours: string;
  status: 'ACTIVE' | 'ARCHIVED';
}

export type QueueLevel = 'LIGHT' | 'MODERATE' | 'BUSY' | 'VERY_LONG';

export interface QueueReportRecord {
  id: string; // deterministic: {reporterUid}_{locationId}_{cooldownBucket}
  locationId: string;
  institutionId: string;
  reporterUid: string;
  reporterHandle: string;
  queueLevel: QueueLevel;
  observedWaitMinutes: number; // integer 0..480
  peopleAheadEstimate: number; // integer 0..500
  serviceDesk: string;
  isUnofficialCommunityReport: true;
  moderationStatus: 'ACTIVE' | 'FLAGGED' | 'ARCHIVED';
  cooldownBucket: number;
  createdAt: string; // ISO
}

export type DayOfWeekCode = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT';
export type TimeSlotCode = 'MORNING_07_10' | 'MIDDAY_10_13' | 'AFTERNOON_13_16';

export interface HistoricalWaitPattern {
  id: string;
  locationId: string;
  dayOfWeek: DayOfWeekCode;
  timeSlot: TimeSlotCode;
  typicalWaitMinutes: number;
  sampleCount: number;
  updatedAt: string;
}

export type OfficialBannerStatus =
  | 'NORMAL_OPERATIONS'
  | 'HIGH_DEMAND'
  | 'SYSTEM_SLOWDOWN'
  | 'CLOSED';

export interface OfficialInstitutionUpdate {
  id: string;
  locationId: string;
  institutionId: string;
  authorUid: string;
  authorTitle: string;
  statusBanner: OfficialBannerStatus;
  message: string;
  isOfficialInstitutionUpdate: true;
  activeUntil: string;
  createdAt: string;
}

export interface FavouriteLocationRecord {
  id: string; // {uid}_{locationId}
  uid: string;
  locationId: string;
  createdAt: string;
}

export interface ModerationActionRecord {
  id: string;
  actorUid: string;
  targetType: 'REPORT' | 'INSTITUTION' | 'OFFICIAL_UPDATE';
  targetId: string;
  action: string;
  reason: string;
  createdAt: string;
}

export type QueueConfidence =
  | 'HIGH'
  | 'MEDIUM'
  | 'LOW'
  | 'CONFLICTING'
  | 'NO_RECENT_DATA';

export interface WeightedQueueEstimate {
  locationId: string;
  estimatedWaitMinutes: number | null;
  derivedQueueLevel: QueueLevel | null;
  activeReportCount: number;
  effectiveWeightSum: number;
  freshestReportAgeMinutes: number | null;
  recentSpreadMinutes: number;
  confidence: QueueConfidence;
  isUnofficialCommunityEstimate: true;
}
