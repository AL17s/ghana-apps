# Architectural & Product Decisions — MedFind Ghana

## ADR-01: Documented 48-Hour Stock Freshness Window
- **Decision**: Define `FRESHNESS_WINDOW_HOURS = 48` (`2,880` minutes) in `src/domain/stockFreshness.ts`.
  - If `reportedStatus === 'OUT_OF_STOCK'`, display `'OUT_OF_STOCK'` with timestamp.
  - If `reportedStatus === 'IN_STOCK'` AND `ageHours <= 48`, display `'in stock'` (`IN_STOCK`).
  - If `reportedStatus === 'IN_STOCK'` AND `ageHours > 48`, automatically display `'unconfirmed'` (`UNCONFIRMED`) with age warning so patients do not travel across town on stale pharmacy data.

## ADR-02: Indicative Dated Integer-Pesewa Prices
- **Decision**: Store prices in `prices` / `inventory` as `indicativePricePesewas` (integer > 0) paired with `priceDate` (`YYYY-MM-DD`). Display alongside `"Indicative as of YYYY-MM-DD — confirm at dispensary counter"`.

## ADR-03: Strict Privacy on `saved_medicines` and `alerts`
- **Decision**: Because saved medicines and stock alert requests reveal sensitive health context under Ghana's Data Protection Act, 2012 (Act 843), restrict `saved_medicines` and `alerts` strictly to `uid == request.auth.uid` (pharmacies and unrelated users cannot list who searched or saved a medicine).

## ADR-04: Safe Spelling-Match Interface (`VITE_ENABLE_AI=false`)
- **Decision**: Implement `spellingMatchService.ts` off by default with a deterministic Levenshtein + alias lookup against `medicines` and `medicine_aliases`, returning only verified `medicineId` matches and zero clinical text.
