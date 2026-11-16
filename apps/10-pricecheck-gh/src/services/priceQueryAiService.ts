import { formatGHS } from '@ghana-apps/core';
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

/**
 * Spark-Safe Grounded Price Query Assistant:
 * AI is OFF by default (`VITE_ENABLE_AI=false`). Never invents a price;
 * always quotes exact calculated median, sample size, date range, and freshness.
 */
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

    const modeTag = aiEnabled
      ? '[Mock Grounded Assistant Preview — Server-Held Gemini Key Required for Production]'
      : '[Deterministic Grounded Lookup]';

    return `${modeTag} ${matched.productName} (${matched.variantLabel}): Median ${formatGHS(
      summary.medianPesewas
    )} (range ${formatGHS(summary.lowestPesewas!)} – ${formatGHS(
      summary.highestPesewas!
    )}) from n=${summary.cleanSampleSize} clean observation(s), observed ${
      summary.earliestDate
    } to ${summary.latestDate} (Freshness: ${summary.freshness.toUpperCase()}).`;
  }
};
