import { describe, expect, it } from 'vitest';
import {
  buildStorageUploadPath,
  isGeminiProxyConfigured,
  requestGeminiProxy,
  validateStorageUploadFile
} from './v2Client';

describe('@ghana-apps/core v2Client helpers', () => {
  it('keeps Gemini proxy disabled by default and returns null safely without calling fetch', async () => {
    expect(isGeminiProxyConfigured()).toBe(false);
    let called = false;
    const result = await requestGeminiProxy(
      {
        appId: '15-creditbook-gh',
        task: 'draft_reminder',
        prompt: 'Draft polite reminder',
        groundedData: { balancePesewas: 25000 }
      },
      {
        fetcher: async () => {
          called = true;
          throw new Error('Should never fetch when proxy is disabled');
        }
      }
    );
    expect(result).toBeNull();
    expect(called).toBe(false);
  });

  it('validates allowed MIME types, extensions, and byte size limits for Firebase Storage uploads', () => {
    expect(
      validateStorageUploadFile({ name: 'akosua_cv.pdf', type: 'application/pdf', size: 1024 * 500 }, 10 * 1024 * 1024)
    ).toEqual({ valid: true });

    expect(
      validateStorageUploadFile({ name: 'script.exe', type: 'application/x-msdownload', size: 1000 })
    ).toMatchObject({ valid: false });

    expect(
      validateStorageUploadFile({ name: 'huge.png', type: 'image/png', size: 8 * 1024 * 1024 }, 5 * 1024 * 1024)
    ).toMatchObject({ valid: false });
  });

  it('sanitizes and builds tenant/owner-isolated Storage paths', () => {
    const path = buildStorageUploadPath({
      scope: 'private-cv',
      ownerOrTenantId: 'cand_akosua_01',
      recordId: 'cv2026',
      fileName: '../../My Resume (Final).pdf'
    });
    expect(path).toBe('private-cv/cand_akosua_01/cv2026_.._.._My_Resume__Final_.pdf');
    expect(path).not.toContain(' ');
  });
});
