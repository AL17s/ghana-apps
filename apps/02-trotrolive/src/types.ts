export type UserRole = 'passenger' | 'contributor' | 'moderator' | 'admin';

export type FreshnessConfidence = 'HIGH' | 'MEDIUM' | 'STALE' | 'CONFLICTING';

export type ReportStatus = 'pending_review' | 'verified' | 'disputed' | 'resolved';

export type RouteConditionType =
  | 'DIVERSION'
  | 'FLOODING'
  | 'HEAVY_TRAFFIC'
  | 'BAY_MOVED'
  | 'LONG_QUEUE';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  role: UserRole;
  homeCorridor: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ModeratorRecord {
  uid: string;
  fullName: string;
  corridorScope: string;
  role: 'moderator' | 'admin';
  active: boolean;
  assignedByUid: string;
  createdAt: string;
  updatedAt?: string;
}

export interface StationRecord {
  id: string;
  name: string;
  localCallName: string;
  corridor: string;
  landmark: string;
  latitude: number;
  longitude: number;
  covered: boolean;
  active: boolean;
  lastVerifiedAt: string;
  updatedByUid: string;
}

export interface TrotroRouteRecord {
  id: string;
  code: string;
  name: string;
  mateCallOut: string;
  originStationId: string;
  destinationStationId: string;
  corridor: string;
  unionName: string;
  estimatedMinutes: number;
  active: boolean;
  lastVerifiedAt: string;
  updatedByUid: string;
}

export interface RouteSegmentRecord {
  id: string;
  routeId: string;
  sequence: number;
  fromStationId: string;
  toStationId: string;
  distanceKm: number;
  typicalMinutes: number;
  roadVia: string;
}

export interface RouteStopRecord {
  id: string;
  routeId: string;
  stationId: string;
  stopOrder: number;
  stopName: string;
  alightLandmark: string;
  isTransferHub: boolean;
}

export interface FareRecord {
  id: string;
  routeId: string;
  originStationId: string;
  destinationStationId: string;
  amountPesewas: number;
  effectiveFrom: string;
  source: 'GPRTU_TARIFF' | 'MODERATOR_VERIFIED';
  active: boolean;
  verifiedAt: string;
  verifiedByUid: string;
}

export interface FareReportRecord {
  id: string;
  routeId: string;
  originStationId: string;
  destinationStationId: string;
  reportedPesewas: number;
  mateNote: string;
  status: 'pending_review' | 'verified' | 'disputed';
  reporterUid: string;
  reporterName: string;
  moderationNote: string;
  businessDate: string;
  createdAt: string;
  reviewedAt: string | null;
  reviewedByUid: string | null;
}

export interface RouteConditionReport {
  id: string;
  routeId: string;
  stationId: string | null;
  reportType: RouteConditionType;
  summary: string;
  status: ReportStatus;
  reporterUid: string;
  reporterName: string;
  moderationNote: string;
  createdAt: string;
  reviewedAt: string | null;
  reviewedByUid: string | null;
}

export interface SavedRouteRecord {
  id: string;
  uid: string;
  label: string;
  originStationId: string;
  destinationStationId: string;
  preferredRouteId: string | null;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorName: string;
  action: string;
  targetCollection: string;
  targetId: string;
  details: string;
  createdAt: string;
}
