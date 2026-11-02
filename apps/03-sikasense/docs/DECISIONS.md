# DECISIONS.md — SikaSense Architectural Decisions

## ADR-01: Zero-Admin-Read Personal Finance Architecture
- **Context**: Personal income, spending, budgets, bills, and savings goals are sensitive household data. Even well-meaning administrators must never browse users' private money ledgers.
- **Decision**: Enforce `allow read, write: if isOwner(resource.data.uid)` (and `request.resource.data.uid == request.auth.uid`) across `incomes`, `expenses`, `budgets`, `savings_goals`, `bills`, `recurring_items`, and `settings/{uid}` — with **zero** `isAdmin()` override on personal collections. Administrators manage only `categories` where `isSystem == true`, `platform_settings/global`, and `audit_logs`.

## ADR-02: Append-With-Archive / Reversal Ledger & Derived Totals
- **Context**: Without Cloud Functions on Spark, storing mutable monthly rollups risks client drift.
- **Decision**: Compute monthly income, spending, category breakdowns, remaining budget, and savings goal progress deterministically in `financeEngine.ts` from raw `incomes`, `expenses`, `budgets`, and `savings_goals` contribution records stored in integer pesewas.

## ADR-03: Pattern-Descriptive Insights Only (Zero Financial Advice)
- **Context**: Regulatory and ethical boundaries forbid unlicensed investment or credit advice.
- **Decision**: `financeEngine.ts` and `patternAiService.ts` emit strictly descriptive observations of stored numbers (e.g., category share %, budget utilisation %, bill due countdown) and explicitly disclaim financial/investment advice.
