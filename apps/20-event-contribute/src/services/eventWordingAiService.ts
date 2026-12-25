import { formatGHS, isGeminiProxyConfigured, requestGeminiProxy } from '@ghana-apps/core';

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

class CloudRunOrMockEventWordingProvider implements EventWordingAssistant {
  readonly providerLabel = isGeminiProxyConfigured()
    ? 'Cloud Run Gemini Wording Assistant (Deterministic Totals Only)'
    : 'Mock Gemini Wording Preview (Set VITE_GEMINI_PROXY_URL for Cloud Run)';

  async draftAppreciationMessage(params: {
    contributorName: string;
    eventTitle: string;
    formattedAmount: string;
    receiptNumber: string;
  }): Promise<string> {
    const proxyRes = await requestGeminiProxy({
      appId: '20-event-contribute',
      task: 'draft_appreciation',
      prompt: 'Draft a respectful Ghanaian family event thank-you note quoting exact amount and receipt.',
      groundedData: params,
    });
    if (proxyRes) return proxyRes.text;
    return `[Mock AI Wording Preview] Dear ${params.contributorName}, yɛda ase paa! The committee for ${params.eventTitle} warmly confirms your generous contribution of ${params.formattedAmount} under Receipt ${params.receiptNumber}. Safe travels and blessings.`;
  }

  async draftGentlePledgeReminder(params: {
    contributorName: string;
    eventTitle: string;
    formattedOutstanding: string;
    eventDate: string;
  }): Promise<string> {
    const proxyRes = await requestGeminiProxy({
      appId: '20-event-contribute',
      task: 'draft_pledge_reminder',
      prompt: 'Draft a gentle, culturally respectful Ghanaian committee pledge reminder quoting exact balance.',
      groundedData: params,
    });
    if (proxyRes) return proxyRes.text;
    return `[Mock AI Wording Preview] Dear ${params.contributorName}, peaceful greetings from the ${params.eventTitle} committee. Ahead of ${params.eventDate}, we respectfully note your remaining pledge/levy balance of ${params.formattedOutstanding}. Kindly reach the Treasurer at your convenience. Medaase.`;
  }
}

export function getEventWordingAssistant(settingEnabled: boolean): EventWordingAssistant {
  const envEnabled = import.meta.env.VITE_ENABLE_AI === 'true';
  if (envEnabled && settingEnabled) {
    return new CloudRunOrMockEventWordingProvider();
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
