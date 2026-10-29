# Architectural & Product Decisions — CreditBook GH

## 1. Architecture Plan (Prompt 1 Foundation)
- **Stack**: React 19 + TypeScript + Vite 6 configured with `vite-plugin-pwa` for installable mobile-first Progressive Web App support on mid-range Android devices in Ghana.
- **Data Access Layer**: Clean repository/service abstraction (`src/services/creditbookService.ts`) supporting:
  1. **Firebase Spark Mode** (Modular Web SDK v11: Firebase Auth + Cloud Firestore with persistent local cache and Firebase Emulator Suite support).
  2. **Local Offline Demo Mode** (deterministic `localStorage`-backed append-only ledger seeded with realistic Ghanaian trader data when Firebase environment credentials are not configured, separating demo data cleanly from production config).
- **Money Representation**: Integer pesewas (`number`, safe integer) across all models, Firestore rules (`is int`), and pure calculation modules (`src/domain/ledger.ts`).

## 2. Spark-Plan Integrity Trade-offs (No Cloud Functions)
Because Cloud Functions are unavailable on the Spark plan:
1. **Derived Balances over Mutable Counters**: Storing a mutable `customer.balancePesewas` updated by clients risks race conditions or forged balances. Instead, balances are **computed deterministically** from append-only `credit_transactions` (`CREDIT` and `CREDIT_REVERSAL`) and `payments` (`PAYMENT` and `PAYMENT_REVERSAL`).
2. **Immutable Ledger Rules**: `firestore.rules` explicitly set `allow update, delete: if false;` on `credit_transactions` and `payments`. Any correction must create a new reversing record with `reversesEntryId` and `reason`.
3. **Role Bootstrapping & Privilege Escalation Prevention**:
   - Users can create their own profile in `users/{uid}` only with `platformRole == 'user'`. Self-assigning `'admin'` is blocked in `firestore.rules` unless matching the verified bootstrap admin email (`request.auth.token.email_verified == true`) or updated by an existing verified platform admin.
   - `business_members/{businessId}_{uid}` controls tenant access (`owner` vs `staff`). Only the `businesses/{businessId}` owner can add or change `business_members` for that business.
4. **Duplicate Submission Protection**: Client forms disable submit buttons while saving and compute deterministic submission IDs (`deterministicSubmissionId`) or idempotency keys so retries overwrite/check the same document ID rather than double-charging a customer.
5. **No Firebase Storage**: Receipts or shop logos are not uploaded to paid Cloud Storage; optional controlled HTTPS reference links or text receipt numbers (e.g., Mobile Money reference IDs) are stored instead.

## 3. AI Assistant Boundary
- AI is **off by default** (`VITE_ENABLE_AI=false`).
- Because a Gemini API key cannot be kept secret in frontend-only Spark code, `src/services/reminderAiService.ts` provides a deterministic polite reminder template generator (English + Twi/Ga-friendly Ghanaian phrasing) and a clearly labelled mock AI interface, documenting how to connect a backend proxy later without ever letting AI touch financial calculations.
