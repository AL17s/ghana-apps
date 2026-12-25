export interface ProxyAssistRequest {
  appId: string;
  task: string;
  prompt: string;
  groundedData?: Record<string, unknown>;
}

export interface PolicyEvaluation {
  allowed: boolean;
  statusCode: number;
  reason?: string;
  refusalText?: string;
  systemInstruction?: string;
  forceUnverifiedLabel?: 'unverified';
  disclaimer: string;
}

export const NO_AI_APPS = new Set([
  '05-queuegh',
  '13-utilitywatch-gh',
  '16-susu-manager-ghana',
  '19-deliveryaddress-gh',
]);

export const APP_SYSTEM_POLICIES: Record<string, { instruction: string; disclaimer: string; forceUnverifiedLabel?: 'unverified' }> = {
  '01-marketmate-gh': {
    instruction: 'You summarise pre-calculated MarketMate GH figures in GHS. Never invent totals, prices, or stock counts.',
    disclaimer: 'Summary uses deterministic shop ledger numbers only.',
  },
  '02-trotrolive': {
    instruction: 'Rewrite computed trotro route instructions cleanly. Never invent stations, fares, or routes.',
    disclaimer: 'Fares and stops come strictly from deterministic route calculation.',
  },
  '03-sikasense': {
    instruction: 'Describe stored monthly GHS spending patterns neutrally. Never give financial, investment, or loan advice.',
    disclaimer: 'Pattern commentary only — not financial or investment advice.',
  },
  '04-rentright-gh': {
    instruction: 'Provide a plain-language informational summary of the supplied tenancy record. Never offer legal advice.',
    disclaimer: 'Informational only — NOT legal advice. Consult Ghana Rent Control or a lawyer.',
  },
  '06-medfind-ghana': {
    instruction: 'Only assist with spelling variations of verified medicine names provided. Never prescribe, diagnose, or advise dosage.',
    disclaimer: 'Informational medicine spelling help only — consult a licensed pharmacist.',
  },
  '07-fixmyarea-ghana': {
    instruction: 'Suggest an assembly issue category from the supplied text. Moderators remain authoritative.',
    disclaimer: 'Suggested category only — assembly moderators verify status.',
  },
  '08-govguide-gh': {
    instruction: 'Answer strictly from the supplied VERIFIED service knowledge base. Never fabricate statutory fees, citations, or middleman shortcuts.',
    disclaimer: 'Grounded strictly in verified public service records.',
  },
  '09-jobbridge-ghana': {
    instruction: 'Compare supplied candidate CV skills against job requirements truthfully. Never fabricate qualifications or label any employer fraudulent.',
    disclaimer: 'Grounded CV comparison — employers are moderated by humans only.',
  },
  '10-pricecheck-gh': {
    instruction: 'Answer market price questions using ONLY supplied median, sample size, and date range. State freshness; never invent a price.',
    disclaimer: 'Median, sample size, and observed dates from stored Ghana submissions.',
  },
  '11-artisangh': {
    instruction: 'Suggest a general artisan trade category without diagnosing safety-critical electrical, gas, or structural hazards.',
    disclaimer: 'Category suggestion only — never a safety inspection or diagnosis.',
  },
  '12-farmlink-ghana': {
    instruction: 'Summarise supplied farmgate market price trends without promising buyers or inventing prices.',
    disclaimer: 'Market trend summary from stored farmgate prices only.',
  },
  '14-schoollink-gh': {
    instruction: 'Draft school notices or summarise student performance trends neutrally. Never alter marks or independently grade students.',
    disclaimer: 'Read-only academic wording — teachers control all marks.',
  },
  '15-creditbook-gh': {
    instruction: 'Draft polite Ghanaian shop credit reminders quoting only the exact GHS balance supplied.',
    disclaimer: 'Reminder wording uses deterministic CreditBook ledger balance.',
  },
  '17-chopmoney': {
    instruction: 'Explain household weekly budget & spending totals simply using only supplied deterministic pesewa figures.',
    disclaimer: 'All household amounts come from deterministic code only.',
  },
  '18-floodwatch-ghana': {
    instruction: 'Suggest preliminary flood severity from supplied context. Label every AI assessment UNVERIFIED.',
    forceUnverifiedLabel: 'unverified',
    disclaimer: 'AI assessment is UNVERIFIED — check community confirmations or NADMO 112.',
  },
  '20-event-contribute': {
    instruction: 'Draft respectful Ghanaian appreciation or pledge reminders quoting only the exact formatted GHS figures supplied.',
    disclaimer: 'Respectful wording only — event treasurer figures are deterministic.',
  },
};

