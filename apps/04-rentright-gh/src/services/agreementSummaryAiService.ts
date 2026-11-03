import { formatGHS } from '@ghana-apps/core';
import type { ComputedRentCoverage, TenancyRecord } from '../types';

export interface AgreementSummaryResult {
  mode: 'DETERMINISTIC_FALLBACK' | 'AI_DISABLED';
  disclaimer: string;
  bullets: string[];
}

export function isAgreementAiEnabled(): boolean {
  return import.meta.env.VITE_ENABLE_AI === 'true';
}

/**
 * Plain-language informational summary of recorded tenancy terms.
 * Strictly off by default; never holds frontend API keys and never computes coverage math.
 */
export function generateInformationalAgreementSummary(
  tenancy: TenancyRecord,
  coverage: ComputedRentCoverage,
): AgreementSummaryResult {
  const disclaimer =
    'Informational summary only — NOT legal advice. Always refer to your signed written tenancy agreement and consult Ghana Rent Control or a qualified lawyer for legal interpretation.';

  const bullets: string[] = [
    `Property & Unit: ${tenancy.propertyTitle} (${tenancy.unitLabel}), commencing ${tenancy.startDate}.`,
    `Parties on Record: Landlord ${tenancy.landlordName}, Tenant ${tenancy.tenantName}${
      tenancy.managerName ? `, Property Manager ${tenancy.managerName}` : ''
    }.`,
    `Agreed Monthly Rent: ${formatGHS(tenancy.agreedMonthlyRentPesewas)}/month (${tenancy.advanceMonthsAgreed}-month initial advance structure; refundable security deposit ${formatGHS(tenancy.securityDepositPesewas)}).`,
    `Dated Payment Coverage: ${formatGHS(coverage.totalPaidPesewas)} recorded across ${coverage.paymentCount} receipt(s), covering ${coverage.fullMonthsCovered} full month(s) and ${coverage.proRataDaysCovered} pro-rata day(s)${
      coverage.coverageEndDate ? ` through ${coverage.coverageEndDate} (next due ${coverage.nextRentDueDate})` : ''
    }.`,
    `Recorded Key Terms Note: ${tenancy.keyTermsSummary}`,
  ];

  return {
    mode: isAgreementAiEnabled() ? 'DETERMINISTIC_FALLBACK' : 'AI_DISABLED',
    disclaimer,
    bullets,
  };
}
