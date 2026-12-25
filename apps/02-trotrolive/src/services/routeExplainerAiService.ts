import { formatGHS, isGeminiProxyConfigured, requestGeminiProxy } from '@ghana-apps/core';
import type { DiscoveredJourney } from '../domain/routeGraph';

export interface RouteExplanationResult {
  provider: 'deterministic-fallback' | 'mock-gemini-preview' | 'cloud-run-gemini-proxy';
  summary: string;
  disclaimer: string;
}

/**
 * Off-by-default Gemini route wording service interface.
 * Strictly reads an already-computed DiscoveredJourney; NEVER invents routes, stops, or fares.
 */
export function explainComputedJourney(
  journey: DiscoveredJourney,
  aiEnabledByAdmin = false
): RouteExplanationResult {
  const envEnabled = import.meta.env.VITE_ENABLE_AI === 'true';
  const totalFormatted = formatGHS(journey.totalFarePesewas);

  if (!envEnabled || !aiEnabledByAdmin) {
    return {
      provider: 'deterministic-fallback',
      summary: journey.instructions.join(' '),
      disclaimer:
        'AI wording is OFF by default on Spark free plan. Showing deterministic commuter instructions computed from stored route data.',
    };
  }

  const leg1 = journey.legs[0];
  if (journey.transferCount === 0) {
    return {
      provider: 'mock-gemini-preview',
      summary: `[Mock Gemini Wording Preview — Computed Data Only]: Head to ${leg1.boardStation.name} near ${leg1.boardStation.landmark} and board the "${leg1.route.mateCallOut}" trotro (${leg1.route.unionName}). Tell the mate you are alighting at ${leg1.alightStation.name}. Keep ${totalFormatted} ready for your fare.`,
      disclaimer:
        'Mock provider active (no Gemini API key in frontend code). All stations and fares come strictly from the deterministic route engine.',
    };
  }

  const leg2 = journey.legs[1];
  return {
    provider: 'mock-gemini-preview',
    summary: `[Mock Gemini Wording Preview — Computed Data Only]: Start at ${leg1.boardStation.name} (${leg1.boardStation.landmark}) and take a "${leg1.route.mateCallOut}" car (${formatGHS(leg1.farePesewas)}) to ${journey.transferStation?.name}. From there, cross to the "${leg2.route.mateCallOut}" bay (${formatGHS(leg2.farePesewas)}) to reach ${leg2.alightStation.name}. Total estimated fare across both trotros is ${totalFormatted}.`,
    disclaimer:
      'Mock provider active (no Gemini API key in frontend code). All stations and fares come strictly from the deterministic route engine.',
  };
}

export async function explainComputedJourneyWithProxy(
  journey: DiscoveredJourney,
  aiEnabledByAdmin = false,
): Promise<RouteExplanationResult> {
  const fallback = explainComputedJourney(journey, aiEnabledByAdmin);
  if (!aiEnabledByAdmin || !isGeminiProxyConfigured()) {
    return fallback;
  }

  const response = await requestGeminiProxy({
    appId: '02-trotrolive',
    task: 'explain-route',
    prompt:
      'Rewrite these computed Ghana trotro transfer directions clearly without adding or changing any station or fare.',
    groundedData: {
      totalFare: formatGHS(journey.totalFarePesewas),
      transferStation: journey.transferStation?.name ?? null,
      legs: journey.legs.map((leg) => ({
        board: leg.boardStation.name,
        alight: leg.alightStation.name,
        mateCallOut: leg.route.mateCallOut,
        fare: formatGHS(leg.farePesewas),
      })),
    },
  });

  if (!response) {
    return fallback;
  }

  return {
    provider: 'cloud-run-gemini-proxy',
    summary: response.text,
    disclaimer: response.disclaimer,
  };
}
