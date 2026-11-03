import { formatGHS } from '@ghana-apps/core';
import type { PublicServiceGuide, ServiceFeeTier } from '../types';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function canPublishServiceGuide(guide: PublicServiceGuide): boolean {
  return (
    guide.verificationStatus === 'VERIFIED' &&
    guide.sourceCitation.trim().length >= 5 &&
    ISO_DATE_RE.test(guide.lastVerifiedDate)
  );
}

/**
 * Mandatory Rule: Never invent a fee. If unverified, return exact string 'not yet verified'.
 */
export function formatVerifiedStatutoryFee(tier: Pick<ServiceFeeTier, 'feePesewas' | 'isFeeVerified'>): string {
  if (!tier.isFeeVerified) {
    return 'not yet verified';
  }
  if (!Number.isInteger(tier.feePesewas) || tier.feePesewas < 0) {
    return 'not yet verified';
  }
  return tier.feePesewas === 0 ? 'GHS 0.00 (Free Official Statutory Tier)' : formatGHS(tier.feePesewas);
}

export interface FeeSelectionSummary {
  totalVerifiedPesewas: number;
  hasUnverifiedSelection: boolean;
  displayTotal: string;
}

export function computeStatutoryFeeSelectionTotal(selectedTiers: ServiceFeeTier[]): FeeSelectionSummary {
  if (selectedTiers.length === 0) {
    return {
      totalVerifiedPesewas: 0,
      hasUnverifiedSelection: false,
      displayTotal: 'GHS 0.00',
    };
  }

  let sum = 0;
  for (const t of selectedTiers) {
    if (!t.isFeeVerified || !Number.isInteger(t.feePesewas) || t.feePesewas < 0) {
      return {
        totalVerifiedPesewas: sum,
        hasUnverifiedSelection: true,
        displayTotal: 'not yet verified',
      };
    }
    sum += t.feePesewas;
  }

  return {
    totalVerifiedPesewas: sum,
    hasUnverifiedSelection: false,
    displayTotal: formatGHS(sum),
  };
}