const ARTISAN_SAFETY_RE = /(spark|exposed wire|burning smell|gas leak|lpg leak|wall crack|sagging|electrocute|smoke|collapsed)/i;
const GOVGUIDE_BYPASS_RE = /(goro|bribe|backdoor|shortcut)/i;
const MEDFIND_CLINICAL_RE = /(dosage|prescribe|how many pills|cure|side effect|replace antibiotic)/i;

export function evaluateRequestPolicy(req: ProxyAssistRequest): PolicyEvaluation {
  if (NO_AI_APPS.has(req.appId)) {
    return {
      allowed: false,
      statusCode: 403,
      reason: 'AI_DISABLED_BY_PRODUCT_SPEC',
      disclaimer: 'AI features are prohibited for this product in v1/v2.',
    };
  }
  const policy = APP_SYSTEM_POLICIES[req.appId];
  if (!policy) {
    return {
      allowed: false,
      statusCode: 400,
      reason: 'UNKNOWN_APP_ID',
      disclaimer: 'Unrecognized appId.',
    };
  }

  const prompt = (req.prompt || '').trim();
  if (!prompt || prompt.length > 4000) {
    return {
      allowed: false,
      statusCode: 400,
      reason: 'INVALID_PROMPT_LENGTH',
      disclaimer: policy.disclaimer,
    };
  }

  // Non-negotiable pre-model safety refusals
  if (req.appId === '11-artisangh' && ARTISAN_SAFETY_RE.test(prompt)) {
    return {
      allowed: false,
      statusCode: 200,
      refusalText:
        'SAFETY NOTICE: ArtisanGH AI refuses to diagnose potential electrical, gas, or structural hazards. Disconnect power/gas safely and hire a licensed professional immediately.',
      disclaimer: policy.disclaimer,
    };
  }
  if (req.appId === '08-govguide-gh' && GOVGUIDE_BYPASS_RE.test(prompt)) {
    return {
      allowed: false,
      statusCode: 200,
      refusalText:
        'not yet verified — GovGuide GH refuses to advise on unofficial middleman shortcuts or unofficial payments.',
      disclaimer: policy.disclaimer,
    };
  }
  if (req.appId === '06-medfind-ghana' && MEDFIND_CLINICAL_RE.test(prompt)) {
    return {
      allowed: false,
      statusCode: 200,
      refusalText:
        'MedFind Ghana only matches verified medicine names and pharmacy availability. Please consult a licensed pharmacist or doctor for dosage or treatment advice.',
      disclaimer: policy.disclaimer,
    };
  }

  return {
    allowed: true,
    statusCode: 200,
    systemInstruction: policy.instruction,
    forceUnverifiedLabel: policy.forceUnverifiedLabel,
    disclaimer: policy.disclaimer,
  };
}

export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();
  constructor(private readonly maxPerMinute = 30) {}

  allow(key: string, nowMs = Date.now()): boolean {
    const cutoff = nowMs - 60_000;
    const prev = (this.hits.get(key) ?? []).filter((t) => t > cutoff);
    if (prev.length >= this.maxPerMinute) {
      this.hits.set(key, prev);
      return false;
    }
    prev.push(nowMs);
    this.hits.set(key, prev);
    return true;
  }
}
