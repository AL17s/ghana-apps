import { formatGHS, parseGHSToPesewas, sumPesewas } from '@ghana-apps/core';

/** Integer pesewas × whole-number quantity, with safe-integer guard. */
export function multiplyPesewas(pesewas: number, quantity: number): number {
  if (!Number.isInteger(pesewas) || !Number.isInteger(quantity)) {
    throw new Error('Pesewas and quantity must be integers.');
  }
  const total = pesewas * quantity;
  if (!Number.isSafeInteger(total)) throw new Error('Basket total exceeds safe integer range.');
  return total;
}

/** Returns integer pesewas or null instead of throwing on invalid user input. */
export function safeParseGHS(raw: string): number | null {
  try {
    return parseGHSToPesewas(raw);
  } catch {
    return null;
  }
}
import {
  AnnotatedPriceObservation,
  FreshnessLevel,
  PriceObservation,
  ShoppingListEntry,
  VariantPriceSummary
} from '../types';

function percentileSorted(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return Math.round(sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo));
}

export function computeMedianPesewas(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

export function evaluateFreshness(latestDate: string | null, todayAccraDateStr: string): FreshnessLevel {
  if (!latestDate) return 'no_data';
  const latestMs = Date.parse(`${latestDate}T00:00:00Z`);
  const todayMs = Date.parse(`${todayAccraDateStr}T00:00:00Z`);
  if (Number.isNaN(latestMs) || Number.isNaN(todayMs)) return 'stale';
  const days = Math.max(0, Math.floor((todayMs - latestMs) / 86_400_000));
  if (days <= 7) return 'fresh';
  if (days <= 21) return 'aging';
  return 'stale';
}

/**
 * Deterministic Outlier & Transparent Summary Engine (ADR-001 & ADR-002):
 * - Never presents a single unexplained price as "the price".
 * - Always exposes median, sample size, and observed date range.
 * - Flags statistical outliers when n >= 3 using 1.5x IQR combined with [0.45x, 1.85x] raw median sanity bounds,
 *   keeping outliers visible in `annotatedObservations` while computing clean headline stats.
 */
export function computeVariantPriceSummary(
  variantId: string,
  observations: PriceObservation[],
  todayAccraDateStr: string
): VariantPriceSummary {
  const active = observations
    .filter((o) => o.variantId === variantId && o.status !== 'archived' && o.pricePesewas > 0)
    .sort((a, b) => b.observedAt.localeCompare(a.observedAt));

  if (active.length === 0) {
    return {
      variantId,
      totalSampleSize: 0,
      cleanSampleSize: 0,
      outlierCount: 0,
      medianPesewas: null,
      averagePesewas: null,
      lowestPesewas: null,
      highestPesewas: null,
      earliestDate: null,
      latestDate: null,
      freshness: 'no_data',
      contextBanner: 'No verified or community price observations recorded yet (n = 0).',
      annotatedObservations: []
    };
  }

  const rawValuesSorted = active.map((o) => o.pricePesewas).sort((a, b) => a - b);
  const rawMedian = computeMedianPesewas(rawValuesSorted)!;
  const q1 = percentileSorted(rawValuesSorted, 0.25);
  const q3 = percentileSorted(rawValuesSorted, 0.75);
  const iqr = q3 - q1;

  const lowerFence =
    active.length >= 3
      ? iqr > 0
        ? Math.min(Math.round(q1 - 1.5 * iqr), Math.round(rawMedian * 0.45))
        : Math.round(rawMedian * 0.45)
      : 0;

  const upperFence =
    active.length >= 3
      ? iqr > 0
        ? Math.max(Math.round(q3 + 1.5 * iqr), Math.round(rawMedian * 1.85))
        : Math.round(rawMedian * 1.85)
      : Number.MAX_SAFE_INTEGER;

  const annotated: AnnotatedPriceObservation[] = active.map((obs) => {
    const isFlaggedByMod = obs.status === 'flagged';
    const outsideFence =
      active.length >= 3 && (obs.pricePesewas < lowerFence || obs.pricePesewas > upperFence);
    const isOutlier = isFlaggedByMod || outsideFence;
    let outlierReason: string | undefined;
    if (isFlaggedByMod) {
      outlierReason = 'Flagged for moderator review';
    } else if (outsideFence) {
      outlierReason = `Outside statistical fence (${formatGHS(lowerFence)} – ${formatGHS(upperFence)})`;
    }
    return {
      ...obs,
      isStatisticalOutlier: isOutlier,
      outlierReason
    };
  });

  const cleanObs = annotated.filter((a) => !a.isStatisticalOutlier);
  const effectivePool = cleanObs.length > 0 ? cleanObs : annotated;
  const poolPrices = effectivePool.map((o) => o.pricePesewas);

  const medianPesewas = computeMedianPesewas(poolPrices)!;
  const averagePesewas = Math.round(sumPesewas(poolPrices) / poolPrices.length);
  const lowestPesewas = Math.min(...poolPrices);
  const highestPesewas = Math.max(...poolPrices);

  const datesSorted = effectivePool.map((o) => o.observedDate).sort();
  const earliestDate = datesSorted[0];
  const latestDate = datesSorted[datesSorted.length - 1];
  const freshness = evaluateFreshness(latestDate, todayAccraDateStr);
  const outlierCount = annotated.length - cleanObs.length;

  const dateRangeLabel =
    earliestDate === latestDate ? `on ${latestDate}` : `${earliestDate} to ${latestDate}`;

  const contextBanner =
    active.length === 1
      ? `Single submission (n=1, unconfirmed range) observed ${dateRangeLabel} at ${active[0].locationName} (${active[0].sourceType.replace(/_/g, ' ')}). Submit another observation to establish a market range.`
      : `Median ${formatGHS(medianPesewas)} across n=${effectivePool.length} clean observation(s) (${dateRangeLabel})${
          outlierCount > 0 ? ` • ${outlierCount} outlier(s) flagged & shown separately` : ''
        }.`;

  return {
    variantId,
    totalSampleSize: active.length,
    cleanSampleSize: effectivePool.length,
    outlierCount,
    medianPesewas,
    averagePesewas,
    lowestPesewas,
    highestPesewas,
    earliestDate,
    latestDate,
    freshness,
    contextBanner,
    annotatedObservations: annotated
  };
}

export interface BasketEstimate {
  totalMedianPesewas: number;
  totalLowestPesewas: number;
  totalHighestPesewas: number;
  itemsWithData: number;
  itemsMissingData: number;
}

export function calculateShoppingBasketEstimate(
  entries: ShoppingListEntry[],
  summariesByVariantId: Record<string, VariantPriceSummary | undefined>
): BasketEstimate {
  const medians: number[] = [];
  const lows: number[] = [];
  const highs: number[] = [];
  let itemsWithData = 0;
  let itemsMissingData = 0;

  for (const item of entries) {
    if (item.quantity <= 0) continue;
    const summary = summariesByVariantId[item.variantId];
    if (!summary || summary.medianPesewas === null || summary.lowestPesewas === null || summary.highestPesewas === null) {
      itemsMissingData += 1;
      continue;
    }
    itemsWithData += 1;
    medians.push(multiplyPesewas(summary.medianPesewas, item.quantity));
    lows.push(multiplyPesewas(summary.lowestPesewas, item.quantity));
    highs.push(multiplyPesewas(summary.highestPesewas, item.quantity));
  }

  return {
    totalMedianPesewas: sumPesewas(medians),
    totalLowestPesewas: sumPesewas(lows),
    totalHighestPesewas: sumPesewas(highs),
    itemsWithData,
    itemsMissingData
  };
}
