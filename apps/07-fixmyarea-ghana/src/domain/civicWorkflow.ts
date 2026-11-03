import type {
  CivicUserRole,
  OfficialIssueStatus,
  SupportVoteRecord,
} from '../types';

const ALLOWED_STATUS_TRANSITIONS: Record<OfficialIssueStatus, OfficialIssueStatus[]> = {
  SUBMITTED: ['UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'DUPLICATE'],
  UNDER_REVIEW: ['ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'DUPLICATE'],
  ASSIGNED: ['IN_PROGRESS', 'RESOLVED', 'DUPLICATE'],
  IN_PROGRESS: ['RESOLVED', 'ASSIGNED'],
  RESOLVED: ['IN_PROGRESS'],
  DUPLICATE: ['UNDER_REVIEW'],
};

export function canRoleChangeOfficialStatus(role: CivicUserRole): boolean {
  return (
    role === 'community_moderator' ||
    role === 'municipal_officer' ||
    role === 'admin'
  );
}

export function canTransitionIssueStatus(
  current: OfficialIssueStatus,
  next: OfficialIssueStatus,
): boolean {
  return ALLOWED_STATUS_TRANSITIONS[current].includes(next);
}

export function isValidExternalPhotoUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true; // optional field
  if (trimmed.length > 500) return false;
  return /^https:\/\/[^\s]+$/i.test(trimmed);
}

export function computeDerivedSupportCount(
  reportId: string,
  votes: SupportVoteRecord[],
): number {
  const uniqueVoters = new Set<string>();
  for (const v of votes) {
    if (v.reportId === reportId && v.uid) {
      uniqueVoters.add(v.uid);
    }
  }
  return uniqueVoters.size;
}

export function buildSupportVoteId(reportId: string, uid: string): string {
  return `${reportId}_${uid}`;
}
