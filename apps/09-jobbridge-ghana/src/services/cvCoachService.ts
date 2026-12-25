import { isGeminiProxyConfigured, requestGeminiProxy } from '@ghana-apps/core';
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

export const cvCoachService: CvCoachService = {
  isAiEnabled: aiFlagEnabled,
  async compareCvToJob(job, rawCvText, declaredSkills) {
    const base = compareCvWithJobDeterministic(job, rawCvText, declaredSkills);
    if (!aiFlagEnabled) return base;

    if (isGeminiProxyConfigured()) {
      const proxyRes = await requestGeminiProxy({
        appId: '09-jobbridge-ghana',
        task: 'compare_cv_to_job',
        prompt: `Give concise grounded interview advice for "${job.title}" in ${job.city} using only these matched (${base.matchedSkills.join(', ')}) and missing (${base.missingSkills.join(', ')}) skills.`,
        groundedData: {
          matchedSkills: base.matchedSkills,
          missingSkills: base.missingSkills,
          matchPercentage: base.matchPercentage,
        },
      });
      if (proxyRes) {
        return {
          ...base,
          interviewPracticeQuestions: [proxyRes.text, ...base.interviewPracticeQuestions],
          providerLabel: `Cloud Run Gemini Proxy (${proxyRes.model}) — Grounded Non-Fabricated Skills`,
        };
      }
    }

    return {
      ...base,
      providerLabel:
        'Mock Grounded Coach Preview (Set VITE_GEMINI_PROXY_URL for Live Cloud Run Gemini)',
    };
  },
};
