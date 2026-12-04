import { OfficialUpdate, OutageCluster, UtilityReport, UtilityType } from '../types';

/** ADR-001: grid cell size in degrees (~1.1 km in Ghana). */
export const CELL_SIZE_DEGREES = 0.01;
/** ADR-001: a report is active for 3 hours. */
export const CLUSTER_WINDOW_MINUTES = 180;
/** ADR-003: one report per user, utility and cell per 30-minute bucket. */
export const REPORT_BUCKET_MINUTES = 30;
/** Distinct reporters needed before we call it a likely outage. */
export const MIN_DISTINCT_REPORTERS = 2;

export const UTILITY_LABELS: Record<UtilityType, string> = {
  electricity: 'Electricity (ECG / NEDCo)',
  water: 'Water (Ghana Water)',
  mobile_network: 'Mobile network'
};

export function computeCellId(lat: number, lng: number): string {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    throw new Error('Invalid coordinates.');
  }
  // Integer arithmetic on scaled values avoids float edge cases like 5.67/0.01 = 566.9999.
  const latIdx = Math.floor(Math.round(lat * 1e6) / Math.round(CELL_SIZE_DEGREES * 1e6));
  const lngIdx = Math.floor(Math.round(lng * 1e6) / Math.round(CELL_SIZE_DEGREES * 1e6));
  return `${latIdx}:${lngIdx}`;
}

export function clusterKeyFor(utilityType: UtilityType, cellId: string): string {
  return `${utilityType}__${cellId}`;
}

export function reportBucket(isoTime: string): number {
  const ms = Date.parse(isoTime);
  if (Number.isNaN(ms)) throw new Error('Invalid report time.');
  return Math.floor(ms / 60_000 / REPORT_BUCKET_MINUTES);
}

export function deterministicReportId(uid: string, utilityType: UtilityType, cellId: string, isoTime: string): string {
  return `${uid}_${utilityType}_${cellId}_${reportBucket(isoTime)}`;
}

export function isWithinWindow(isoTime: string, nowMs: number, windowMinutes = CLUSTER_WINDOW_MINUTES): boolean {
  const ms = Date.parse(isoTime);
  if (Number.isNaN(ms)) return false;
  const age = nowMs - ms;
  return age >= 0 && age <= windowMinutes * 60_000;
}

function distinctCount(reports: UtilityReport[]): number {
  return new Set(reports.map((r) => r.reporterUid)).size;
}

export function minutesAgo(isoTime: string, nowMs: number): number {
  return Math.max(0, Math.floor((nowMs - Date.parse(isoTime)) / 60_000));
}

/**
 * Deterministic clustering (ADR-001). Pure function of (reports, verified updates, now).
 * Pending or rejected provider updates are ignored; only `verified` updates affect status.
 */
export function buildOutageClusters(
  reports: UtilityReport[],
  officialUpdates: OfficialUpdate[],
  nowMs: number
): OutageCluster[] {
  const active = reports.filter((r) => r.status === 'active' && isWithinWindow(r.reportedAt, nowMs));
  const verified = officialUpdates.filter((u) => u.verificationStatus === 'verified');

  const groups = new Map<string, UtilityReport[]>();
  for (const r of active) {
    const key = clusterKeyFor(r.utilityType, r.cellId);
    const list = groups.get(key) ?? [];
    list.push(r);
    groups.set(key, list);
  }

  const clusters: OutageCluster[] = [];
  for (const [clusterKey, list] of groups) {
    const outageReports = list.filter((r) => r.kind === 'outage').sort((a, b) => a.reportedAt.localeCompare(b.reportedAt));
    if (outageReports.length === 0) continue; // restored-only reports never create a cluster on their own
    const { utilityType, cellId } = outageReports[0];
    const latestOutageAt = outageReports[outageReports.length - 1].reportedAt;
    const restoredReports = list
      .filter((r) => r.kind === 'restored' && r.reportedAt > latestOutageAt)
      .sort((a, b) => a.reportedAt.localeCompare(b.reportedAt));

    const outageReporterCount = distinctCount(outageReports);
    const restoredReporterCount = distinctCount(restoredReports);

    const matchingUpdates = verified
      .filter((u) => u.utilityType === utilityType && u.cellIds.includes(cellId))
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    const latestUpdate = matchingUpdates[0];

    let status: OutageCluster['status'];
    if (latestUpdate?.kind === 'restored' && latestUpdate.publishedAt >= latestOutageAt) {
      status = 'provider_restored';
    } else if (
      restoredReporterCount >= MIN_DISTINCT_REPORTERS ||
      (restoredReporterCount > 0 && restoredReporterCount >= outageReporterCount)
    ) {
      status = 'likely_restored';
    } else if (latestUpdate && latestUpdate.kind !== 'restored') {
      status = 'provider_confirmed';
    } else if (outageReporterCount >= MIN_DISTINCT_REPORTERS) {
      status = 'likely_outage';
    } else {
      status = 'single_report';
    }

    clusters.push({
      clusterKey,
      utilityType,
      cellId,
      areaName: outageReports[outageReports.length - 1].areaName,
      outageReporterCount,
      restoredReporterCount,
      outageReports,
      restoredReports,
      firstReportedAt: outageReports[0].reportedAt,
      latestOutageAt,
      status,
      verifiedUpdates: matchingUpdates
    });
  }

  const rank: Record<OutageCluster['status'], number> = {
    provider_confirmed: 0,
    likely_outage: 1,
    single_report: 2,
    likely_restored: 3,
    provider_restored: 4
  };
  return clusters.sort(
    (a, b) => rank[a.status] - rank[b.status] || b.outageReporterCount - a.outageReporterCount || b.latestOutageAt.localeCompare(a.latestOutageAt)
  );
}

export const STATUS_LABELS: Record<OutageCluster['status'], string> = {
  single_report: 'Single community report',
  likely_outage: 'Likely outage (community)',
  likely_restored: 'Likely restored (community)',
  provider_confirmed: 'Provider-confirmed outage',
  provider_restored: 'Provider-confirmed restored'
};

export function isProviderStatus(status: OutageCluster['status']): boolean {
  return status === 'provider_confirmed' || status === 'provider_restored';
}
