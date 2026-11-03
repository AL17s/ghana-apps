# Architectural & Statistical Decisions — QueueGH

## ADR-01: Spark-Only Community Queue Architecture
- **Decision**: Use Firebase Authentication + Cloud Firestore Standard on the free Spark plan with local seed fallback when `.env.local` is unconfigured. No Cloud Functions, Storage, or paid map APIs.

## ADR-02: Explicit Statistical Weighting Formula (Recency Decay & Report Volume)
- **Decision**: Compute estimated waiting minutes and confidence transparently in `src/domain/queueWeighting.ts` over non-rejected reports within the active `180`-minute observation window (`MAX_ACTIVE_AGE_MINUTES = 180`):
  1. **Recency Half-Life Decay**: Each report $i$ with age $\Delta t_i \in [0, 180]$ minutes (relative to `nowMs` in `Africa/Accra`) receives weight:
     $$w_i = 0.5^{\Delta t_i / 45}$$
     where the half-life is **45 minutes** (a report from 0 min ago has weight `1.00`, 45 min ago `0.50`, 90 min ago `0.25`, 135 min ago `0.125`, >180 min ago `0` / stale).
  2. **Weighted Estimated Wait (Minutes)**:
     $$\widehat{W} = \text{round}\left( \frac{\sum_{i} w_i \cdot m_i}{\sum_{i} w_i} \right)$$
     where $m_i \in [0, 480]$ is the reporter's observed wait in integer minutes.
  3. **Effective Report Volume & Dispersion (Conflict Detection)**:
     - Supporting count $N$ = count of active reports ($\Delta t_i \le 180$ min).
     - Effective sample weight $W_{\text{sum}} = \sum_i w_i$.
     - Spread $S = \max_i(m_i) - \min_i(m_i)$ among reports in the last `60` minutes.
  4. **Confidence Level Classification**:
     - `NO_RECENT_DATA` if $N = 0$ (all reports older than 180 min -> marked stale).
     - `CONFLICTING` if recent 60-min reports have spread $S \ge 60$ minutes (never silently hide conflicting reports; surface both range and moderation flag).
     - `HIGH` if $N \ge 3$ and $W_{\text{sum}} \ge 1.8$ and freshest report age $\le 30$ min.
     - `MEDIUM` if $N \ge 2$ or ($N = 1$ and freshest report age $\le 30$ min).
     - `LOW` otherwise ($N = 1$ aged 31–180 min).

## ADR-03: Spark-Friendly Per-User Facility Cooldown Without Cloud Functions
- **Decision**: Enforce a **30-minute per-user per-facility cooldown** (`COOLDOWN_MINUTES = 30`) via deterministic document ID `${uid}_${facilityId}_${bucket30m}` where `bucket30m = Math.floor(epochMs / 1_800_000)`. `firestore.rules` blocks overwriting or deleting an existing report document and validates that `cooldownBucket` matches the document ID, preventing single-user spam without needing Cloud Functions.

## ADR-04: Zero AI in MVP
- **Decision**: Per Prompt 6, Gemini/AI is **not** used anywhere in the QueueGH MVP. Future anomaly-detection research is noted strictly in `docs/ROADMAP.md`.
