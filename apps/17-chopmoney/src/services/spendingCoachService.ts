import { formatGHS, isGeminiProxyConfigured, requestGeminiProxy } from '@ghana-apps/core';
import { WeeklyBudgetSummary } from '../domain/householdLedger';

export interface SpendingCoachService {
  readonly isAiEnabled: boolean;
  explainSpendingPattern(householdName: string, summary: WeeklyBudgetSummary): Promise<string>;
}

const aiEnabled = import.meta.env.VITE_ENABLE_AI === 'true';

export const spendingCoachService: SpendingCoachService = {
  isAiEnabled: aiEnabled,
  async explainSpendingPattern(householdName, summary) {
    const pct =
      summary.weeklyLimitPesewas > 0
        ? Math.round((summary.spentPesewas / summary.weeklyLimitPesewas) * 100)
        : 0;

    if (aiEnabled && isGeminiProxyConfigured()) {
      const proxyRes = await requestGeminiProxy({
        appId: '17-chopmoney',
        task: 'explain_spending_pattern',
        prompt: `Explain this weekly Ghanaian household spending summary simply in 2 sentences using exact GHS totals.`,
        groundedData: {
          householdName,
          weeklyBudgetGHS: formatGHS(summary.weeklyLimitPesewas),
          spentGHS: formatGHS(summary.spentPesewas),
          remainingGHS: formatGHS(summary.remainingPesewas),
          averageDailyGHS: formatGHS(summary.averageDailySpendPesewas),
          foodSpentGHS: formatGHS(summary.foodSpentPesewas),
          percentUsed: pct,
        },
      });
      if (proxyRes) return proxyRes.text;
    }

    const tag = aiEnabled
      ? '[Mock AI Commentary Preview — Set VITE_GEMINI_PROXY_URL for Cloud Run Gemini]'
      : '[Deterministic Spending Insight]';
    return `${tag} ${householdName} has spent ${formatGHS(summary.spentPesewas)} (${pct}% of the ${formatGHS(
      summary.weeklyLimitPesewas
    )} weekly budget), averaging ${formatGHS(summary.averageDailySpendPesewas)} per day. Food accounts for ${formatGHS(
      summary.foodSpentPesewas
    )}.`;
  },
};
