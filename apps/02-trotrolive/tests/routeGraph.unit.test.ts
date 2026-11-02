import { describe, expect, it } from 'vitest';
import { createTrotroSeed } from '../src/data/seedData';
import {
  discoverTrotroJourneys,
  evaluateFareFreshness,
} from '../src/domain/routeGraph';

describe('TrotroLive — Deterministic Route Graph & Fare Freshness', () => {
  it('discovers direct trotro route with exact integer-pesewa fare and HIGH freshness', () => {
    const seed = createTrotroSeed();
    const journeys = discoverTrotroJourneys({
      originStationId: 'stn_circle_neoplan',
      destinationStationId: 'stn_madina_zongo',
      stations: seed.stations,
      routes: seed.routes,
      stops: seed.stops,
      fares: seed.fares,
      fareReports: seed.fareReports,
      routeReports: seed.routeReports,
      referenceDateYmd: '2026-11-01',
    });

    expect(journeys.length).toBeGreaterThanOrEqual(1);
    const direct = journeys[0];
    expect(direct.transferCount).toBe(0);
    expect(direct.totalFarePesewas).toBe(850);
    expect(direct.overallConfidence).toBe('HIGH');
    expect(direct.instructions[0]).toContain('Madina Zongo! Legon!');
  });

  it('discovers 1-transfer trotro journey across corridors and sums integer-pesewa leg fares accurately', () => {
    const seed = createTrotroSeed();
    // Lapaz Nyamekye -> Circle Neoplan (650p) + Circle Neoplan -> Madina Zongo (850p) = 1500p (GHS 15.00)
    const journeys = discoverTrotroJourneys({
      originStationId: 'stn_lapaz_nyamekye',
      destinationStationId: 'stn_madina_zongo',
      stations: seed.stations,
      routes: seed.routes,
      stops: seed.stops,
      fares: seed.fares,
      fareReports: seed.fareReports,
      routeReports: seed.routeReports,
      referenceDateYmd: '2026-11-01',
    });

    const oneTransfer = journeys.find((j) => j.transferCount === 1);
    expect(oneTransfer).toBeDefined();
    expect(oneTransfer?.transferStation?.id).toBe('stn_circle_neoplan');
    expect(oneTransfer?.totalFarePesewas).toBe(1500);
    expect(oneTransfer?.legs).toHaveLength(2);
  });

  it('flags CONFLICTING when pending community fare report differs from official fare, and STALE past 45 days', () => {
    const seed = createTrotroSeed();

    // Kasoa -> Kaneshie has official 1200p and pending_review 1300p community report -> CONFLICTING
    const kasoaFreshness = evaluateFareFreshness({
      verifiedAtIso: '2026-10-24T10:00:00.000Z',
      officialPesewas: 1200,
      routeFareReports: seed.fareReports.filter((r) => r.routeId === 'rte_kasoa_kaneshie'),
      referenceDateYmd: '2026-11-01',
    });
    expect(kasoaFreshness.confidence).toBe('CONFLICTING');
    expect(kasoaFreshness.conflictingReportedPesewas).toBe(1300);

    // 37 -> Spintex verified 2026-09-01 vs 2026-11-01 (61 days) -> STALE
    const spintexFreshness = evaluateFareFreshness({
      verifiedAtIso: '2026-09-01T08:00:00.000Z',
      officialPesewas: 950,
      routeFareReports: [],
      referenceDateYmd: '2026-11-01',
    });
    expect(spintexFreshness.confidence).toBe('STALE');
    expect(spintexFreshness.ageDays).toBeGreaterThan(45);
  });
});
