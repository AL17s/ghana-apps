import { isGeminiProxyConfigured, requestGeminiProxy } from '@ghana-apps/core';
import { ClassifyResult, classifyProblem } from '../domain/jobEngine';

export interface ProblemClassifierService {
  readonly isAiEnabled: boolean;
  classify(text: string): Promise<ClassifyResult>;
}

const aiEnabled = import.meta.env.VITE_ENABLE_AI === 'true';

export const problemClassifierService: ProblemClassifierService = {
  isAiEnabled: aiEnabled,
  async classify(text) {
    const deterministic = classifyProblem(text);
    if (deterministic.safetyCritical || !aiEnabled || !isGeminiProxyConfigured()) {
      return deterministic;
    }
    const proxyRes = await requestGeminiProxy({
      appId: '11-artisangh',
      task: 'classify_problem',
      prompt: text,
      groundedData: { suggestedCategoryId: deterministic.categoryId, message: deterministic.message },
    });
    if (!proxyRes) return deterministic;
    return {
      ...deterministic,
      message: proxyRes.text,
    };
  },
};
