# Test Plan — MedFind Ghana

## 1. Deterministic Unit Tests (`tests/stockFreshness.unit.test.ts`)
- Verifies reports `<= 48` hours old with `reportedStatus === 'IN_STOCK'` evaluate to `'in stock'` (`IN_STOCK`).
- Verifies reports `> 48` hours old automatically degrade to `'unconfirmed'` (`UNCONFIRMED`).
- Verifies safe spelling-variation & alias matcher maps `"amoxil 500"`, `"coartem"`, and `"metformn"` to verified medicine IDs with zero medical advice output.

## 2. Live Firebase Firestore Emulator Rules Tests (`tests/firestore.rules.test.ts`)
- Unauthenticated read blocked on private `saved_medicines` and `alerts`; unauthenticated write blocked on `inventory`.
- Self-privilege escalation to `admin` or `pharmacy_operator` blocked on `users/{uid}`.
- Cross-pharmacy inventory/price write by an operator from Pharmacy A onto Pharmacy B blocked, while authorized operator on Pharmacy A succeeds with valid integer pesewas and `YYYY-MM-DD` date.
- Cross-user `saved_medicines` read blocked.

## 3. UI & PWA Build Verification
- Strict `tsc -b` + Vite PWA build (`dist/sw.js` + `dist/manifest.webmanifest`).
