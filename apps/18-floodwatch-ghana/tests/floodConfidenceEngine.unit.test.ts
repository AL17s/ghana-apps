import { describe, expect, it } from 'vitest';
import {
  evaluateFloodReportConfidence,
  evaluateRoadPassability,
  isValidSafeHttpsUrl
} from '../src/domain/floodConfidenceEngine';
import { FloodConfirmation, FloodReport, FloodRoad, OfficialFloodUpdate } from '../src/types';

const NOW = Date.parse('2026-12-05T16:00:00.000Z');
const iso = (hoursAgo: number) => new Date(NOW - hoursAgo * 3_600_000).toISOString();

describe('FloodWatch Ghana — Confidence Decay, Road Passability & Safe Photo URL Engine', () => {
  const road: FloodRoad = { id: 'rd-1', name: 'Odawna Underpass', locationId: 'fl-1', corridorType: 'bridge_underpass' };
  const baseReport: FloodReport = {
    id: 'fr-1',
    reporterUid: 'u1',
    locationId: 'fl-1',
    locationName: 'Circle / Odawna',
    roadId: 'rd-1',
    roadName: 'Odawna Underpass',
    severity: 'waist_deep',
    note: 'Drain overflowed.',
    reportedAt: iso(0.5),
    moderationStatus: 'active'
  };

  it('decays confidence deterministically over time and drops below stale threshold after 9 hours', () => {
    const fresh = evaluateFloodReportConfidence(baseReport, [], NOW);
    const stale = evaluateFloodReportConfidence({ ...baseReport, reportedAt: iso(10) }, [], NOW);
    expect(fresh.freshness).toBe('FRESH');
    expect(fresh.confidenceScore).toBeGreaterThanOrEqual(80);
    expect(stale.freshness).toBe('STALE');
    expect(stale.confidenceScore).toBeLessThan(15);
  });

  it('transitions freshness to RECEDED when water_receded confirmations outnumber flood confirmations', () => {
    const confs: FloodConfirmation[] = [
      { id: 'c1', reportId: 'fr-1', uid: 'u2', kind: 'water_receded', note: 'Clear now', createdAt: iso(0.1) }
    ];
    const evalReceded = evaluateFloodReportConfidence(baseReport, confs, NOW);
    expect(evalReceded.freshness).toBe('RECEDED');
    expect(evaluateRoadPassability(road, [evalReceded], [])).toBe('PASSABLE');
  });

  it('respects authority road closure overrides and enforces https photo links', () => {
    const upd: OfficialFloodUpdate = {
      id: 'off-1',
      authorityName: 'NADMO',
      roadId: 'rd-1',
      roadName: 'Odawna',
      passabilityOverride: 'CLOSED',
      message: 'Road blocked',
      submittedByUid: 'nadmo',
      verificationStatus: 'verified',
      publishedAt: iso(0.2)
    };
    expect(evaluateRoadPassability(road, [], [upd])).toBe('AUTHORITY_CLOSED');
    expect(isValidSafeHttpsUrl('https://example.com/flood.jpg')).toBe(true);
    expect(isValidSafeHttpsUrl('http://insecure.example.com/flood.jpg')).toBe(false);
  });
});
