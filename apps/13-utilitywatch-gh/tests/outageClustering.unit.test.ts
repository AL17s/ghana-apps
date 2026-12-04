import { describe, expect, it } from 'vitest';
import {
  buildOutageClusters,
  computeCellId,
  deterministicReportId,
  isWithinWindow
} from '../src/domain/outageClustering';
import { OfficialUpdate, UtilityReport } from '../src/types';

const NOW = Date.parse('2026-11-16T12:00:00.000Z');
const iso = (minutesAgo: number) => new Date(NOW - minutesAgo * 60_000).toISOString();
const CELL = computeCellId(5.6734, -0.1658);

function rep(uid: string, minutesAgo: number, kind: 'outage' | 'restored' = 'outage', cellId = CELL): UtilityReport {
  return {
    id: `${uid}_${kind}_${minutesAgo}`,
    reporterUid: uid,
    utilityType: 'electricity',
    kind,
    locationId: 'loc-madina',
    areaName: 'Madina Zongo Junction',
    cellId,
    note: '',
    reportedAt: iso(minutesAgo),
    status: 'active'
  };
}

function upd(kind: OfficialUpdate['kind'], minutesAgo: number, verificationStatus: OfficialUpdate['verificationStatus']): OfficialUpdate {
  return {
    id: `upd-${kind}-${minutesAgo}`,
    providerId: 'prov-ecg',
    providerName: 'ECG',
    utilityType: 'electricity',
    kind,
    areaName: 'Madina',
    cellIds: [CELL],
    message: 'Feeder fault acknowledged.',
    submittedByUid: 'prov-1',
    verificationStatus,
    publishedAt: iso(minutesAgo),
    updatedAt: iso(minutesAgo)
  };
}

describe('UtilityWatch GH — deterministic clustering', () => {
  it('computes a stable 0.01° grid cell, including float edge cases', () => {
    expect(computeCellId(5.6734, -0.1658)).toBe('567:-17');
    expect(computeCellId(5.67, -0.17)).toBe('567:-17');
    expect(computeCellId(5.6799, -0.1601)).toBe('567:-17');
    expect(computeCellId(5.68, -0.16)).toBe('568:-16');
    expect(() => computeCellId(Number.NaN, 0)).toThrow();
  });

  it('only counts reports inside the 3-hour window', () => {
    expect(isWithinWindow(iso(179), NOW)).toBe(true);
    expect(isWithinWindow(iso(181), NOW)).toBe(false);
    expect(isWithinWindow(iso(-5), NOW)).toBe(false);
    const clusters = buildOutageClusters([rep('a', 200), rep('b', 190)], [], NOW);
    expect(clusters).toHaveLength(0);
  });

  it('counts a reporter once and needs 2 distinct reporters for a likely outage', () => {
    const one = buildOutageClusters([rep('a', 30), rep('a', 10)], [], NOW);
    expect(one[0].status).toBe('single_report');
    expect(one[0].outageReporterCount).toBe(1);
    const two = buildOutageClusters([rep('a', 30), rep('b', 10)], [], NOW);
    expect(two[0].status).toBe('likely_outage');
    expect(two[0].outageReporterCount).toBe(2);
  });

  it('keeps different cells and utilities in separate clusters', () => {
    const other = computeCellId(5.5432, -0.2671);
    const clusters = buildOutageClusters([rep('a', 30), rep('b', 20, 'outage', other)], [], NOW);
    expect(clusters).toHaveLength(2);
  });

  it('marks likely restored after 2 distinct restored reports following the latest outage', () => {
    const clusters = buildOutageClusters(
      [rep('a', 120), rep('b', 100), rep('c', 90), rep('a', 20, 'restored'), rep('b', 10, 'restored')],
      [],
      NOW
    );
    expect(clusters[0].status).toBe('likely_restored');
    // a restored report from before the latest outage does not count
    const stale = buildOutageClusters([rep('a', 120), rep('x', 110, 'restored'), rep('b', 100)], [], NOW);
    expect(stale[0].restoredReporterCount).toBe(0);
    expect(stale[0].status).toBe('likely_outage');
  });

  it('uses only verified provider updates, and they outrank community status', () => {
    const reports = [rep('a', 60)];
    expect(buildOutageClusters(reports, [upd('fault_acknowledged', 30, 'pending')], NOW)[0].status).toBe('single_report');
    expect(buildOutageClusters(reports, [upd('fault_acknowledged', 30, 'verified')], NOW)[0].status).toBe('provider_confirmed');
    expect(buildOutageClusters(reports, [upd('restored', 10, 'verified')], NOW)[0].status).toBe('provider_restored');
    // a provider "restored" older than the latest outage does not hide a new outage
    expect(buildOutageClusters([rep('a', 20), rep('b', 15)], [upd('restored', 60, 'verified')], NOW)[0].status).toBe('likely_outage');
  });

  it('builds deterministic report IDs per 30-minute bucket', () => {
    const t1 = '2026-11-16T12:01:00.000Z';
    const t2 = '2026-11-16T12:29:00.000Z';
    const t3 = '2026-11-16T12:31:00.000Z';
    expect(deterministicReportId('u1', 'water', CELL, t1)).toBe(deterministicReportId('u1', 'water', CELL, t2));
    expect(deterministicReportId('u1', 'water', CELL, t1)).not.toBe(deterministicReportId('u1', 'water', CELL, t3));
  });
});
