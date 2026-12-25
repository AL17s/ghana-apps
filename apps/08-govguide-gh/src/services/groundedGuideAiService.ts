import { isGeminiProxyConfigured, requestGeminiProxy } from '@ghana-apps/core';
import { formatVerifiedStatutoryFee } from '../domain/govGuideEngine';
import type { PublicServiceGuide, ServiceFeeTier, ServiceOfficeRecord } from '../types';

export interface GroundedAnswerResult {
  refusedOutsideKnowledgeBase: boolean;
  matchedServiceId: string | null;
  answerText: string;
  sourceCitation: string;
  lastVerifiedDate: string;
}

export function isGovGuideAiEnabled(): boolean {
  return import.meta.env.VITE_ENABLE_AI === 'true';
}

const STOP_WORDS = new Set([
  'how',
  'do',
  'i',
  'get',
  'apply',
  'for',
  'a',
  'an',
  'the',
  'in',
  'ghana',
  'what',
  'is',
  'are',
  'fee',
  'fees',
  'cost',
  'requirements',
  'where',
  'office',
  'to',
  'my',
]);

/**
 * Grounded Civic Retrieval Q&A Assistant:
 * Answers strictly from PUBLISHED + VERIFIED service records in the approved knowledge base.
 * Explicitly refuses to fabricate any fee, requirement, or office outside the approved KB.
 */
export function answerFromApprovedKnowledgeBase(
  question: string,
  services: PublicServiceGuide[],
  fees: ServiceFeeTier[],
  offices: ServiceOfficeRecord[],
): GroundedAnswerResult {
  const approvedServices = services.filter(
    (s) => s.isPublished && s.verificationStatus === 'VERIFIED',
  );

  const tokens = question
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !STOP_WORDS.has(t));

  // Hard refusal for unofficial/bribe/unapproved queries or empty tokens
  const lowerQ = question.toLowerCase();
  if (
    tokens.length === 0 ||
    lowerQ.includes('goro') ||
    lowerQ.includes('bribe') ||
    lowerQ.includes('backdoor')
  ) {
    return {
      refusedOutsideKnowledgeBase: true,
      matchedServiceId: null,
      answerText:
        'not yet verified — GovGuide GH refuses to fabricate or provide unofficial fees, middleman shortcuts, or information outside the approved official knowledge base.',
      sourceCitation: 'not yet verified',
      lastVerifiedDate: 'not yet verified',
    };
  }

  let bestService: PublicServiceGuide | null = null;
  let bestScore = 0;

  for (const svc of approvedServices) {
    const haystack = `${svc.title} ${svc.agencyName} ${svc.summary}`.toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (haystack.includes(tok)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestService = svc;
    }
  }

  if (!bestService || bestScore === 0) {
    return {
      refusedOutsideKnowledgeBase: true,
      matchedServiceId: null,
      answerText:
        'not yet verified — This topic is not in GovGuide GH’s approved verified knowledge base. We refuse to guess or invent fees, requirements, or office addresses.',
      sourceCitation: 'not yet verified',
      lastVerifiedDate: 'not yet verified',
    };
  }

  const svcFees = fees.filter((f) => f.serviceId === bestService!.id);
  const feeSummary =
    svcFees.length > 0
      ? svcFees
          .map((f) => `${f.tierLabel}: ${formatVerifiedStatutoryFee(f)}`)
          .join('; ')
      : 'not yet verified';

  const svcOffices = offices.filter(
    (o) => o.serviceId === bestService!.id && o.isOfficeVerified,
  );
  const officeSummary =
    svcOffices.length > 0
      ? svcOffices.map((o) => `${o.officeName} (${o.city})`).join(', ')
      : 'not yet verified';

  return {
    refusedOutsideKnowledgeBase: false,
    matchedServiceId: bestService.id,
    answerText: `Verified Guide: ${bestService.title} (${bestService.agencyName}). Requirements: ${bestService.requirements.join('; ')}. Statutory Fees: ${feeSummary}. Verified Offices: ${officeSummary}. Official Portal: ${bestService.officialPortalUrl}`,
    sourceCitation: bestService.sourceCitation,
    lastVerifiedDate: bestService.lastVerifiedDate,
  };
}

export async function answerFromApprovedKnowledgeBaseWithProxy(
  ...args: Parameters<typeof answerFromApprovedKnowledgeBase>
): Promise<GroundedAnswerResult & { viaProxy?: boolean }> {
  const fallback = answerFromApprovedKnowledgeBase(...args);
  if (
    fallback.refusedOutsideKnowledgeBase ||
    !isGovGuideAiEnabled() ||
    !isGeminiProxyConfigured()
  ) {
    return fallback;
  }

  const response = await requestGeminiProxy({
    appId: '08-govguide-gh',
    task: 'answer-grounded-guide',
    prompt:
      'Summarize only the verified Ghana government procedure, statutory fees, and official offices provided without adding unverified fees or shortcuts.',
    groundedData: {
      matchedServiceId: fallback.matchedServiceId,
      verifiedGuide: fallback.answerText,
      sourceCitation: fallback.sourceCitation,
      lastVerifiedDate: fallback.lastVerifiedDate,
    },
  });

  if (!response) {
    return fallback;
  }

  return {
    ...fallback,
    answerText: response.text,
    viaProxy: true,
  };
}
