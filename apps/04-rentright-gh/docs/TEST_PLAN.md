# Test Plan — RentRight GH

## 1. Deterministic Unit Tests (`tests/rentCoverageEngine.unit.test.ts`)
- Exact 6-month and 12-month Ghana rent advance coverage end-date computation from multiple dated `rent_payments` in integer pesewas.
- Pro-rata remainder days calculation when partial rent top-ups are paid, plus arrears detection when `referenceDate > coverageEndDate`.
- Informational Act 220 advance notice detection (`advanceMonthsAgreed > 6`) and maintenance workflow valid status transitions.

## 2. Live Firebase Firestore Emulator Rules Tests (`tests/firestore.rules.test.ts`)
- Unauthenticated read/write blocked on private `tenancies` and `rent_payments`.
- Self-privilege escalation to `admin` blocked on `users/{uid}`.
- Unrelated landlord/tenant AND platform `admin` blocked from reading private `tenancies`, `rent_payments`, and `maintenance_requests` (strict tri-party privacy).
- Landlord, tenant, and assigned property manager permitted to read shared tenancy and append valid integer-pesewa `rent_payments` bound to parent tenancy UIDs.
- Payment mutation of `amountPesewas` or `paymentDate` blocked (immutable ledger).

## 3. UI, Mobile & PWA Build Verification
- TypeScript strict compilation (`tsc -b`) and Vite PWA production bundle (`dist/sw.js` + `dist/manifest.webmanifest`).
- Mobile viewport (`360px`–`430px`) layout check, `>= 44px` touch targets, accessible form labels, and non-legal-advice banners.
