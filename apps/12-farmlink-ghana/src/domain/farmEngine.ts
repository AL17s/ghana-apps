import {
  Enquiry,
  EnquiryStatus,
  Farmer,
  Listing,
  ListingStatus,
  MarketPrice,
  PriceSource,
  Unit
} from '../types';

const DAY_MS = 86_400_000;
export const STALE_AFTER_DAYS = 14;
export const PRICE_WINDOW_DAYS = 30;
export const PRICE_OUTDATED_AFTER_DAYS = 14;

/** Whole days between an ISO date or timestamp and `now` (never negative). */
export function daysSince(iso: string, now: Date): number {
  const t = Date.parse(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  if (Number.isNaN(t)) return Number.POSITIVE_INFINITY;
  return Math.max(0, Math.floor((now.getTime() - t) / DAY_MS));
}

/* ------------------------------------------------------------------ *
 * Listing workflow. The Firestore rules enforce the same table.
 * ------------------------------------------------------------------ */

const FARMER_MOVES: Partial<Record<ListingStatus, ListingStatus[]>> = {
  draft: ['active'],
  active: ['draft', 'reserved', 'sold'],
  reserved: ['active', 'sold'],
  expired: ['active']
};

export function farmerCanMove(from: ListingStatus, to: ListingStatus): boolean {
  return (FARMER_MOVES[from] ?? []).includes(to);
}

/** Staff can hide anything that is not sold, restore a hidden listing, and expire an active one. */
export function staffCanMove(from: ListingStatus, to: ListingStatus): boolean {
  return (
    (to === 'hidden' && from !== 'sold' && from !== 'hidden') ||
    (from === 'hidden' && to === 'active') ||
    (from === 'active' && to === 'expired')
  );
}

export function canEditListing(status: ListingStatus): boolean {
  return status === 'draft' || status === 'active' || status === 'reserved' || status === 'expired';
}

/* ------------------------------------------------------------------ *
 * Freshness. An active listing nobody has touched for 14 days is stale.
 * ------------------------------------------------------------------ */

export function isStale(listing: Listing, now: Date): boolean {
  return listing.status === 'active' && daysSince(listing.updatedAt, now) > STALE_AFTER_DAYS;
}

/** Listings staff should expire. */
export function staleListings(listings: readonly Listing[], now: Date): Listing[] {
  return listings.filter((l) => isStale(l, now));
}

/* ------------------------------------------------------------------ *
 * Search. Only active listings from farmers who are not suspended.
 * ------------------------------------------------------------------ */

export interface ListingFilters {
  cropId?: string;
  region?: string;
  /** Show only listings with at least this many units. */
  minQuantity?: number;
  /** Harvest date range, YYYY-MM-DD, inclusive. */
  harvestFrom?: string;
  harvestTo?: string;
  maxPricePesewas?: number;
}

export function searchListings(
  listings: readonly Listing[],
  filters: ListingFilters,
  farmersById: ReadonlyMap<string, Farmer>,
  now: Date
): Listing[] {
  return listings
    .filter((l) => l.status === 'active')
    .filter((l) => farmersById.get(l.farmerId)?.verificationStatus !== 'suspended')
    .filter((l) => !filters.cropId || l.cropId === filters.cropId)
    .filter((l) => !filters.region || l.region.toLowerCase() === filters.region.toLowerCase())
    .filter((l) => !filters.minQuantity || l.quantity >= filters.minQuantity)
    .filter((l) => !filters.harvestFrom || l.harvestDate >= filters.harvestFrom)
    .filter((l) => !filters.harvestTo || l.harvestDate <= filters.harvestTo)
    .filter((l) => !filters.maxPricePesewas || l.askingPesewasPerUnit <= filters.maxPricePesewas)
    .sort((a, b) => {
      const sa = Number(isStale(a, now));
      const sb = Number(isStale(b, now));
      if (sa !== sb) return sa - sb; // fresh first
      if (a.harvestDate !== b.harvestDate) return a.harvestDate.localeCompare(b.harvestDate);
      return a.askingPesewasPerUnit - b.askingPesewasPerUnit;
    });
}

/** A buyer may enquire only about an active listing whose farmer is not suspended. */
export function canEnquire(listing: Listing, farmer: Farmer | undefined): boolean {
  return listing.status === 'active' && !!farmer && farmer.verificationStatus !== 'suspended';
}

const ENQUIRY_MOVES: Record<'farmer' | 'buyer', Partial<Record<EnquiryStatus, EnquiryStatus[]>>> = {
  farmer: { open: ['replied', 'closed'], replied: ['closed'] },
  buyer: { open: ['closed'], replied: ['closed'] }
};

export function canMoveEnquiry(actor: 'farmer' | 'buyer', from: EnquiryStatus, to: EnquiryStatus): boolean {
  return (ENQUIRY_MOVES[actor][from] ?? []).includes(to);
}

export function enquiryCountFor(enquiries: readonly Enquiry[], listingId: string): number {
  return enquiries.filter((e) => e.listingId === listingId).length;
}

/* ------------------------------------------------------------------ *
 * Market prices. Never invented. A reference needs at least 2 recent
 * observations for the same crop and unit, from active sources.
 * ------------------------------------------------------------------ */

function median(sorted: number[]): number {
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

export interface PriceSummary {
  count: number;
  medianPesewas: number;
  minPesewas: number;
  maxPesewas: number;
  newestOn: string;
  sourceNames: string[];
  /** True when the newest observation is older than 14 days. */
  outdated: boolean;
}

export function summarisePrices(
  prices: readonly MarketPrice[],
  sources: readonly PriceSource[],
  query: { cropId: string; unit: Unit; region?: string },
  now: Date
): PriceSummary | null {
  const sourceById = new Map(sources.map((s) => [s.id, s]));
  const rows = prices.filter(
    (p) =>
      p.cropId === query.cropId &&
      p.unit === query.unit &&
      (!query.region || p.region.toLowerCase() === query.region.toLowerCase()) &&
      daysSince(p.observedOn, now) <= PRICE_WINDOW_DAYS &&
      sourceById.get(p.sourceId)?.active
  );
  if (rows.length === 0) return null;
  const values = rows.map((r) => r.pricePesewas).sort((a, b) => a - b);
  const newestOn = rows.map((r) => r.observedOn).sort().at(-1)!;
  return {
    count: rows.length,
    medianPesewas: median(values),
    minPesewas: values[0],
    maxPesewas: values[values.length - 1],
    newestOn,
    sourceNames: Array.from(new Set(rows.map((r) => sourceById.get(r.sourceId)!.name))).sort(),
    outdated: daysSince(newestOn, now) > PRICE_OUTDATED_AFTER_DAYS
  };
}

export type MarketPosition = 'no_reference' | 'below' | 'within' | 'above';

export interface MarketComparison {
  position: MarketPosition;
  summary: PriceSummary | null;
  /** Whole-number percent difference from the median (positive = above). */
  percentFromMedian: number;
  label: string;
}

/**
 * Compares an asking price with recorded market prices.
 * Within +-10% of the median counts as "in line". Fewer than 2 observations means no comparison at all.
 */
export function compareToMarket(
  listing: Pick<Listing, 'cropId' | 'unit' | 'region' | 'askingPesewasPerUnit'>,
  prices: readonly MarketPrice[],
  sources: readonly PriceSource[],
  now: Date
): MarketComparison {
  const regional = summarisePrices(prices, sources, { cropId: listing.cropId, unit: listing.unit, region: listing.region }, now);
  const summary = regional && regional.count >= 2 ? regional : summarisePrices(prices, sources, { cropId: listing.cropId, unit: listing.unit }, now);
  if (!summary || summary.count < 2) {
    return { position: 'no_reference', summary: null, percentFromMedian: 0, label: 'No recent market prices to compare with' };
  }
  const pct = Math.round(((listing.askingPesewasPerUnit - summary.medianPesewas) * 100) / summary.medianPesewas);
  const position: MarketPosition = pct > 10 ? 'above' : pct < -10 ? 'below' : 'within';
  const label =
    position === 'within'
      ? 'In line with recorded market prices'
      : `${Math.abs(pct)}% ${position === 'above' ? 'above' : 'below'} recorded market prices`;
  return { position, summary, percentFromMedian: pct, label };
}

/* ------------------------------------------------------------------ *
 * Trend summary built only from stored prices (AI is off).
 * Needs at least 4 observations on at least 2 different dates.
 * ------------------------------------------------------------------ */

export interface TrendSummary {
  direction: 'rising' | 'steady' | 'falling' | 'unknown';
  percent: number;
  text: string;
}

export function summariseTrend(
  prices: readonly MarketPrice[],
  query: { cropId: string; unit: Unit }
): TrendSummary {
  const rows = prices
    .filter((p) => p.cropId === query.cropId && p.unit === query.unit)
    .sort((a, b) => a.observedOn.localeCompare(b.observedOn));
  const dates = new Set(rows.map((r) => r.observedOn));
  if (rows.length < 4 || dates.size < 2) {
    return { direction: 'unknown', percent: 0, text: 'Not enough recorded prices to show a trend.' };
  }
  const half = Math.floor(rows.length / 2);
  const older = median(rows.slice(0, half).map((r) => r.pricePesewas).sort((a, b) => a - b));
  const newer = median(rows.slice(half).map((r) => r.pricePesewas).sort((a, b) => a - b));
  const percent = Math.round(((newer - older) * 100) / older);
  const direction = percent > 5 ? 'rising' : percent < -5 ? 'falling' : 'steady';
  const text =
    direction === 'steady'
      ? 'Recorded prices are steady.'
      : `Recorded prices are ${direction}: about ${Math.abs(percent)}% ${percent > 0 ? 'higher' : 'lower'} in the newer half of the records than in the older half.`;
  return { direction, percent, text };
}

export function farmerBadge(status: Farmer['verificationStatus']): { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' } {
  switch (status) {
    case 'verified':
      return { label: 'Verified farmer', tone: 'success' };
    case 'pending':
      return { label: 'Verification pending', tone: 'warning' };
    case 'suspended':
      return { label: 'Suspended', tone: 'danger' };
    default:
      return { label: 'Not yet verified', tone: 'neutral' };
  }
}
