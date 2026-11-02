import { daysOverdue, formatGHS, sumPesewas } from '@ghana-apps/core';
import type {
  FareRecord,
  FareReportRecord,
  FreshnessConfidence,
  RouteConditionReport,
  RouteStopRecord,
  StationRecord,
  TrotroRouteRecord,
} from '../types';

export interface JourneyLeg {
  route: TrotroRouteRecord;
  boardStation: StationRecord;
  alightStation: StationRecord;
  intermediateStops: RouteStopRecord[];
  farePesewas: number;
  fareEffectiveFrom: string;
  fareVerifiedAt: string;
  legConfidence: FreshnessConfidence;
  conflictingReportedPesewas: number | null;
  activeConditions: RouteConditionReport[];
}

export interface DiscoveredJourney {
  id: string;
  transferCount: 0 | 1;
  legs: JourneyLeg[];
  originStation: StationRecord;
  transferStation: StationRecord | null;
  destinationStation: StationRecord;
  totalFarePesewas: number;
  totalEstimatedMinutes: number;
  overallConfidence: FreshnessConfidence;
  instructions: string[];
}

const CONFIDENCE_RANK: Record<FreshnessConfidence, number> = {
  HIGH: 3,
  MEDIUM: 2,
  CONFLICTING: 1,
  STALE: 0,
};

export function evaluateFareFreshness(params: {
  verifiedAtIso: string;
  officialPesewas: number;
  routeFareReports: readonly FareReportRecord[];
  referenceDateYmd: string;
}): {
  confidence: FreshnessConfidence;
  ageDays: number;
  conflictingReportedPesewas: number | null;
} {
  const verifiedYmd = params.verifiedAtIso.slice(0, 10);
  const ageDays = Math.max(0, daysOverdue(verifiedYmd, params.referenceDateYmd));

  const conflicting = params.routeFareReports.find(
    (r) =>
      r.status === 'pending_review' &&
      r.reportedPesewas > 0 &&
      r.reportedPesewas !== params.officialPesewas
  );

  if (conflicting) {
    return {
      confidence: 'CONFLICTING',
      ageDays,
      conflictingReportedPesewas: conflicting.reportedPesewas,
    };
  }

  if (ageDays <= 14) {
    return { confidence: 'HIGH', ageDays, conflictingReportedPesewas: null };
  }
  if (ageDays <= 45) {
    return { confidence: 'MEDIUM', ageDays, conflictingReportedPesewas: null };
  }
  return { confidence: 'STALE', ageDays, conflictingReportedPesewas: null };
}

function worstConfidence(items: readonly FreshnessConfidence[]): FreshnessConfidence {
  let worst: FreshnessConfidence = 'HIGH';
  for (const c of items) {
    if (CONFIDENCE_RANK[c] < CONFIDENCE_RANK[worst]) {
      worst = c;
    }
  }
  return worst;
}

export function resolveActiveLegFare(
  routeId: string,
  boardStationId: string,
  alightStationId: string,
  fares: readonly FareRecord[]
): FareRecord | null {
  const activeRouteFares = fares
    .filter((f) => f.active && f.routeId === routeId && f.amountPesewas > 0)
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));

  const exact = activeRouteFares.find(
    (f) => f.originStationId === boardStationId && f.destinationStationId === alightStationId
  );
  if (exact) return exact;

  return activeRouteFares[0] ?? null;
}

function orderedRouteStops(
  route: TrotroRouteRecord,
  stops: readonly RouteStopRecord[]
): RouteStopRecord[] {
  return stops
    .filter((s) => s.routeId === route.id)
    .sort((a, b) => a.stopOrder - b.stopOrder);
}

function buildLegIfServed(params: {
  route: TrotroRouteRecord;
  boardId: string;
  alightId: string;
  stationById: Map<string, StationRecord>;
  stops: readonly RouteStopRecord[];
  fares: readonly FareRecord[];
  fareReports: readonly FareReportRecord[];
  routeReports: readonly RouteConditionReport[];
  referenceDateYmd: string;
}): JourneyLeg | null {
  if (!params.route.active || params.boardId === params.alightId) return null;

  const boardStation = params.stationById.get(params.boardId);
  const alightStation = params.stationById.get(params.alightId);
  if (!boardStation || !alightStation || !boardStation.active || !alightStation.active) {
    return null;
  }

  const routeStops = orderedRouteStops(params.route, params.stops);
  let boardIdx = routeStops.findIndex((s) => s.stationId === params.boardId);
  let alightIdx = routeStops.findIndex((s) => s.stationId === params.alightId);

  if (routeStops.length === 0) {
    if (
      params.route.originStationId === params.boardId &&
      params.route.destinationStationId === params.alightId
    ) {
      boardIdx = 0;
      alightIdx = 1;
    }
  }

  if (boardIdx < 0 || alightIdx <= boardIdx) {
    return null;
  }

  const fare = resolveActiveLegFare(
    params.route.id,
    params.boardId,
    params.alightId,
    params.fares
  );
  if (!fare) return null;

  const relevantReports = params.fareReports.filter((r) => r.routeId === params.route.id);
  const freshness = evaluateFareFreshness({
    verifiedAtIso: fare.verifiedAt || params.route.lastVerifiedAt,
    officialPesewas: fare.amountPesewas,
    routeFareReports: relevantReports,
    referenceDateYmd: params.referenceDateYmd,
  });

  const activeConditions = params.routeReports.filter(
    (rr) =>
      rr.routeId === params.route.id &&
      (rr.status === 'verified' || rr.status === 'pending_review')
  );

  const intermediateStops =
    routeStops.length > 0 ? routeStops.slice(boardIdx, alightIdx + 1) : [];

  return {
    route: params.route,
    boardStation,
    alightStation,
    intermediateStops,
    farePesewas: fare.amountPesewas,
    fareEffectiveFrom: fare.effectiveFrom,
    fareVerifiedAt: fare.verifiedAt,
    legConfidence: freshness.confidence,
    conflictingReportedPesewas: freshness.conflictingReportedPesewas,
    activeConditions,
  };
}

