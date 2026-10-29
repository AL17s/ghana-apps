import { formatAccraDate, formatGHS } from '@ghana-apps/core';

export interface ReminderDraftInput {
  customerName: string;
  businessName: string;
  balancePesewas: number;
  dueDate: string | null;
  tone: 'FORMAL' | 'FRIENDLY_GHANA';
  useAiMock?: boolean;
}

export interface ReminderDraftOutput {
  provider: 'deterministic-template' | 'mock-gemini-interface';
  message: string;
  disclaimer?: string;
}

/**
 * Generates polite reminder wording using pre-calculated integer pesewa balances.
 * Rule: AI is OFF by default. No Gemini API key is ever embedded in frontend code.
 * Balances are ALWAYS computed by deterministic code first and formatted with formatGHS().
 */
export function generatePoliteReminder(input: ReminderDraftInput): ReminderDraftOutput {
  const formattedAmount = formatGHS(Math.max(0, input.balancePesewas));
  const dueText = input.dueDate ? ` (agreed due date: ${formatAccraDate(input.dueDate)})` : '';

  const aiEnvEnabled = import.meta.env?.VITE_ENABLE_AI === 'true';

  if (input.useAiMock && aiEnvEnabled) {
    return {
      provider: 'mock-gemini-interface',
      message: `Good day ${input.customerName}, warm greetings from ${input.businessName}. Kindly remember your outstanding credit balance of ${formattedAmount}${dueText}. Even a partial MoMo or cash payment at the shop helps us restock for everyone. Medaase paa!`,
      disclaimer:
        'Mock AI provider output (Spark free plan keeps API keys out of browser code). Amount calculated deterministically.',
    };
  }

  if (input.tone === 'FORMAL') {
    return {
      provider: 'deterministic-template',
      message: `Dear ${input.customerName}, this is a polite reminder from ${input.businessName} regarding your current credit balance of ${formattedAmount}${dueText}. Kindly pass by the shop or send a Mobile Money payment at your earliest convenience. Thank you for your continued custom.`,
    };
  }

  return {
    provider: 'deterministic-template',
    message: `Akwaaba / Good day ${input.customerName}, warm greetings from ${input.businessName}. Please this is a gentle reminder of your credit balance of ${formattedAmount}${dueText}. Kindly help us with full or partial payment by cash or MoMo when convenient. Medaase!`,
  };
}
