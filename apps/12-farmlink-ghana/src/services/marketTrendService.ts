import { TrendSummary, summariseTrend } from '../domain/farmEngine';
import { MarketPrice, Unit } from '../types';

export interface MarketTrendService {
  readonly isAiEnabled: boolean;
  summarise(prices: readonly MarketPrice[], query: { cropId: string; unit: Unit }): Promise<TrendSummary>;
}

/**
 * AI is OFF. The Spark free plan has no backend to keep a Gemini key secret. The summary is built by
 * `summariseTrend`, which only reads stored market prices and says so when there is too little data.
 * If an AI provider is added later it must run server-side behind this interface, receive only the
 * stored price rows, never invent a price, and never promise that a buyer will be found.
 */
export const marketTrendService: MarketTrendService = {
  isAiEnabled: false,
  async summarise(prices, query) {
    return summariseTrend(prices, query);
  }
};
