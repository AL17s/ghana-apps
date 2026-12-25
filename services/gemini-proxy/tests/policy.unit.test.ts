import { describe, expect, it } from 'vitest';
import {
  SlidingWindowRateLimiter,
  evaluateRequestPolicy
} from '../src/policy';

describe('Cloud Run Gemini Proxy — Grounded Policies & Safety Refusals', () => {
  it('blocks requests for no-AI apps (#05 QueueGH, #13 UtilityWatch, #16 SusuManager, #19 DeliveryAddress)', () => {
    for (const appId of ['05-queuegh', '13-utilitywatch-gh', '16-susu-manager-ghana', '19-deliveryaddress-gh']) {
      const res = evaluateRequestPolicy({ appId, task: 'chat', prompt: 'Hello' });
      expect(res.allowed).toBe(false);
      expect(res.statusCode).toBe(403);
      expect(res.reason).toBe('AI_DISABLED_BY_PRODUCT_SPEC');
    }
  });

  it('refuses safety-critical electrical/gas/structural queries on ArtisanGH before calling Gemini', () => {
    const res = evaluateRequestPolicy({
      appId: '11-artisangh',
      task: 'classify',
      prompt: 'My meter box is shooting sparks and there is an exposed wire.'
    });
    expect(res.allowed).toBe(false);
    expect(res.refusalText).toMatch(/SAFETY NOTICE/i);
  });

  it('refuses goro/bribe shortcuts on GovGuide GH and clinical dosage questions on MedFind Ghana', () => {
    const gov = evaluateRequestPolicy({
      appId: '08-govguide-gh',
      task: 'qa',
      prompt: 'How much for goro boys fast passport?'
    });
    expect(gov.allowed).toBe(false);
    expect(gov.refusalText).toMatch(/not yet verified/);

    const med = evaluateRequestPolicy({
      appId: '06-medfind-ghana',
      task: 'spelling',
      prompt: 'What dosage of amoxicillin should I take?'
    });
    expect(med.allowed).toBe(false);
    expect(med.refusalText).toMatch(/licensed pharmacist/i);
  });

  it('forces unverified tag policy on FloodWatch Ghana and enforces sliding-window rate limits', () => {
    const flood = evaluateRequestPolicy({
      appId: '18-floodwatch-ghana',
      task: 'severity',
      prompt: 'Water covering road wheel height at Odawna.'
    });
    expect(flood.allowed).toBe(true);
    expect(flood.forceUnverifiedLabel).toBe('unverified');

    const limiter = new SlidingWindowRateLimiter(2);
    expect(limiter.allow('uid-1', 1000)).toBe(true);
    expect(limiter.allow('uid-1', 2000)).toBe(true);
    expect(limiter.allow('uid-1', 3000)).toBe(false);
    expect(limiter.allow('uid-1', 62_000)).toBe(true);
  });
});
