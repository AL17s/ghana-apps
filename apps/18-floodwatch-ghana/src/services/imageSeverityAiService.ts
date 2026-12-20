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
  async assessPhotoLinkSeverity(_photoLink, noteHint) {
    const lower = noteHint.toLowerCase();
    let suggestedSeverity: SeverityLevel = 'knee_deep';
    if (lower.includes('waist') || lower.includes('chest') || lower.includes('bridge')) {
      suggestedSeverity = 'waist_deep';
    } else if (lower.includes('surge') || lower.includes('current')) {
      suggestedSeverity = 'flash_surge';
    } else if (lower.includes('ankle') || lower.includes('puddle')) {
      suggestedSeverity = 'ankle_deep';
    }
    return {
      suggestedSeverity,
      verificationLabel: 'unverified',
      disclaimer: aiEnabled
        ? 'UNVERIFIED AI preview estimate — connect server-held Gemini proxy on Cloud Run; treat as unverified.'
        : 'UNVERIFIED local heuristic estimate — requires community or NADMO confirmation.'
    };
  }
};
