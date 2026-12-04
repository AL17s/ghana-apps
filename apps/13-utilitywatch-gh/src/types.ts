export type UtilityRole = 'public_user' | 'community_reporter' | 'provider' | 'moderator' | 'administrator';
export type UtilityType = 'electricity' | 'water' | 'mobile_network';
export type ReportKind = 'outage' | 'restored';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UtilityRole;
  homeLocationId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AreaLocation {
  id: string;
  name: string;
  district: string;
  region: string;
  lat: number;
  lng: number;
  cellId: string;
}

export interface UtilityReport {
  id: string;
  reporterUid: string;
  utilityType: UtilityType;
  kind: ReportKind;
  locationId: string;
  areaName: string;
  cellId: string;
  note: string;
  reportedAt: string;
  status: 'active' | 'hidden';
}

export interface ProviderRecord {
  id: string;
  name: string;
  utilityType: UtilityType;
  regions: string[];
  active: boolean;
}

export type OfficialKind = 'planned_outage' | 'fault_acknowledged' | 'restored';

export interface OfficialUpdate {
  id: string;
  providerId: string;
  providerName: string;
  utilityType: UtilityType;
  kind: OfficialKind;
  areaName: string;
  cellIds: string[];
  message: string;
  startsAt?: string;
  expectedRestoreAt?: string;
  submittedByUid: string;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  verifiedByUid?: string;
  publishedAt: string;
  updatedAt: string;
}

export interface ClusterReview {
  clusterKey: string;
  utilityType: UtilityType;
  cellId: string;
  reviewStatus: 'reviewed' | 'false_alarm';
  note: string;
  reviewedByUid: string;
  reviewedAt: string;
}

export interface ModerationAction {
  id: string;
  actorUid: string;
  actionType: string;
  targetCollection: string;
  targetId: string;
  reason: string;
  createdAt: string;
}

export type ClusterStatus =
  | 'single_report'
  | 'likely_outage'
  | 'likely_restored'
  | 'provider_confirmed'
  | 'provider_restored';

export interface OutageCluster {
  clusterKey: string;
  utilityType: UtilityType;
  cellId: string;
  areaName: string;
  outageReporterCount: number;
  restoredReporterCount: number;
  outageReports: UtilityReport[];
  restoredReports: UtilityReport[];
  firstReportedAt: string;
  latestOutageAt: string;
  status: ClusterStatus;
  verifiedUpdates: OfficialUpdate[];
}
