import { beforeEach, describe, expect, it } from 'vitest';
import { SEED_BOOKINGS, SEED_PROFESSIONALS, SEED_QUOTES, SEED_REVIEWS, SEED_USERS } from '../src/data/seedData';
import { summariseRating } from '../src/domain/jobEngine';
import { artisanService } from '../src/services/artisanService';

// The service falls back to localStorage demo mode when Firebase is not configured.
const store = new Map<string, string>();
(globalThis as unknown as { window: unknown }).window = {
  localStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k)
  }
};

beforeEach(() => {
  store.clear();
  artisanService.resetDemo();
});

describe('ArtisanGH seed data is consistent', () => {
  it('every professional has a matching professional user, and bookings match accepted quotes', () => {
    for (const p of SEED_PROFESSIONALS) {
      expect(SEED_USERS.find((u) => u.uid === p.ownerUid)?.role).toBe('professional');
      expect(p.id).toBe(p.ownerUid);
    }
    for (const b of SEED_BOOKINGS) {
      const q = SEED_QUOTES.find((x) => x.id === b.quoteId)!;
      expect(q.status).toBe('accepted');
      expect(b.agreedPesewas).toBe(q.amountPesewas);
      expect(Number.isInteger(b.agreedPesewas)).toBe(true);
    }
  });
  it('every review belongs to a confirmed job', () => {
    for (const r of SEED_REVIEWS) expect(SEED_BOOKINGS.find((b) => b.id === r.bookingId)?.status).toBe('confirmed');
  });
});

describe('ArtisanGH full journey (local demo mode)', () => {
  it('request -> price -> accept -> work -> confirm -> review, with every wrong move refused', async () => {
    // Customer Kwame asks Kofi for a quote.
    await artisanService.requestQuote({ professionalId: 'user-kofi', categoryId: 'cat-electrician', problem: 'Ceiling fan will not spin', area: 'Madina' });
    let snap = await artisanService.loadSnapshot();
    const q = snap.quotes.find((x) => x.problem === 'Ceiling fan will not spin')!;
    expect(q.status).toBe('requested');

    // A customer cannot price their own request.
    await expect(artisanService.respondToQuote(q.id, 100, '')).rejects.toThrow();

    // Kofi prices it. Decimals are refused.
    artisanService.switchDemoRole('professional');
    await expect(artisanService.respondToQuote(q.id, 150.5, '')).rejects.toThrow();
    await artisanService.respondToQuote(q.id, 12_000, 'Parts extra');
    await expect(artisanService.respondToQuote(q.id, 9_000, '')).rejects.toThrow(); // already answered

    // Kofi cannot accept for the customer.
    await expect(artisanService.decideQuote(q.id, 'accepted')).rejects.toThrow();

    // Kwame accepts: a booking at exactly the quoted price appears.
    artisanService.switchDemoRole('customer');
    await artisanService.decideQuote(q.id, 'accepted');
    snap = await artisanService.loadSnapshot();
    const booking = snap.bookings.find((b) => b.id === q.id)!;
    expect(booking.status).toBe('booked');
    expect(booking.agreedPesewas).toBe(12_000);

    // The customer cannot confirm early, and cannot review early.
    await expect(artisanService.advanceBooking(booking.id, 'confirmed')).rejects.toThrow();
    await expect(artisanService.submitReview(booking.id, 5, 'Too early')).rejects.toThrow();

    // Kofi works the job. He cannot confirm it himself.
    artisanService.switchDemoRole('professional');
    await artisanService.advanceBooking(booking.id, 'in_progress');
    await artisanService.advanceBooking(booking.id, 'completed_by_pro');
    await expect(artisanService.advanceBooking(booking.id, 'confirmed')).rejects.toThrow();

    // Kwame confirms, then reviews once.
    artisanService.switchDemoRole('customer');
    await artisanService.advanceBooking(booking.id, 'confirmed');
    await expect(artisanService.submitReview(booking.id, 6, '')).rejects.toThrow();
    await artisanService.submitReview(booking.id, 4, 'Fixed it in an hour.');
    await expect(artisanService.submitReview(booking.id, 1, 'Second try')).rejects.toThrow();

    snap = await artisanService.loadSnapshot();
    const rating = summariseRating(snap.reviews.filter((r) => r.professionalId === 'user-kofi'));
    expect(rating.count).toBe(2); // one seeded 5-star + this 4-star
    expect(rating.average).toBe(4.5);
  });

  it('keeps staff-only actions away from ordinary users, and logs every staff action', async () => {
    await expect(artisanService.decideVerification('user-abena', 'approved', 'x')).rejects.toThrow();
    await expect(artisanService.setUserStatus('user-nii', 'suspended', 'x')).rejects.toThrow();

    artisanService.switchDemoRole('moderator');
    await artisanService.decideVerification('user-abena', 'approved', 'Ghana Card checked');
    await expect(artisanService.setUserStatus('user-nii', 'suspended', 'x')).rejects.toThrow(); // admin only
    await artisanService.setReviewStatus('q-seed-3', 'hidden', 'Spam test');

    artisanService.switchDemoRole('administrator');
    await artisanService.setUserStatus('user-nii', 'suspended', 'Repeated no-shows');
    await expect(artisanService.setUserStatus('user-admin', 'suspended', 'self')).rejects.toThrow();

    const snap = await artisanService.loadSnapshot();
    expect(snap.professionals.find((p) => p.id === 'user-abena')?.verificationStatus).toBe('verified');
    expect(snap.professionals.find((p) => p.id === 'user-nii')?.verificationStatus).toBe('suspended');
    expect(snap.actions.slice(0, 3).map((a) => a.actionType)).toEqual(['user_suspended', 'review_hidden', 'verification_approved']);
  });

  it('refuses to quote a suspended professional', async () => {
    artisanService.switchDemoRole('administrator');
    await artisanService.setUserStatus('user-nii', 'suspended', 'Test');
    artisanService.switchDemoRole('customer');
    await expect(artisanService.requestQuote({ professionalId: 'user-nii', categoryId: 'cat-plumber', problem: 'Blocked drain outside', area: 'Madina' })).rejects.toThrow();
  });
});
