import { compareCvWithJobDeterministic } from '../domain/jobEngine';
import { CvComparisonResult, JobPosting } from '../types';

export interface CvCoachService {
  readonly isAiEnabled: boolean;
  compareCvToJob(
    job: Pick<JobPosting, 'id' | 'title' | 'requiredSkills' | 'city'>,
    rawCvText: string,
    declaredSkills: string[]
  ): Promise<CvComparisonResult>;
}

const aiFlagEnabled = import.meta.env.VITE_ENABLE_AI === 'true';

/**
 * Spark Free-Plan Safe CV Coach Service:
 * AI is OFF by default (`VITE_ENABLE_AI=false`). No Gemini API key is ever embedded in client code.
 * Even when toggled in preview mode, this mock/grounded adapter delegates to deterministic skill
 * verification so qualifications are never fabricated and employers are never auto-labelled fraudulent.
 */
export const cvCoachService: CvCoachService = {
  isAiEnabled: aiFlagEnabled,
  async compareCvToJob(job, rawCvText, declaredSkills) {
    const base = compareCvWithJobDeterministic(job, rawCvText, declaredSkills);
    if (!aiFlagEnabled) {
      return base;
    }
    return {
      ...base,
      providerLabel:
        'Mock Grounded Coach Preview (Spark Safe Mode — Connect Server-Held Gemini Key on Cloud Run to Enable Generative Rewrites)'
    };
  }
};
