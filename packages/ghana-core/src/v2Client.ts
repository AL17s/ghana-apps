export interface GeminiProxyRequest {
  appId: string;
  task: string;
  prompt: string;
  groundedData: Record<string, unknown>;
}

export interface GeminiProxyResponse {
  ok: boolean;
  appId: string;
  task: string;
  text: string;
  model: string;
  unverifiedLabel?: 'unverified';
  disclaimer: string;
}

export interface StorageUploadValidation {
  valid: boolean;
  reason?: string;
}

const ALLOWED_EXTENSIONS = new Set(['pdf', 'jpg', 'jpeg', 'png', 'webp']);
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

/**
 * Reads opt-in v2 environment flags cleanly without throwing in Node/SSR test environments.
 */
function readEnvFlag(name: string): string {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  return env?.[name]?.trim() ?? '';
}

export function isGeminiProxyConfigured(): boolean {
  const aiEnabled = readEnvFlag('VITE_ENABLE_AI') === 'true';
  const proxyUrl = readEnvFlag('VITE_GEMINI_PROXY_URL');
  if (!aiEnabled || !proxyUrl) return false;
  return /^https:\/\//.test(proxyUrl) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(proxyUrl);
}

export function isStorageFeatureEnabled(): boolean {
  return readEnvFlag('VITE_ENABLE_STORAGE') === 'true';
}

/**
 * Calls the server-side Cloud Run Gemini proxy ONLY when both `VITE_ENABLE_AI=true`
 * and `VITE_GEMINI_PROXY_URL` are configured. Returns `null` cleanly when disabled,
 * offline, or unreachable so the app always drops back to deterministic code.
 */
export async function requestGeminiProxy(
  payload: GeminiProxyRequest,
  options?: { idToken?: string; timeoutMs?: number; fetcher?: typeof fetch }
): Promise<GeminiProxyResponse | null> {
  if (!isGeminiProxyConfigured()) return null;
  const baseUrl = readEnvFlag('VITE_GEMINI_PROXY_URL').replace(/\/+$/, '');
  const fetchFn = options?.fetcher ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options?.timeoutMs ?? 8000);
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (options?.idToken) {
      headers.Authorization = `Bearer ${options.idToken}`;
    }
    const res = await fetchFn(`${baseUrl}/v1/assist`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as GeminiProxyResponse;
    if (!data || typeof data.text !== 'string' || !data.text.trim()) return null;
    return data;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export function validateStorageUploadFile(
  file: { name: string; type: string; size: number },
  maxBytes = 5 * 1024 * 1024
): StorageUploadValidation {
  const cleanName = file.name.trim();
  const ext = cleanName.includes('.') ? cleanName.split('.').pop()?.toLowerCase() ?? '' : '';
  if (!ALLOWED_EXTENSIONS.has(ext) || (file.type && !ALLOWED_MIME_TYPES.has(file.type))) {
    return { valid: false, reason: 'Only PDF, JPG, PNG, or WEBP files are accepted.' };
  }
  if (file.size <= 0 || file.size > maxBytes) {
    const mb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    return { valid: false, reason: `File size must be between 1 byte and ${mb} MB.` };
  }
  return { valid: true };
}

export function sanitizeStorageFileName(fileName: string): string {
  const clean = fileName.trim().replace(/[^a-zA-Z0-9._-]/g, '_');
  return clean.slice(-80) || 'upload.bin';
}

export function buildStorageUploadPath(params: {
  scope: 'private-cv' | 'receipts' | 'flood-photos' | 'civic-photos' | 'artisan-portfolio';
  ownerOrTenantId: string;
  recordId: string;
  fileName: string;
}): string {
  const owner = params.ownerOrTenantId.replace(/[^a-zA-Z0-9_-]/g, '');
  const rec = params.recordId.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeFile = sanitizeStorageFileName(params.fileName);
  return `${params.scope}/${owner}/${rec}_${safeFile}`;
}