export function buildCommuterInstructions(
  legs: readonly JourneyLeg[],
  transferStation: StationRecord | null
): string[] {
  const steps: string[] = [];
  legs.forEach((leg, idx) => {
    const stepNum = idx + 1;
    steps.push(
      `Leg ${stepNum}: Board at ${leg.boardStation.name} (${leg.boardStation.landmark}). Listen for mate call-out "${leg.route.mateCallOut}" (${leg.route.unionName}, est. fare ${formatGHS(leg.farePesewas)}).`
    );
    if (idx === 0 && transferStation && legs.length === 2) {
      steps.push(
        `Transfer: Alight at ${transferStation.name} (${transferStation.landmark}) and walk to the connecting loading bay.`
      );
    } else {
      steps.push(
        `Arrive: Alight at ${leg.alightStation.name} (${leg.alightStation.landmark}).`
      );
    }
  });
  return steps;
}

export function discoverTrotroJourneys(params: {
  originStationId: string;
  destinationStationId: string;
  stations: readonly StationRecord[];
  routes: readonly TrotroRouteRecord[];
  stops: readonly RouteStopRecord[];
  fares: readonly FareRecord[];
  fareReports: readonly FareReportRecord[];
  routeReports: readonly RouteConditionReport[];
  referenceDateYmd: string;
  sortBy?: 'FEWEST_TRANSFERS' | 'LOWEST_FARE';
}): DiscoveredJourney[] {
  if (
    !params.originStationId ||
    !params.destinationStationId ||
    params.originStationId === params.destinationStationId
  ) {
    return [];
  }

  const stationById = new Map<string, StationRecord>();
  for (const s of params.stations) {
    if (s.active && s.covered) {
      stationById.set(s.id, s);
    }
  }

  const origin = stationById.get(params.originStationId);
  const destination = stationById.get(params.destinationStationId);
  if (!origin || !destination) return [];

  const journeys: DiscoveredJourney[] = [];

  for (const route of params.routes) {
    const leg = buildLegIfServed({
      route,
      boardId: origin.id,
      alightId: destination.id,
      stationById,
      stops: params.stops,
      fares: params.fares,
      fareReports: params.fareReports,
      routeReports: params.routeReports,
      referenceDateYmd: params.referenceDateYmd,
    });
    if (leg) {
      journeys.push({
        id: `direct_${route.id}_${origin.id}_${destination.id}`,
        transferCount: 0,
        legs: [leg],
        originStation: origin,
        transferStation: null,
        destinationStation: destination,
        totalFarePesewas: leg.farePesewas,
        totalEstimatedMinutes: route.estimatedMinutes,
        overallConfidence: leg.legConfidence,
        instructions: buildCommuterInstructions([leg], null),
      });
    }
  }

  for (const transferCandidate of stationById.values()) {
    if (
      transferCandidate.id === origin.id ||
      transferCandidate.id === destination.id
    ) {
      continue;
    }

    for (const firstRoute of params.routes) {
      const leg1 = buildLegIfServed({
        route: firstRoute,
        boardId: origin.id,
        alightId: transferCandidate.id,
        stationById,
        stops: params.stops,
        fares: params.fares,
        fareReports: params.fareReports,
        routeReports: params.routeReports,
        referenceDateYmd: params.referenceDateYmd,
      });
      if (!leg1) continue;

      for (const secondRoute of params.routes) {
        if (secondRoute.id === firstRoute.id) continue;
        const leg2 = buildLegIfServed({
          route: secondRoute,
          boardId: transferCandidate.id,
          alightId: destination.id,
          stationById,
          stops: params.stops,
          fares: params.fares,
          fareReports: params.fareReports,
          routeReports: params.routeReports,
          referenceDateYmd: params.referenceDateYmd,
        });
        if (!leg2) continue;

        const totalFarePesewas = sumPesewas([leg1.farePesewas, leg2.farePesewas]);
        const transferBufferMins = 8;
        journeys.push({
          id: `xfer_${firstRoute.id}_${transferCandidate.id}_${secondRoute.id}`,
          transferCount: 1,
          legs: [leg1, leg2],
          originStation: origin,
          transferStation: transferCandidate,
          destinationStation: destination,
          totalFarePesewas,
          totalEstimatedMinutes:
            firstRoute.estimatedMinutes + secondRoute.estimatedMinutes + transferBufferMins,
          overallConfidence: worstConfidence([leg1.legConfidence, leg2.legConfidence]),
          instructions: buildCommuterInstructions([leg1, leg2], transferCandidate),
        });
      }
    }
  }

  const sortMode = params.sortBy ?? 'FEWEST_TRANSFERS';
  journeys.sort((a, b) => {
    if (sortMode === 'LOWEST_FARE') {
      if (a.totalFarePesewas !== b.totalFarePesewas) {
        return a.totalFarePesewas - b.totalFarePesewas;
      }
      return a.transferCount - b.transferCount;
    }
    if (a.transferCount !== b.transferCount) {
      return a.transferCount - b.transferCount;
    }
    return a.totalFarePesewas - b.totalFarePesewas;
  });

  return journeys;
}
