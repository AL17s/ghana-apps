import { formatGHS, isGeminiProxyConfigured, requestGeminiProxy } from '@ghana-apps/core';
import type {
  CustomerCreditSummary,
  MerchantPeriodReport,
  VariantStockView,
} from '../domain/operations';

export type GebQuestionTopic =
  | 'TODAY_SALES'
  | 'WHO_OWES_MONEY'
  | 'BEST_SELLING_PRODUCT'
  | 'LOW_STOCK_ITEMS';

export interface GebAssistantResponse {
  provider: 'deterministic-fallback' | 'mock-geb-gemini-interface';
  questionLabel: string;
  answer: string;
  disclaimer: string;
}

/**
 * GEB-style Business Assistant interface for MarketMate GH.
 * Rule: AI is OFF by default. Never embed a Gemini API key in frontend code.
 * Reads ONLY pre-calculated application figures and never invents financial numbers.
 */
export function askGebBusinessAssistant(params: {
  topic: GebQuestionTopic;
  todayReport: MerchantPeriodReport;
  monthlyReport: MerchantPeriodReport;
  creditSummaries: readonly CustomerCreditSummary[];
  stockViews: readonly VariantStockView[];
  aiToggleEnabled: boolean;
}): GebAssistantResponse {
  const useMockAi = params.aiToggleEnabled && import.meta.env?.VITE_ENABLE_AI === 'true';
  const provider = useMockAi ? 'mock-geb-gemini-interface' : 'deterministic-fallback';
  const disclaimer = useMockAi
    ? 'Mock GEB AI interface (Spark plan keeps API keys off the browser). All GHS figures come strictly from deterministic code.'
    : 'Deterministic non-AI business summary (AI off by default on Spark free plan).';

  if (params.topic === 'TODAY_SALES') {
    return {
      provider,
      questionLabel: 'How much was sold today?',
      answer: `Today your shop recorded ${params.todayReport.salesCount} sale(s) totalling ${formatGHS(
        params.todayReport.revenuePesewas
      )} (${formatGHS(params.todayReport.cashAndMomoCollectedPesewas)} collected in Cash/MoMo and ${formatGHS(
        params.todayReport.creditIssuedOnSalesPesewas
      )} on credit). Estimated gross profit today is ${formatGHS(
        params.todayReport.grossProfitEstimatePesewas
      )} against ${formatGHS(params.todayReport.expensesPesewas)} in expenses.`,
      disclaimer,
    };
  }

  if (params.topic === 'WHO_OWES_MONEY') {
    const debtors = params.creditSummaries
      .filter((c) => c.balancePesewas > 0)
      .sort((a, b) => b.balancePesewas - a.balancePesewas);
    const totalOwed = debtors.reduce((acc, d) => acc + d.balancePesewas, 0);
    if (debtors.length === 0) {
      return {
        provider,
        questionLabel: 'Who owes the business money?',
        answer: 'No customers currently owe money in your Credit Book (Total owed: GHS 0.00).',
        disclaimer,
      };
    }
    const topList = debtors
      .slice(0, 3)
      .map((d) => `${d.customer.fullName} (${formatGHS(d.balancePesewas)})`)
      .join(', ');
    return {
      provider,
      questionLabel: 'Who owes the business money?',
      answer: `${debtors.length} customer(s) owe a combined ${formatGHS(totalOwed)}. Highest balances: ${topList}.`,
      disclaimer,
    };
  }

  if (params.topic === 'BEST_SELLING_PRODUCT') {
    const top = params.monthlyReport.bestSellers[0];
    if (!top) {
      return {
        provider,
        questionLabel: 'Which product sells most?',
        answer: 'No sales have been recorded in this month yet.',
        disclaimer,
      };
    }
    return {
      provider,
      questionLabel: 'Which product sells most?',
      answer: `Top seller this month is ${top.label} with ${top.unitsSold} unit(s) sold, generating ${formatGHS(
        top.revenuePesewas
      )} in sales and ${formatGHS(top.grossProfitPesewas)} estimated gross profit.`,
      disclaimer,
    };
  }

  const lowItems = params.stockViews.filter((v) => v.isLowStock);
  if (lowItems.length === 0) {
    return {
      provider,
      questionLabel: 'Which items are low in stock?',
      answer: 'All active products are currently above their low-stock alert thresholds.',
      disclaimer,
    };
  }
  const lowText = lowItems
    .slice(0, 4)
    .map((v) => `${v.product.name} (${v.variant.variantLabel}: ${v.stockOnHand} left)`)
    .join(', ');
  return {
    provider,
    questionLabel: 'Which items are low in stock?',
    answer: `${lowItems.length} variant(s) need restocking: ${lowText}.`,
    disclaimer,
  };
}

export async function askGebBusinessAssistantWithProxy(
  params: Parameters<typeof askGebBusinessAssistant>[0],
): Promise<GebAssistantResponse & { viaProxy?: boolean }> {
  const fallback = askGebBusinessAssistant(params);
  if (!isGeminiProxyConfigured()) {
    return fallback;
  }

  const response = await requestGeminiProxy({
    appId: '01-marketmate-gh',
    task: 'business-assistant',
    prompt:
      'Rephrase this computed Ghana merchant report summary concisely without altering any inventory counts or GHS amounts.',
    groundedData: {
      topic: params.topic,
      questionLabel: fallback.questionLabel,
      deterministicAnswer: fallback.answer,
    },
  });

  if (!response) {
    return fallback;
  }

  return {
    ...fallback,
    answer: response.text,
    disclaimer: response.disclaimer,
    viaProxy: true,
  };
}
