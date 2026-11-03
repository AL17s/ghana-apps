import type {
  DisplayStockStatus,
  EvaluatedStockFreshness,
  ReportedStockStatus,
} from '../types';

export const FRESHNESS_WINDOW_HOURS = 48;

/**
 * Mandatory MedFind Ghana Rule:
 * Show 'in stock' ONLY when reportedStatus === 'IN_STOCK' AND ageHours <= 48.
 * Any older 'IN_STOCK' report degrades automatically to 'unconfirmed'.
 */
export function evaluateStockFreshness(
  reportedStatus: ReportedStockStatus,
  lastReportedAtIso: string,
  nowMs: number,
): EvaluatedStockFreshness {
  const ts = Date.parse(lastReportedAtIso);
  if (Number.isNaN(ts)) {
    return {
      displayStatus: 'unconfirmed',
      ageHours: Number.POSITIVE_INFINITY,
      isWithinFreshnessWindow: false,
    };
  }

  const ageHours = Math.max(0, (nowMs - ts) / 3_600_000);
  const roundedHours = Math.round(ageHours * 10) / 10;

  if (reportedStatus === 'OUT_OF_STOCK') {
    return {
      displayStatus: 'out of stock',
      ageHours: roundedHours,
      isWithinFreshnessWindow: ageHours <= FRESHNESS_WINDOW_HOURS,
    };
  }

  const isFresh = ageHours <= FRESHNESS_WINDOW_HOURS;
  const displayStatus: DisplayStockStatus = isFresh ? 'in stock' : 'unconfirmed';

  return {
    displayStatus,
    ageHours: roundedHours,
    isWithinFreshnessWindow: isFresh,
  };
}
