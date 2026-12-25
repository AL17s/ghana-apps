import { formatGHS, isGeminiProxyConfigured, requestGeminiProxy } from '@ghana-apps/core';
import { ProductVariant, VariantPriceSummary } from '../types';

export interface PriceQueryAiService {
  readonly isAiEnabled: boolean;
  answerPriceQuestion(
    question: string,
    variants: ProductVariant[],
    summaries: Record<string, VariantPriceSummary | undefined>
  ): Promise<string>;
}

const aiEnabled = import.meta.env.VITE_ENABLE_AI === 'true';

export const priceQueryAiService: PriceQueryAiService = {
  isAiEnabled: aiEnabled,
  async answerPriceQuestion(question, variants, summaries) {
    const q = question.trim().toLowerCase();
    const matched = variants.find(
      (v) =>
        q.includes(v.productName.toLowerCase()) ||
        q.includes(v.variantLabel.toLowerCase()) ||
        v.productName
          .toLowerCase()
          .split(/\s+/)
          .some((tok) => tok.length >= 4 && q.includes(tok))
    );

    if (!matched) {
      return 'No matching catalogue variant found for your question. Select an exact product variant above to inspect dated market submissions (PriceCheck GH never invents unrecorded prices).';
    }

    const summary = summaries[matched.id];
    if (!summary || summary.medianPesewas === null) {
      return `No recorded price submissions yet for ${matched.productName} (${matched.variantLabel}).`;
    }

    if (aiEnabled && isGeminiProxyConfigured()) {
      const proxyRes = await requestGeminiProxy({
        appId: '10-pricecheck-gh',
        task: 'answer_price_question',
        prompt: question,
        groundedData: {
          product: `${matched.productName} (${matched.variantLabel})`,
          medianGHS: formatGHS(summary.medianPesewas),
          lowGHS: formatGHS(summary.lowestPesewas!),
          highGHS: formatGHS(summary.highestPesewas!),
          sampleSize: summary.cleanSampleSize,
          dateRange: `${summary.earliestDate} to ${summary.latestDate}`,
          freshness: summary.freshness,
        },
      });
      if (proxyRes) return proxyRes.text;
    }

    const modeTag = aiEnabled
      ? '[Mock Grounded Assistant Preview — Set VITE_GEMINI_PROXY_URL for Live Cloud Run Gemini]'
      : '[Deterministic Grounded Lookup]';

    return `${modeTag} ${matched.productName} (${matched.variantLabel}): Median ${formatGHS(
      summary.medianPesewas
    )} (range ${formatGHS(summary.lowestPesewas!)} – ${formatGHS(
      summary.highestPesewas!
    )}) from n=${summary.cleanSampleSize} clean observation(s), observed ${
      summary.earliestDate
    } to ${summary.latestDate} (Freshness: ${summary.freshness.toUpperCase()}).`;
  },
};
