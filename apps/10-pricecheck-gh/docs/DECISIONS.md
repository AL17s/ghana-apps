# Architecture & Product Decisions — PriceCheck GH

## ADR-001: Deterministic Outlier Detection Rule (NON-NEGOTIABLE)
- **Context**: Crowdsourced and merchant-submitted prices in Ghana can include typos (e.g., entering GHS 850 instead of GHS 85.00) or manipulative lowball quotes. Silently deleting submissions hides potential localized supply shocks, while including extreme typos distorts averages.
- **Decision**:
  - Given active (non-rejected) integer-pesewa submissions for a specific `variantId` (optionally filtered by location):
  - When sample size `n < 3`: No submission is auto-flagged as a statistical outlier, because variance cannot be reliably bounded; all submissions are shown with `"Low sample (n < 3)"`.
  - When sample size `n >= 3`: Compute Q1 (25th percentile), Median (50th percentile), and Q3 (75th percentile) in integer pesewas, with `IQR = Q3 - Q1`.
    - Primary fence (when `IQR > 0`): `[Q1 - 1.5 * IQR, Q3 + 1.5 * IQR]`, combined with a relative sanity floor/ceiling `[0.45 * Median, 1.85 * Median]` for tight clusters where `IQR == 0`.
    - Any submission outside the fence is marked `isOutlier: true` in the UI (`"Statistical Outlier — Flagged for Review"`) and **excluded from the clean headline Median/Mean**, while still remaining visible in the Price List & History table so conflicting data is never silently hidden!

## ADR-002: Never Show a Single Unexplained Price as "The Price"
- **Decision**: Every product card, variant view, and shopping list line item displays a structured `PriceSummaryBadge` containing:
  1. **Median** (`formatGHS(medianPesewas)`)
  2. **Sample Size** (`n = X submissions`)
  3. **Observed Date Range** (`YYYY-MM-DD to YYYY-MM-DD`, Africa/Accra)
  4. **Min – Max Range** and **Freshness status** (`Fresh <= 7 days`, `Aging 8–21 days`, `Stale > 21 days`).

## ADR-003: Spark-Plan Derived Aggregates Without Cloud Functions
- **Decision**: Rather than trusting client-written `medianPesewas` fields on `product_variants`, `prices/{priceId}` acts as an append-only ledger of dated observations (`status: 'active' | 'flagged' | 'archived'`), and `computePriceSummary` derives median, mean, min, max, sample size, date range, freshness, and outlier flags deterministically.

## ADR-004: Natural Language Price Query Interface (`VITE_ENABLE_AI=false`)
- **Decision**: `priceQueryAiService.ts` is off by default and never invents a price. It answers natural-language queries strictly from pre-calculated `PriceSummary` objects and always states exact freshness and sample size.
