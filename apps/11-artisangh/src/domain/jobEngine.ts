import { multiplyPesewas } from '@ghana-apps/core';
import {
  ArtisanRole,
  Booking,
  BookingStatus,
  Professional,
  Quote,
  QuoteStatus,
  Review,
  VerificationStatus
} from '../types';

/* ------------------------------------------------------------------ *
 * Job workflow. Who may move a quote or a booking to which state.
 * The Firestore rules enforce the same table (see firestore.rules).
 * ------------------------------------------------------------------ */

type Actor = 'customer' | 'professional';

const QUOTE_MOVES: Record<Actor, Partial<Record<QuoteStatus, QuoteStatus[]>>> = {
  professional: { requested: ['quoted'] },
  customer: { quoted: ['accepted', 'declined'] }
};

const BOOKING_MOVES: Record<Actor, Partial<Record<BookingStatus, BookingStatus[]>>> = {
  professional: { booked: ['in_progress', 'cancelled'], in_progress: ['completed_by_pro'] },
  customer: { booked: ['cancelled'], completed_by_pro: ['confirmed'] }
};

export function canMoveQuote(actor: Actor, from: QuoteStatus, to: QuoteStatus): boolean {
  return (QUOTE_MOVES[actor][from] ?? []).includes(to);
}

export function canMoveBooking(actor: Actor, from: BookingStatus, to: BookingStatus): boolean {
  return (BOOKING_MOVES[actor][from] ?? []).includes(to);
}

/** A review is allowed only on a job the customer has confirmed as completed, by that customer, once. */
export function canReview(booking: Booking, customerUid: string, existing: readonly Review[]): boolean {
  return (
    booking.status === 'confirmed' &&
    booking.customerUid === customerUid &&
    !existing.some((r) => r.bookingId === booking.id)
  );
}

export function actorFor(role: ArtisanRole): Actor | null {
  return role === 'customer' || role === 'professional' ? role : null;
}

/* ------------------------------------------------------------------ *
 * Quote comparison. Integer pesewas only.
 * ------------------------------------------------------------------ */

export interface QuoteComparisonRow {
  quote: Quote;
  amountPesewas: number;
  isLowest: boolean;
  /** Extra cost over the lowest quote, in pesewas. */
  extraPesewas: number;
  /** Whole-number percent above the lowest quote (0 for the lowest). */
  extraPercent: number;
}

export function compareQuotes(quotes: readonly Quote[]): QuoteComparisonRow[] {
  const priced = quotes.filter(
    (q): q is Quote & { amountPesewas: number } =>
      (q.status === 'quoted' || q.status === 'accepted') && typeof q.amountPesewas === 'number' && q.amountPesewas > 0
  );
  if (priced.length === 0) return [];
  const sorted = [...priced].sort((a, b) => a.amountPesewas - b.amountPesewas || a.createdAt.localeCompare(b.createdAt));
  const lowest = sorted[0].amountPesewas;
  return sorted.map((q) => {
    const extra = q.amountPesewas - lowest;
    return {
      quote: q,
      amountPesewas: q.amountPesewas,
      isLowest: extra === 0,
      extraPesewas: extra,
      extraPercent: Math.round(multiplyPesewas(extra, 100) / lowest)
    };
  });
}

/* ------------------------------------------------------------------ *
 * Ratings. Only visible reviews count. Average in tenths, integer maths.
 * ------------------------------------------------------------------ */

export interface RatingSummary {
  count: number;
  /** e.g. 4.5, or null when there are no visible reviews. */
  average: number | null;
  label: string;
}

export function summariseRating(reviews: readonly Review[]): RatingSummary {
  const visible = reviews.filter((r) => r.status === 'visible');
  if (visible.length === 0) return { count: 0, average: null, label: 'No verified reviews yet' };
  const sum = visible.reduce((s, r) => s + r.stars, 0);
  const average = Math.round((sum * 10) / visible.length) / 10;
  return {
    count: visible.length,
    average,
    label: `${average.toFixed(1)} / 5 from ${visible.length} verified job${visible.length === 1 ? '' : 's'}`
  };
}

/* ------------------------------------------------------------------ *
 * Verification badge. Unverified professionals stay visible but are clearly labelled.
 * ------------------------------------------------------------------ */

export interface VerificationBadge {
  label: string;
  tone: 'success' | 'warning' | 'danger' | 'neutral';
  description: string;
}

