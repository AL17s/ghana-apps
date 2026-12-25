import { isGeminiProxyConfigured, requestGeminiProxy } from '@ghana-apps/core';
import { SeverityLevel } from '../types';

export interface ImageSeverityAiService {
  readonly isAiEnabled: boolean;
  assessPhotoLinkSeverity(photoLink: string, noteHint: string): Promise<{
    suggestedSeverity: SeverityLevel;
    verificationLabel: 'unverified';
    disclaimer: string;
  }>;
}

const aiEnabled = import.meta.env.VITE_ENABLE_AI === 'true';

export const imageSeverityAiService: ImageSeverityAiService = {
  isAiEnabled: aiEnabled,
  async assessPhotoLinkSeverity(photoLink, noteHint) {
    const lower = noteHint.toLowerCase();
    let suggestedSeverity: SeverityLevel = 'knee_deep';
    if (lower.includes('waist') || lower.includes('chest') || lower.includes('bridge')) {
      suggestedSeverity = 'waist_deep';
    } else if (lower.includes('surge') || lower.includes('current')) {
      suggestedSeverity = 'flash_surge';
    } else if (lower.includes('ankle') || lower.includes('puddle')) {
      suggestedSeverity = 'ankle_deep';
    }

    if (aiEnabled && isGeminiProxyConfigured()) {
      const proxyRes = await requestGeminiProxy({
        appId: '18-floodwatch-ghana',
        task: 'assess_flood_severity',
        prompt: noteHint || 'Evaluate supplied flood photo context conservatively.',
        groundedData: { photoLink, preliminarySeverity: suggestedSeverity },
      });
      if (proxyRes) {
        return {
          suggestedSeverity,
          verificationLabel: 'unverified',
          disclaimer: `${proxyRes.text} (${proxyRes.disclaimer})`,
        };
      }
    }

    return {
      suggestedSeverity,
      verificationLabel: 'unverified',
      disclaimer: aiEnabled
        ? 'UNVERIFIED AI preview estimate — set VITE_GEMINI_PROXY_URL to enable Cloud Run Gemini.'
        : 'UNVERIFIED local heuristic estimate — requires community or NADMO confirmation.',
    };
  },
};
