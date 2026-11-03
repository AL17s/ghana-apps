# Architectural & Product Decisions — GovGuide GH

## ADR-01: Publication Gate Enforced in Both UI and `firestore.rules`
- **Decision**: A `services/{serviceId}` document can have `isPublished == true` **iff** `verificationStatus == 'VERIFIED'` AND `sourceCitation.size() >= 5` AND `lastVerifiedDate` matches `YYYY-MM-DD`. Unverified drafts stay `isPublished == false` and are readable only by `content_reviewer`, `editor`, and `admin`.

## ADR-02: Explicit `'not yet verified'` Sentinel for Statutory Fees
- **Decision**: Each fee tier carries `isFeeVerified: boolean` and integer `feePesewas` (`>= 0`). When `isFeeVerified === false`, UI and fee-total calculators output `'not yet verified'` instead of guessing or displaying `GHS 0.00`.

## ADR-03: Grounded Knowledge-Base Retrieval Assistant (`VITE_ENABLE_AI=false`)
- **Decision**: `groundedGuideAiService.ts` indexes only `isPublished && verificationStatus === 'VERIFIED'` service guides. Queries that do not match an approved verified service or ask about unverified procedures return `refusedOutsideKnowledgeBase: true` with an explicit `'not yet verified'` refusal message and zero fabricated fees/steps.