export function verificationBadge(status: VerificationStatus): VerificationBadge {
  switch (status) {
    case 'verified':
      return { label: 'Verified', tone: 'success', description: 'ArtisanGH staff checked this professional’s identity documents.' };
    case 'pending':
      return { label: 'Verification pending', tone: 'warning', description: 'Documents submitted and waiting for review.' };
    case 'suspended':
      return { label: 'Suspended', tone: 'danger', description: 'This account is suspended and cannot take new jobs.' };
    default:
      return { label: 'Not yet verified', tone: 'neutral', description: 'Identity has not been checked. Ask for references before you book.' };
  }
}

/* ------------------------------------------------------------------ *
 * Search. Verified first, then rating, then name. Suspended never listed.
 * ------------------------------------------------------------------ */

export interface SearchFilters {
  categoryId?: string;
  area?: string;
  text?: string;
}

export function searchProfessionals(
  professionals: readonly Professional[],
  filters: SearchFilters,
  ratingFor: (professionalId: string) => RatingSummary
): Professional[] {
  const text = (filters.text ?? '').trim().toLowerCase();
  const area = (filters.area ?? '').trim().toLowerCase();
  return professionals
    .filter((p) => p.verificationStatus !== 'suspended')
    .filter((p) => !filters.categoryId || p.categoryIds.includes(filters.categoryId))
    .filter((p) => !area || p.areas.some((a) => a.toLowerCase() === area))
    .filter((p) => !text || p.businessName.toLowerCase().includes(text) || p.bio.toLowerCase().includes(text))
    .sort((a, b) => {
      const v = Number(b.verificationStatus === 'verified') - Number(a.verificationStatus === 'verified');
      if (v !== 0) return v;
      const ra = ratingFor(a.id).average ?? 0;
      const rb = ratingFor(b.id).average ?? 0;
      if (rb !== ra) return rb - ra;
      return a.businessName.localeCompare(b.businessName);
    });
}

/* ------------------------------------------------------------------ *
 * Problem classifier (deterministic fallback; AI is off by default).
 * It only suggests a category. It never diagnoses, and for safety-critical
 * problems it refuses to suggest anything and tells the person to get help.
 * ------------------------------------------------------------------ */

const KEYWORDS: Record<string, string[]> = {
  'cat-electrician': ['socket', 'wiring', 'bulb', 'switch', 'breaker', 'power outlet', 'light not', 'fan'],
  'cat-plumber': ['tap', 'pipe', 'toilet', 'drain', 'sink', 'water pump', 'tank', 'shower'],
  'cat-carpenter': ['door', 'wardrobe', 'cabinet', 'window frame', 'table', 'wood', 'bed frame'],
  'cat-mechanic': ['car', 'engine', 'brake', 'battery', 'tyre', 'gearbox', 'taxi', 'trotro'],
  'cat-mason': ['plaster', 'block', 'tiles', 'cement', 'floor', 'fence', 'paint'],
  'cat-cleaner': ['clean', 'cleaning', 'laundry', 'sweep'],
  'cat-tailor': ['dress', 'sew', 'kente', 'uniform', 'trousers', 'alteration', 'shirt']
};

const SAFETY_CRITICAL =
  /(smell(s|ing)?\s+(of\s+|like\s+)?(gas|burning))|gas\s+(leak|smell)|lpg\s+leak|spark(s|ing)?|exposed\s+wires?|electric\s+shock|crack(s|ed|ing)?\s+(in|on)\s+(the\s+)?(wall|beam|pillar|ceiling)|sagging\s+(roof|ceiling)|(roof|ceiling)\s+(is\s+|are\s+)?(sagging|caving|falling)|collaps/i;

export interface ClassifyResult {
  categoryId: string | null;
  safetyCritical: boolean;
  message: string;
}

export function classifyProblem(text: string): ClassifyResult {
  const t = text.trim().toLowerCase();
  if (t.length < 3) {
    return { categoryId: null, safetyCritical: false, message: 'Describe the problem in a few words.' };
  }
  if (SAFETY_CRITICAL.test(t)) {
    return {
      categoryId: null,
      safetyCritical: true,
      message:
        'This may be dangerous. ArtisanGH cannot diagnose it. Keep away from it, keep others away, and contact a licensed professional or the emergency services right away.'
    };
  }
  let best: string | null = null;
  let bestHits = 0;
  let tie = false;
  for (const [cat, words] of Object.entries(KEYWORDS)) {
    const hits = words.filter((w) => t.includes(w)).length;
    if (hits > bestHits) {
      best = cat;
      bestHits = hits;
      tie = false;
    } else if (hits > 0 && hits === bestHits) {
      tie = true;
    }
  }
  if (!best || tie) {
    return { categoryId: null, safetyCritical: false, message: 'Not sure which category fits. Pick one from the list.' };
  }
  return { categoryId: best, safetyCritical: false, message: 'This looks like a job for this category. You can change it.' };
}
