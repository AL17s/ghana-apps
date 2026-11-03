import { describe, expect, it } from 'vitest';
import {
  canRoleChangeOfficialStatus,
  canTransitionIssueStatus,
  computeDerivedSupportCount,
  isValidExternalPhotoUrl,
} from '../src/domain/civicWorkflow';
import { suggestCategoryFromDescription } from '../src/services/issueClassifierService';

describe('FixMyArea Ghana — civicWorkflow & photo link rules', () => {
  it('restricts official status changes strictly to municipal, moderator, and admin roles', () => {
    expect(canRoleChangeOfficialStatus('resident')).toBe(false);
    expect(canRoleChangeOfficialStatus('municipal_officer')).toBe(true);
    expect(canRoleChangeOfficialStatus('community_moderator')).toBe(true);
    expect(canRoleChangeOfficialStatus('admin')).toBe(true);

    expect(canTransitionIssueStatus('SUBMITTED', 'ASSIGNED')).toBe(true);
    expect(canTransitionIssueStatus('RESOLVED', 'SUBMITTED')).toBe(false);
  });

  it('derives deduplicated support counts and validates external https:// photo links only', () => {
    const count = computeDerivedSupportCount('rep-1', [
      { id: 'rep-1_u1', reportId: 'rep-1', uid: 'u1', createdAt: '2026-11-01T00:00:00Z' },
      { id: 'rep-1_u1_dup', reportId: 'rep-1', uid: 'u1', createdAt: '2026-11-01T00:00:00Z' },
      { id: 'rep-1_u2', reportId: 'rep-1', uid: 'u2', createdAt: '2026-11-01T00:00:00Z' },
    ]);
    expect(count).toBe(2);

    expect(isValidExternalPhotoUrl('')).toBe(true);
    expect(isValidExternalPhotoUrl('https://example.org/photo.jpg')).toBe(true);
    expect(isValidExternalPhotoUrl('http://insecure.example.org/photo.jpg')).toBe(false);
    expect(suggestCategoryFromDescription('Choked storm drain gutter flooding road')).toBe(
      'cat-drain',
    );
  });
});
