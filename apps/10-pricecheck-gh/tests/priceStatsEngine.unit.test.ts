import { describe, expect, it } from 'vitest';
import {
  calculateShoppingBasketEstimate,
  computeVariantPriceSummary
} from '../src/domain/priceStatsEngine';
import { PriceObservation } from '../src/types';

describe('PriceCheck GH — Deterministic Price Stats & Outlier Engine', () => {
  const mkPrice = (
    id: string,
    pesewas: number,
    date: string,
    locationName = 'Makola Central Market'
  ): PriceObservation => ({
    id,
    productId: 'prod-1',
    variantId: 'var-1',
    locationId: 'loc-1',
    locationName,
    submitterUid: 'u-1',
    submitterRole: 'contributor',
    sourceType: 'community',
    pricePesewas: pesewas,
    observedDate: date,
    observedAt: `${date}T10:00:00.000Z`,
    status: 'active'
  });

  it('flags extreme statistical outliers when n >= 3 and excludes them from headline median while preserving them in annotatedObservations', () => {
    const observations = [
      mkPrice('p1', 12_500, '2026-11-01'),
      mkPrice('p2', 12_800, '2026-11-02'),
      mkPrice('p3', 13_400, '2026-11-03'),
      mkPrice('p4-typo', 45_000, '2026-11-03') // extreme typo
    ];

    const summary = computeVariantPriceSummary('var-1', observations, '2026-11-03');
    expect(summary.totalSampleSize).toBe(4);
    expect(summary.cleanSampleSize).toBe(3);
    expect(summary.outlierCount).toBe(1);
    expect(summary.medianPesewas).toBe(12_800);
    expect(summary.earliestDate).toBe('2026-11-01');
    expect(summary.latestDate).toBe('2026-11-03');
    expect(summary.freshness).toBe('fresh');
    expect(summary.annotatedObservations.find((a) => a.id === 'p4-typo')?.isStatisticalOutlier).toBe(
      true
    );
  });

  it('never displays a single price as an unexplained market truth when n = 1', () => {
    const single = [mkPrice('only-1', 10_800, '2026-11-02', 'Takoradi Market Circle')];
    const summary = computeVariantPriceSummary('var-1', single, '2026-11-03');
    expect(summary.totalSampleSize).toBe(1);
    expect(summary.contextBanner).toMatch(/Single submission \(n=1, unconfirmed range\)/);
    expect(summary.contextBanner).toMatch(/2026-11-02/);
    expect(summary.contextBanner).toMatch(/Takoradi Market Circle/);
  });

  it('calculates shopping basket median, low, and high estimates accurately in integer pesewas', () => {
    const s1 = computeVariantPriceSummary(
      'var-1',
      [mkPrice('a', 4_000, '2026-11-01'), mkPrice('b', 4_400, '2026-11-02')],
      '2026-11-03'
    );
    const basket = calculateShoppingBasketEstimate(
      [
        { variantId: 'var-1', quantity: 3 },
        { variantId: 'var-missing', quantity: 1 }
      ],
      { 'var-1': s1 }
    );
    expect(basket.totalMedianPesewas).toBe(12_600); // 4200 * 3
    expect(basket.totalLowestPesewas).toBe(12_000); // 4000 * 3
    expect(basket.totalHighestPesewas).toBe(13_200); // 4400 * 3
    expect(basket.itemsWithData).toBe(1);
    expect(basket.itemsMissingData).toBe(1);
  });
});
