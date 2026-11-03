import type {
  QueueConfidence,
  QueueLevel,
  QueueReportRecord,
  WeightedQueueEstimate,
} from '../types';

export const HALF_LIFE_MINUTES = 45;
export const MAX_ACTIVE_AGE_MINUTES = 180;
export const COOLDOWN_MINUTES = 30;
export const COOLDOWN_WINDOW_MS = COOLDOWN_MINUTES * 60_000;

export function computeCooldownBucket(epochMs: number): number {
  return Math.floor(epochMs / COOLDOWN_WINDOW_MS);
}

export function buildCooldownReportId(
  reporterUid: string,
  locationId: string,
  epochMs: number,
): { id: string; cooldownBucket: number } {
  const cooldownBucket = computeCooldownBucket(epochMs);
  return {
    id: `${reporterUid}_${locationId}_${cooldownBucket}`,
    cooldownBucket,
  };
}

export function getRemainingCooldownMinutes(
  reports: Pick<QueueReportRecord, 'reporterUid' | 'locationId' | 'createdAt'>[],
  reporterUid: string,
  locationId: string,
  nowMs: number,
): number {
  let latestMs = -Infinity;
  for (const r of reports) {
    if (r.reporterUid === reporterUid && r.locationId === locationId) {
      const ts = Date.parse(r.createdAt);
      if (!Number.isNaN(ts) && ts > latestMs) {
        latestMs = ts;
      }
    }
  }
  if (latestMs === -Infinity) return 0;
  const elapsedMin = (nowMs - latestMs) / 60_000;
  if (elapsedMin >= COOLDOWN_MINUTES) return 0;
  return Math.max(1, Math.ceil(COOLDOWN_MINUTES - elapsedMin));
}

export function waitMinutesToQueueLevel(minutes: number): QueueLevel {
  if (minutes <= 20) return 'LIGHT';
  if (minutes <= 50) return 'MODERATE';
  if (minutes <= 105) return 'BUSY';
  return 'VERY_LONG';
}

/**
 * Transparent statistical weighting formula (documented in docs/DECISIONS.md):
 * w_i = 0.5 ^ (ageMinutes / 45) for active reports <= 180 minutes old.
 */
export function computeWeightedQueueEstimate(
  locationId: string,
  reports: QueueReportRecord[],
  nowMs: number,
): WeightedQueueEstimate {
  const active = reports
    .filter(
      (r) =>
        r.locationId === locationId &&
        r.moderationStatus === 'ACTIVE' &&
        Number.isInteger(r.observedWaitMinutes) &&
        r.observedWaitMinutes >= 0 &&
        r.observedWaitMinutes <= 480,
    )
    .map((r) => {
      const ts = Date.parse(r.createdAt);
      const ageMinutes = Number.isNaN(ts)
        ? Number.POSITIVE_INFINITY
        : Math.max(0, (nowMs - ts) / 60_000);
      return { report: r, ageMinutes };
    })
    .filter((item) => item.ageMinutes <= MAX_ACTIVE_AGE_MINUTES);

  if (active.length === 0) {
    return {
      locationId,
      estimatedWaitMinutes: null,
      derivedQueueLevel: null,
      activeReportCount: 0,
      effectiveWeightSum: 0,
      freshestReportAgeMinutes: null,
      recentSpreadMinutes: 0,
      confidence: 'NO_RECENT_DATA',
      isUnofficialCommunityEstimate: true,
    };
  }

  let weightedMinutesNumerator = 0;
  let weightSum = 0;
  let freshestAge = Number.POSITIVE_INFINITY;

  for (const { report, ageMinutes } of active) {
    const weight = Math.pow(0.5, ageMinutes / HALF_LIFE_MINUTES);
    weightedMinutesNumerator += weight * report.observedWaitMinutes;
    weightSum += weight;
    if (ageMinutes < freshestAge) {
      freshestAge = ageMinutes;
    }
  }

  const estimatedWaitMinutes = Math.round(weightedMinutesNumerator / weightSum);
  const lastHourWaits = active
    .filter((x) => x.ageMinutes <= 60)
    .map((x) => x.report.observedWaitMinutes);

  const recentSpreadMinutes =
    lastHourWaits.length >= 2
      ? Math.max(...lastHourWaits) - Math.min(...lastHourWaits)
      : 0;

  let confidence: QueueConfidence;
  if (recentSpreadMinutes >= 60) {
    confidence = 'CONFLICTING';
  } else if (active.length >= 3 && weightSum >= 1.8 && freshestAge <= 30) {
    confidence = 'HIGH';
  } else if (active.length >= 2 || freshestAge <= 30) {
    confidence = 'MEDIUM';
  } else {
    confidence = 'LOW';
  }

  return {
    locationId,
    estimatedWaitMinutes,
    derivedQueueLevel: waitMinutesToQueueLevel(estimatedWaitMinutes),
    activeReportCount: active.length,
    effectiveWeightSum: Math.round(weightSum * 100) / 100,
    freshestReportAgeMinutes: Math.round(freshestAge),
    recentSpreadMinutes,
    confidence,
    isUnofficialCommunityEstimate: true,
  };
}
