import { describe, expect, it } from 'vitest';
import {
  buildCooldownReportId,
  computeWeightedQueueEstimate,
  getRemainingCooldownMinutes,
} from '../src/domain/queueWeighting';
import type { QueueReportRecord } from '../src/types';

describe('QueueGH — transparent recency-decay & volume weighting', () => {
  const nowMs = Date.parse('2026-11-03T10:00:00Z');

  function makeReport(
    id: string,
    minutesAgo: number,
    observedWaitMinutes: number,
    reporterUid = id,
  ): QueueReportRecord {
    return {
      id,
      locationId: 'loc-kbth',
      institutionId: 'inst-kbth',
      reporterUid,
      reporterHandle: 'Reporter',
      queueLevel: 'BUSY',
      observedWaitMinutes,
      peopleAheadEstimate: 20,
      serviceDesk: 'OPD',
      isUnofficialCommunityReport: true,
      moderationStatus: 'ACTIVE',
      cooldownBucket: 1000,
      createdAt: new Date(nowMs - minutesAgo * 60_000).toISOString(),
    };
  }

  it('weights fresh reports higher than 45-min and 90-min old reports and computes HIGH confidence', () => {
    // 0 min ago -> weight 1.0, wait 80m
    // 45 min ago -> weight 0.5, wait 40m
    // 90 min ago -> weight 0.25, wait 40m
    // Weighted avg = (80*1 + 40*0.5 + 40*0.25) / 1.75 = 110 / 1.75 = 62.857 -> 63m
    const reports = [
      makeReport('r1', 0, 80),
      makeReport('r2', 45, 40),
      makeReport('r3', 90, 40),
      makeReport('r4', 10, 60), // adds weight so weightSum > 1.8 -> HIGH confidence
    ];
    const est = computeWeightedQueueEstimate('loc-kbth', reports, nowMs);
    expect(est.isUnofficialCommunityEstimate).toBe(true);
    expect(est.activeReportCount).toBe(4);
    expect(est.confidence).toBe('HIGH');
    expect(est.estimatedWaitMinutes).toBeGreaterThanOrEqual(60);
    expect(est.estimatedWaitMinutes).toBeLessThanOrEqual(65);
  });

  it('flags CONFLICTING reports without hiding them and marks >180m reports as NO_RECENT_DATA', () => {
    const conflicting = [makeReport('c1', 10, 15), makeReport('c2', 15, 95)];
    const confEst = computeWeightedQueueEstimate('loc-kbth', conflicting, nowMs);
    expect(confEst.confidence).toBe('CONFLICTING');
    expect(confEst.recentSpreadMinutes).toBe(80);

    const staleOnly = [makeReport('s1', 210, 45)];
    const staleEst = computeWeightedQueueEstimate('loc-kbth', staleOnly, nowMs);
    expect(staleEst.confidence).toBe('NO_RECENT_DATA');
    expect(staleEst.estimatedWaitMinutes).toBeNull();
  });

  it('enforces 30-minute per-user per-facility cooldown window and deterministic bucket IDs', () => {
    const recent = [makeReport('u1-rep', 12, 40, 'uid-ama')];
    expect(getRemainingCooldownMinutes(recent, 'uid-ama', 'loc-kbth', nowMs)).toBe(18);
    expect(getRemainingCooldownMinutes(recent, 'uid-ama', 'loc-other', nowMs)).toBe(0);

    const b1 = buildCooldownReportId('uid-ama', 'loc-kbth', nowMs);
    const b2 = buildCooldownReportId('uid-ama', 'loc-kbth', nowMs + 60_000);
    expect(b1.id).toBe(b2.id);
  });
});
