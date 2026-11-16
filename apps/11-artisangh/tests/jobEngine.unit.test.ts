import { describe, expect, it } from 'vitest';
import {
  canMoveBooking,
  canMoveQuote,
  canReview,
  classifyProblem,
  compareQuotes,
  searchProfessionals,
  summariseRating,
  verificationBadge
} from '../src/domain/jobEngine';
import type { Booking, Professional, Quote, Review } from '../src/types';

const T = '2026-11-03T10:00:00.000Z';
const q = (id: string, status: Quote['status'], amountPesewas?: number): Quote => ({
  id, customerUid: 'c1', professionalId: id, categoryId: 'cat-plumber', problem: 'Leaking tap in kitchen', area: 'Madina',
  status, amountPesewas, createdAt: T, updatedAt: T
});
const rev = (id: string, stars: number, status: Review['status'] = 'visible'): Review => ({
  id, bookingId: id, customerUid: 'c1', professionalId: 'p1', stars, text: '', status, createdAt: T
});
const pro = (id: string, name: string, v: Professional['verificationStatus'], extra: Partial<Professional> = {}): Professional => ({
  id, ownerUid: id, businessName: name, bio: 'Experienced and tidy', categoryIds: ['cat-plumber'], areas: ['Madina'],
  phone: '0244000000', verificationStatus: v, createdAt: T, updatedAt: T, ...extra
});

describe('ArtisanGH job workflow', () => {
  it('lets only the right person move a quote, and never backwards', () => {
    expect(canMoveQuote('professional', 'requested', 'quoted')).toBe(true);
    expect(canMoveQuote('customer', 'requested', 'quoted')).toBe(false);
    expect(canMoveQuote('customer', 'quoted', 'accepted')).toBe(true);
    expect(canMoveQuote('professional', 'quoted', 'accepted')).toBe(false);
    expect(canMoveQuote('customer', 'accepted', 'quoted')).toBe(false);
  });

  it('only the customer can confirm completion, and only after the professional marks it done', () => {
    expect(canMoveBooking('professional', 'booked', 'in_progress')).toBe(true);
    expect(canMoveBooking('professional', 'in_progress', 'completed_by_pro')).toBe(true);
    expect(canMoveBooking('professional', 'completed_by_pro', 'confirmed')).toBe(false);
    expect(canMoveBooking('customer', 'completed_by_pro', 'confirmed')).toBe(true);
    expect(canMoveBooking('customer', 'booked', 'confirmed')).toBe(false);
    expect(canMoveBooking('customer', 'in_progress', 'cancelled')).toBe(false);
  });

  it('allows a review only on a confirmed job, by that customer, once', () => {
    const b: Booking = { id: 'b1', quoteId: 'b1', customerUid: 'c1', professionalId: 'p1', agreedPesewas: 15000, status: 'confirmed', createdAt: T, updatedAt: T };
    expect(canReview(b, 'c1', [])).toBe(true);
    expect(canReview(b, 'c2', [])).toBe(false);
    expect(canReview({ ...b, status: 'completed_by_pro' }, 'c1', [])).toBe(false);
    expect(canReview(b, 'c1', [rev('b1', 5)])).toBe(false);
  });
});

describe('ArtisanGH quote comparison', () => {
  it('sorts by price in integer pesewas and shows the extra cost over the lowest quote', () => {
    const rows = compareQuotes([q('a', 'quoted', 20_000), q('b', 'quoted', 15_000), q('c', 'requested'), q('d', 'quoted', 18_000)]);
    expect(rows.map((r) => r.quote.id)).toEqual(['b', 'd', 'a']);
    expect(rows[0].isLowest).toBe(true);
    expect(rows[1].extraPesewas).toBe(3_000);
    expect(rows[1].extraPercent).toBe(20);
    expect(rows[2].extraPercent).toBe(33);
  });
  it('returns nothing when no professional has quoted yet', () => {
    expect(compareQuotes([q('a', 'requested')])).toEqual([]);
  });
});

describe('ArtisanGH ratings and verification', () => {
  it('counts only visible reviews', () => {
    const s = summariseRating([rev('1', 5), rev('2', 4), rev('3', 1, 'hidden')]);
    expect(s.count).toBe(2);
    expect(s.average).toBe(4.5);
    expect(summariseRating([]).average).toBeNull();
  });
  it('labels every verification state clearly', () => {
    expect(verificationBadge('verified').label).toBe('Verified');
    expect(verificationBadge('unverified').label).toBe('Not yet verified');
    expect(verificationBadge('pending').tone).toBe('warning');
    expect(verificationBadge('suspended').tone).toBe('danger');
  });
});

describe('ArtisanGH search', () => {
  const list = [
    pro('p1', 'Zed Plumbing', 'unverified'),
    pro('p2', 'Ama Pipes', 'verified'),
    pro('p3', 'Kojo Water Works', 'verified'),
    pro('p4', 'Banned Plumbers', 'suspended'),
    pro('p5', 'Kasoa Taps', 'verified', { areas: ['Kasoa'] })
  ];
  const rating = (id: string) => (id === 'p3' ? { count: 3, average: 4.8, label: '' } : { count: 0, average: null, label: '' });
  it('lists verified first, then by rating, and never lists suspended accounts', () => {
    const r = searchProfessionals(list, { categoryId: 'cat-plumber', area: 'Madina' }, rating);
    expect(r.map((p) => p.id)).toEqual(['p3', 'p2', 'p1']);
  });
  it('filters by area and text', () => {
    expect(searchProfessionals(list, { area: 'Kasoa' }, rating).map((p) => p.id)).toEqual(['p5']);
    expect(searchProfessionals(list, { text: 'pipes' }, rating).map((p) => p.id)).toEqual(['p2']);
  });
});

describe('ArtisanGH problem classifier (no AI, no diagnosis)', () => {
  it('suggests a category from plain words', () => {
    expect(classifyProblem('my kitchen tap is dripping').categoryId).toBe('cat-plumber');
    expect(classifyProblem('need a dress sewn in kente').categoryId).toBe('cat-tailor');
  });
  it('refuses to suggest or diagnose safety-critical problems', () => {
    for (const text of ['I smell gas in the kitchen', 'socket is sparking', 'there are exposed wires', 'crack in the wall of my room', 'the roof is sagging', 'the ceiling is caving in', 'it smells like gas']) {
      const r = classifyProblem(text);
      expect(r.safetyCritical).toBe(true);
      expect(r.categoryId).toBeNull();
    }
  });
  it('does not guess when it is unsure', () => {
    expect(classifyProblem('something is wrong').categoryId).toBeNull();
  });
});
