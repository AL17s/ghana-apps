import { formatGHS } from '@ghana-apps/core';

/**
 * Optional respectful Ghanaian appreciation & gentle reminder wording interface.
 *
 * SECURITY & FREE-PLAN RULES (Prompt 6):
 * - Off by default (`VITE_ENABLE_AI=false`).
 * - Never embeds a Gemini API key in frontend code.
 * - Never computes financial totals — accepts already-calculated integer pesewas from deterministic code.
 */
export interface EventWordingAssistant {
  readonly providerLabel: string;
  draftAppreciationMessage(params: {
    contributorName: string;
    eventTitle: string;
    formattedAmount: string;
    receiptNumber: string;
  }): Promise<string>;
  draftGentlePledgeReminder(params: {
    contributorName: string;
    eventTitle: string;
    formattedOutstanding: string;
    eventDate: string;
  }): Promise<string>;
}

class DeterministicGhanaEventWordingProvider implements EventWordingAssistant {
  readonly providerLabel = 'Deterministic Respectful Template (AI Off)';

  async draftAppreciationMessage(params: {
    contributorName: string;
    eventTitle: string;
    formattedAmount: string;
    receiptNumber: string;
  }): Promise<string> {
    return `Medaase paa, ${params.contributorName}. On behalf of the family and planning committee for "${params.eventTitle}", we gratefully acknowledge receipt of your kind support of ${params.formattedAmount} (Receipt #${params.receiptNumber}). May you be richly blessed.`;
  }

  async draftGentlePledgeReminder(params: {
    contributorName: string;
    eventTitle: string;
    formattedOutstanding: string;
    eventDate: string;
  }): Promise<string> {
    return `Warm greetings ${params.contributorName}. As we prepare peacefully towards "${params.eventTitle}" (${params.eventDate}), the committee kindly shares a gentle update on your remaining commitment of ${params.formattedOutstanding}. Thank you sincerely for standing with us.`;
  }
}

class LabelledMockGeminiWordingProvider implements EventWordingAssistant {
  readonly providerLabel = 'Mock Gemini Wording Preview (Spark Safe — No Frontend API Key)';

  async draftAppreciationMessage(params: {
    contributorName: string;
    eventTitle: string;
    formattedAmount: string;
    receiptNumber: string;
  }): Promise<string> {
    return `[Mock AI Wording Preview] Dear ${params.contributorName}, yɛda ase paa! The committee for ${params.eventTitle} warmly confirms your generous contribution of ${params.formattedAmount} under Receipt ${params.receiptNumber}. Safe travels and blessings.`;
  }

  async draftGentlePledgeReminder(params: {
    contributorName: string;
    eventTitle: string;
    formattedOutstanding: string;
    eventDate: string;
  }): Promise<string> {
    return `[Mock AI Wording Preview] Dear ${params.contributorName}, peaceful greetings from the ${params.eventTitle} committee. Ahead of ${params.eventDate}, we respectfully note your remaining pledge/levy balance of ${params.formattedOutstanding}. Kindly reach the Treasurer at your convenience. Medaase.`;
  }
}

export function getEventWordingAssistant(settingEnabled: boolean): EventWordingAssistant {
  const envEnabled = import.meta.env.VITE_ENABLE_AI === 'true';
  if (envEnabled && settingEnabled) {
    return new LabelledMockGeminiWordingProvider();
  }
  return new DeterministicGhanaEventWordingProvider();
}

export async function buildRespectfulReminder(params: {
  contributorName: string;
  eventTitle: string;
  outstandingPesewas: number;
  eventDate: string;
  aiWordingEnabled: boolean;
}): Promise<{ text: string; providerLabel: string }> {
  const assistant = getEventWordingAssistant(params.aiWordingEnabled);
  const text = await assistant.draftGentlePledgeReminder({
    contributorName: params.contributorName,
    eventTitle: params.eventTitle,
    formattedOutstanding: formatGHS(params.outstandingPesewas),
    eventDate: params.eventDate,
  });
  return { text, providerLabel: assistant.providerLabel };
}
