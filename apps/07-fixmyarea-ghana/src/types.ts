export type CivicUserRole =
  | 'resident'
  | 'community_moderator'
  | 'municipal_officer'
  | 'admin';

export interface CivicUserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: CivicUserRole;
  assemblyCode: string; // e.g. 'AMA', 'KMA', 'TMA', ''
  createdAt: string;
}

export interface CivicCategory {
  id: string;
  name: string;
  defaultAgencyId: string;
  severityHint: 'ROUTINE' | 'HIGH_HAZARD' | 'EMERGENCY_DRAINAGE';
  isActive: boolean;
}

export interface AssemblyLocation {
  id: string;
  assemblyCode: string;
  assemblyName: string;
  city: string;
  areaLabel: string;
}

export interface PublicAgency {
  id: string;
  name: string;
  sector: string;
  assemblyScope: string;
  isActive: boolean;
}

export type OfficialIssueStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'RESOLVED'
  | 'DUPLICATE';

/**
 * Mandatory Privacy Rule:
 * Public pages show approximate location, NOT reporter identity.
 * Zero reporterName / reporterEmail / reporterPhone fields exist on CivicReportRecord.
 */
export interface CivicReportRecord {
  id: string;
  categoryId: string;
  locationId: string;
  assemblyCode: string;
  approximateArea: string;
  publicLandmark: string;
  title: string;
  description: string;
  reporterUid: string;
  officialStatus: OfficialIssueStatus;
  assignedAgencyId: string;
  duplicateOfReportId: string;
  resolutionSummary: string;
  estimatedRepairCostPesewas: number; // integer pesewas >= 0
  createdAt: string;
  updatedAt: string;
}

export interface PhotoLinkRecord {
  id: string;
  reportId: string;
  uploaderUid: string;
  photoUrl: string; // external https:// link only; zero Firebase Storage
  caption: string;
  createdAt: string;
}

export interface SupportVoteRecord {
  id: string; // {reportId}_{uid}
  reportId: string;
  uid: string;
  createdAt: string;
}

export interface OfficialStatusUpdate {
  id: string;
  reportId: string;
  previousStatus: OfficialIssueStatus;
  nextStatus: OfficialIssueStatus;
  actorUid: string;
  actorRoleTitle: string;
  publicNote: string;
  createdAt: string;
}

export interface CivicModerationAction {
  id: string;
  actorUid: string;
  targetType: 'REPORT' | 'PHOTO_LINK' | 'USER';
  targetId: string;
  action: string;
  reason: string;
  createdAt: string;
}
