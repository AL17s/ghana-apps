import { formatGHS, isGeminiProxyConfigured, requestGeminiProxy } from '@ghana-apps/core';
import type { MonthlyFinanceReport } from '../domain/financeEngine';

export interface PatternExplanationResult {
  provider: 'deterministic-fallback' | 'mock-gemini-preview' | 'cloud-run-gemini-proxy';
  bullets: string[];
  disclaimer: string;
}

/**
 * Off-by-default pattern wording service.
 * Strictly describes stored financial patterns calculated by financeEngine.ts.
 * NEVER invents balances, promises investment returns, or gives financial advice.
 */
export function describeFinancialPatterns(
  report: MonthlyFinanceReport,
  userOptInPreview = false
): PatternExplanationResult {
  const envEnabled = import.meta.env.VITE_ENABLE_AI === 'true';

  if (!envEnabled || !userOptInPreview) {
    return {
      provider: 'deterministic-fallback',
      bullets:
        report.descriptivePatterns.length > 0
          ? report.descriptivePatterns
          : ['Record income or expenses for this month to see spending pattern summaries.'],
      disclaimer:
        'Pattern descriptions only — NOT financial, investment, or credit advice. AI is OFF by default on Spark free plan.',
    };
  }

  return {
    provider: 'mock-gemini-preview',
    bullets: [
      `[Mock Gemini Pattern Summary — Computed Figures Only]: In ${report.monthKey}, recorded income is ${formatGHS(report.totalIncomePesewas)} and recorded spending is ${formatGHS(report.totalExpensePesewas)}.`,
      ...report.descriptivePatterns,
    ],
    disclaimer:
      'Mock provider active (no Gemini API key in frontend code). Pattern observations only — never financial advice or investment guarantees.',
  };
}

export async function describeFinancialPatternsWithProxy(
  report: MonthlyFinanceReport,
  userOptInPreview = false,
): Promise<PatternExplanationResult> {
  const fallback = describeFinancialPatterns(report, userOptInPreview);
  if (!userOptInPreview || !isGeminiProxyConfigured()) {
    return fallback;
  }

  const response = await requestGeminiProxy({
    appId: '03-sikasense',
    task: 'describe-patterns',
    prompt:
      'Summarize these deterministic monthly Ghana household income and spending totals objectively without financial advice.',
    groundedData: {
      monthKey: report.monthKey,
      totalIncome: formatGHS(report.totalIncomePesewas),
      totalExpense: formatGHS(report.totalExpensePesewas),
      patterns: report.descriptivePatterns,
    },
  });

  if (!response) {
    return fallback;
  }

  return {
    provider: 'cloud-run-gemini-proxy',
    bullets: [response.text, ...report.descriptivePatterns],
    disclaimer: response.disclaimer,
  };
}
