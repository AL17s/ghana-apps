import { formatGHS } from '@ghana-apps/core';
import { WeeklyBudgetSummary } from '../domain/householdLedger';

export interface SpendingCoachService {
  readonly isAiEnabled: boolean;
  explainSpendingPattern(householdName: string, summary: WeeklyBudgetSummary): Promise<string>;
}

const aiEnabled = import.meta.env.VITE_ENABLE_AI === 'true';

/**
 * Spark-Safe Household Pattern Explainer:
 * AI is OFF by default (`VITE_ENABLE_AI=false`), contains no API keys,
 * and reads ONLY deterministic integer-pesewa totals computed by householdLedger.ts.
 */
export const spendingCoachService: SpendingCoachService = {
  isAiEnabled: aiEnabled,
  async explainSpendingPattern(householdName, summary) {
    const tag = aiEnabled
      ? '[Mock AI Commentary Preview — Server-Held Gemini Key Needed for Production]'
      : '[Deterministic Spending Insight]';
    const pct =
      summary.weeklyLimitPesewas > 0
        ? Math.round((summary.spentPesewas / summary.weeklyLimitPesewas) * 100)
        : 0;
    return `${tag} ${householdName} has spent ${formatGHS(summary.spentPesewas)} (${pct}% of the ${formatGHS(
      summary.weeklyLimitPesewas
    )} weekly budget), averaging ${formatGHS(summary.averageDailySpendPesewas)} per day. Food accounts for ${formatGHS(
      summary.foodSpentPesewas
    )}.`;
  }
};
