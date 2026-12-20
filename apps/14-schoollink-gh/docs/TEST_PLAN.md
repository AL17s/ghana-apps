# Test Plan & Spark Quota Estimate — SchoolLink GH

## Automated Tests
1. **Unit Tests (`tests/schoolLedger.unit.test.ts`)**:
   - Deterministic fee ledger reconciliation (`expectedPesewas`, `paidPesewas`, `balancePesewas`, `overpaid` guard).
   - Attendance rate percentage computation (`present + late` vs total marked days).
   - GES Continuous Assessment (0–30) + Exam (0–70) score aggregation and grade band mapping (A–F) plus role-based student visibility scoping (`filterStudentsForRole`).
2. **Live Firestore Emulator Rules Tests (`tests/firestore.rules.test.ts` on port `8097`)**:
   - Blocks unauthenticated reads and cross-school reads (School B reading School A students).
   - Blocks parent reading an unlinked child's `results` or `payments` (cross-family / parent-student isolation).
   - Blocks privilege escalation on `users/{uid}` to `school_admin` or `platform_admin`.
   - Blocks parent/student from recording fake fee `payments` (`unauthorised write`), and blocks teacher in Class A from writing `results` in Class B (`cross-class isolation`).

## Spark Quota Estimate (100 Active Users / Day)
- **Reads**: ~3,100 reads/day (role-scoped class roster, linked children, term payments) — **6.2%** of 50,000/day Spark quota.
- **Writes**: ~420 writes/day (daily roll-call batch, assignments, fee receipts) — **2.1%** of 20,000/day Spark quota.
