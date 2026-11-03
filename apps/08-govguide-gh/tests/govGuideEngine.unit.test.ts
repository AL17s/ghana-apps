import { describe, expect, it } from 'vitest';
import {
  canPublishServiceGuide,
  computeStatutoryFeeSelectionTotal,
  formatVerifiedStatutoryFee,
} from '../src/domain/govGuideEngine';
import {
  SEED_SERVICES,
  SEED_SERVICE_FEES,
  SEED_SERVICE_OFFICES,
} from '../src/data/seedData';
import { answerFromApprovedKnowledgeBase } from '../src/services/groundedGuideAiService';

describe('GovGuide GH — verified statutory engine & grounded KB refusal', () => {
  it('shows exact "not yet verified" whenever a statutory fee is unconfirmed and sums verified pesewas cleanly', () => {
    const unverifiedTier = SEED_SERVICE_FEES.find((f) => !f.isFeeVerified)!;
    expect(formatVerifiedStatutoryFee(unverifiedTier)).toBe('not yet verified');

    const verifiedPair = SEED_SERVICE_FEES.filter(
      (f) => f.id === 'fee-pass-32-std' || f.id === 'fee-orc-bn',
    );
    const total = computeStatutoryFeeSelectionTotal(verifiedPair);
    expect(total.totalVerifiedPesewas).toBe(60_000); // GHS 600.00
    expect(total.hasUnverifiedSelection).toBe(false);

    const mixed = computeStatutoryFeeSelectionTotal([...verifiedPair, unverifiedTier]);
    expect(mixed.hasUnverifiedSelection).toBe(true);
    expect(mixed.displayTotal).toBe('not yet verified');
  });

  it('blocks publishing unverified drafts and ensures Grounded Assistant refuses outside approved KB', () => {
    const draft = SEED_SERVICES.find((s) => s.id === 'svc-draft-drone-permit')!;
    expect(canPublishServiceGuide(draft)).toBe(false);

    // Approved verified passport question succeeds with source + date
    const ok = answerFromApprovedKnowledgeBase(
      'What are the requirements for a Ghana biometric passport?',
      SEED_SERVICES,
      SEED_SERVICE_FEES,
      SEED_SERVICE_OFFICES,
    );
    expect(ok.refusedOutsideKnowledgeBase).toBe(false);
    expect(ok.lastVerifiedDate).toBe('2026-10-15');

    // Unpublished/unverified drone permit OR outside topic MUST be refused!
    const refusedDraft = answerFromApprovedKnowledgeBase(
      'How much is a commercial drone permit?',
      SEED_SERVICES,
      SEED_SERVICE_FEES,
      SEED_SERVICE_OFFICES,
    );
    expect(refusedDraft.refusedOutsideKnowledgeBase).toBe(true);
    expect(refusedDraft.answerText).toContain('not yet verified');
  });
});
