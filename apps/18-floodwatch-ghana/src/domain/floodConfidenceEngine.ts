import {
  ConfidenceFreshness,
  EvaluatedFloodReport,
  FloodConfirmation,
  FloodReport,
  FloodRoad,
  OfficialFloodUpdate,
  RoadPassability,
  SeverityLevel
} from '../types';

export const SEVERITY_LABELS: Record<SeverityLevel, string> = {
  ankle_deep: 'Ankle-deep (Caution)',
  knee_deep: 'Knee-deep (Small cars avoid)',
  waist_deep: 'Waist-deep (Dangerous)',
  flash_surge: 'Flash flood / Fast current'
};

export function evaluateFloodReportConfidence(
  report: FloodReport,
  confirmations: FloodConfirmation[],
  nowMs: number
): EvaluatedFloodReport {
  const reportedMs = Date.parse(report.reportedAt);
  const ageHours = Number.isNaN(reportedMs) ? 999 : Math.max(0, (nowMs - reportedMs) / 3_600_000);

  const scoped = confirmations.filter((c) => c.reportId === report.id);
  const stillFloodedCount = scoped.filter((c) => c.kind === 'still_flooded').length;
  const waterRecededCount = scoped.filter((c) => c.kind === 'water_receded').length;

  const baseDecay = 100 * Math.pow(0.5, ageHours / 3);
  const supportBoost = Math.min(40, stillFloodedCount * 15);
  const recededPenalty = Math.min(60, waterRecededCount * 25);
  const confidenceScore = Math.max(0, Math.min(100, Math.round(baseDecay + supportBoost - recededPenalty)));

  let freshness: ConfidenceFreshness;
  if (waterRecededCount > stillFloodedCount && waterRecededCount >= 1) {
    freshness = 'RECEDED';
  } else if (ageHours <= 2) {
    freshness = 'FRESH';
  } else if (ageHours <= 6) {
    freshness = 'DECAYING';
  } else {
    freshness = 'STALE';
  }

  return {
    report,
    ageHours: Math.round(ageHours * 10) / 10,
    freshness,
    confidenceScore,
    stillFloodedCount,
    waterRecededCount,
    communitySupported: stillFloodedCount >= 1
  };
}

export function evaluateRoadPassability(
  road: FloodRoad,
  evaluatedReports: EvaluatedFloodReport[],
  officialUpdates: OfficialFloodUpdate[]
): RoadPassability {
  const verifiedUpdate = officialUpdates.find(
    (u) => u.roadId === road.id && u.verificationStatus === 'verified'
  );
  if (verifiedUpdate?.passabilityOverride === 'CLOSED') return 'AUTHORITY_CLOSED';

  const activeForRoad = evaluatedReports.filter(
    (e) => e.report.roadId === road.id && e.report.moderationStatus === 'active' && e.freshness !== 'RECEDED'
  );
  const severeFresh = activeForRoad.find(
    (e) =>
      (e.report.severity === 'waist_deep' || e.report.severity === 'flash_surge') &&
      e.confidenceScore >= 55 &&
      e.ageHours <= 6
  );
  if (severeFresh) return 'LIKELY_IMPASSABLE';

  const moderateFresh = activeForRoad.find((e) => e.confidenceScore >= 35 && e.ageHours <= 6);
  if (moderateFresh) return 'CAUTION';

  return 'PASSABLE';
}

export function isValidSafeHttpsUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  return /^https:\/\/[a-zA-Z0-9.-]+/.test(trimmed);
}
