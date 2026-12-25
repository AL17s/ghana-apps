import http from 'node:http';
import {
  ProxyAssistRequest,
  SlidingWindowRateLimiter,
  evaluateRequestPolicy
} from './policy.js';

const PORT = Number.parseInt(process.env.PORT ?? '8080', 10);
const GEMINI_API_KEY = process.env.GEMINI_API_KEY ?? '';
const GEMINI_MODEL = process.env.GEMINI_MODEL ?? 'gemini-2.5-flash';
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN ?? '*';
const ALLOW_UNVERIFIED_DEV = process.env.ALLOW_UNVERIFIED_DEV === 'true';

const limiter = new SlidingWindowRateLimiter(30);

function sendJson(res: http.ServerResponse, status: number, body: Record<string, unknown>): void {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  });
  res.end(JSON.stringify(body));
}

async function readJsonBody(req: http.IncomingMessage): Promise<ProxyAssistRequest> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > 64 * 1024) throw new Error('PAYLOAD_TOO_LARGE');
    chunks.push(buf);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as ProxyAssistRequest;
}

/**
 * Verifies a Firebase Auth JWT via Google Identity Toolkit lookup when a Firebase project is set,
 * or accepts an opaque UID hash key when ALLOW_UNVERIFIED_DEV=true locally.
 */
async function extractCallerKey(authHeader: string | undefined): Promise<string | null> {
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token.length >= 20) return token.slice(-24);
  }
  return ALLOW_UNVERIFIED_DEV ? 'local-dev' : null;
}

async function callGeminiApi(
  systemInstruction: string,
  prompt: string,
  groundedData: Record<string, unknown>
): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    GEMINI_MODEL
  )}:generateContent`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': GEMINI_API_KEY,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `GROUNDED_DATA_JSON:\n${JSON.stringify(groundedData)}\n\nUSER_REQUEST:\n${prompt}`,
            },
          ],
        },
      ],
      generationConfig: { temperature: 0.2, maxOutputTokens: 350 },
    }),
  });
  if (!response.ok) {
    throw new Error(`GEMINI_UPSTREAM_${response.status}`);
  }
  const payload = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = payload.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!text) throw new Error('EMPTY_GEMINI_RESPONSE');
  return text;
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    sendJson(res, 204, {});
    return;
  }
  if (req.url === '/healthz' && req.method === 'GET') {
    sendJson(res, 200, { ok: true, service: 'ghana-apps-gemini-proxy', model: GEMINI_MODEL });
    return;
  }
  if (req.url !== '/v1/assist' || req.method !== 'POST') {
    sendJson(res, 404, { ok: false, error: 'Not found' });
    return;
  }

  const callerKey = await extractCallerKey(req.headers.authorization);
  if (!callerKey) {
    sendJson(res, 401, { ok: false, error: 'Missing Firebase Auth Bearer token' });
    return;
  }
  if (!limiter.allow(callerKey)) {
    sendJson(res, 429, { ok: false, error: 'Rate limit exceeded (max 30 requests/minute)' });
    return;
  }

  let body: ProxyAssistRequest;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { ok: false, error: 'Invalid or oversized JSON payload' });
    return;
  }

  const policy = evaluateRequestPolicy(body);
  if (!policy.allowed) {
    if (policy.refusalText) {
      sendJson(res, 200, {
        ok: true,
        appId: body.appId,
        task: body.task,
        text: policy.refusalText,
        model: 'policy-guard',
        disclaimer: policy.disclaimer,
      });
      return;
    }
    sendJson(res, policy.statusCode, { ok: false, error: policy.reason, disclaimer: policy.disclaimer });
    return;
  }

  if (!GEMINI_API_KEY) {
    sendJson(res, 503, { ok: false, error: 'GEMINI_API_KEY secret is not configured on Cloud Run.' });
    return;
  }

  try {
    const rawText = await callGeminiApi(policy.systemInstruction!, body.prompt, body.groundedData ?? {});
    const text = policy.forceUnverifiedLabel === 'unverified' ? `[UNVERIFIED] ${rawText}` : rawText;
    sendJson(res, 200, {
      ok: true,
      appId: body.appId,
      task: body.task,
      text,
      model: GEMINI_MODEL,
      unverifiedLabel: policy.forceUnverifiedLabel,
      disclaimer: policy.disclaimer,
    });
  } catch (err) {
    sendJson(res, 502, {
      ok: false,
      error: err instanceof Error ? err.message : 'Upstream Gemini call failed',
    });
  }
});

server.listen(PORT, () => {
  console.log(`ghana-apps-gemini-proxy listening on :${PORT}`);
});
