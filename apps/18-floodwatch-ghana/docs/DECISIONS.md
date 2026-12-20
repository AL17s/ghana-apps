# Decisions — FloodWatch Ghana

## ADR-001: Clear Non-Emergency Disclaimer & Verified Emergency Contacts
- Every visitor sees a persistent emergency disclaimer banner at the top of the app linking to `/emergency` (NADMO `112` / `0302-964884`, Fire `192`, Police `191`, Ambulance `193`).

## ADR-002: Deterministic Report Confidence Decay & Road Passability
- **Decay formula**: `confidence = 100 * 0.5^(ageHours / 3) + min(40, confirmations * 15) - min(60, recededConfirmations * 25)`, clamped `[0, 100]`.
- `FRESH` (`ageHours <= 2`), `AGING` (`2 < ageHours <= 6`), `STALE` (`ageHours > 6`).
- A road becomes **`LIKELY_IMPASSABLE`** only when an authority confirms impassability OR (`severity >= 'waist_deep'` AND `confidence >= 55` AND `recededCount == 0` AND report age `<= 6h`). Single stale reports are labelled `LOW_CONFIDENCE`.

## ADR-003: AI / Image Severity Assessments Labelled `unverified` (`VITE_ENABLE_AI=false`)
- `imageSeverityAiService.ts` is off by default; any image-based severity suggestion returns `verificationLabel: 'unverified'` and cannot upgrade a road status to authority-confirmed.
