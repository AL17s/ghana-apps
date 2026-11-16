import { ClassifyResult, classifyProblem } from '../domain/jobEngine';

export interface ProblemClassifierService {
  readonly isAiEnabled: boolean;
  classify(text: string): Promise<ClassifyResult>;
}

/**
 * AI is OFF. The Spark free plan has no backend to keep a Gemini key secret, and a key in the
 * browser would leak. This service therefore always uses the deterministic classifier, which
 * only suggests a category and refuses safety-critical problems (gas, sparks, exposed wires,
 * cracked or sagging structures). If an AI provider is added later it must go behind this same
 * interface, run server-side, and keep calling `classifyProblem` first so the safety refusal
 * can never be bypassed.
 */
export const problemClassifierService: ProblemClassifierService = {
  isAiEnabled: false,
  async classify(text) {
    return classifyProblem(text);
  }
};
