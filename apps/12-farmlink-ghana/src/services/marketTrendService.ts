import { isGeminiProxyConfigured, requestGeminiProxy } from '@ghana-apps/core';
import { TrendSummary, summariseTrend } from '../domain/farmEngine';
import { MarketPrice, Unit } from '../types';

export interface MarketTrendService {
  readonly isAiEnabled: boolean;
  summarise(prices: readonly MarketPrice[], query: { cropId: string; unit: Unit }): Promise<TrendSummary>;
}

const aiEnabled = import.meta.env.VITE_ENABLE_AI === 'true';

export const marketTrendService: MarketTrendService = {
  isAiEnabled: aiEnabled,
  async summarise(prices, query) {
    const deterministic = summariseTrend(prices, query);
    if (!aiEnabled || !isGeminiProxyConfigured() || deterministic.direction === 'unknown') {
      return deterministic;
    }
    const proxyRes = await requestGeminiProxy({
      appId: '12-farmlink-ghana',
      task: 'summarise_market_trend',
      prompt: `Summarise stored farmgate prices for ${query.cropId} (${query.unit}) neutrally without promising buyers.`,
      groundedData: { summary: deterministic },
    });
    if (!proxyRes) return deterministic;
    return {
      ...deterministic,
      text: proxyRes.text,
    };
  },
};
