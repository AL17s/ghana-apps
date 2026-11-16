import { describe, expect, it } from 'vitest';
import {
  canEnquire,
  canMoveEnquiry,
  compareToMarket,
  daysSince,
  farmerCanMove,
  isStale,
  searchListings,
  staffCanMove,
  summarisePrices,
  summariseTrend
} from '../src/domain/farmEngine';
import type { Farmer, Listing, MarketPrice, PriceSource } from '../src/types';

const NOW = new Date('2026-11-10T09:00:00Z');
const day = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString();
const dateOnly = (n: number) => day(n).slice(0, 10);

const listing = (id: string, over: Partial<Listing> = {}): Listing => ({
  id, farmerId: 'f1', cropId: 'cr-tomato', quantity: 40, unit: 'crate', harvestDate: dateOnly(1), region: 'Bono East', location: 'Techiman',
  askingPesewasPerUnit: 35_000, status: 'active', note: '', createdAt: day(2), updatedAt: day(2), ...over
});
const farmer = (id: string, verificationStatus: Farmer['verificationStatus'] = 'verified'): Farmer => ({
  id, ownerUid: id, farmName: id, region: 'Bono East', district: 'Techiman', cropIds: ['cr-tomato'], bio: '', verificationStatus, createdAt: day(30), updatedAt: day(30)
});
const sources: PriceSource[] = [
  { id: 's1', name: 'Market survey', kind: 'survey', active: true },
  { id: 's2', name: 'Retired source', kind: 'community', active: false }
];
const price = (id: string, pricePesewas: number, observedDaysAgo: number, over: Partial<MarketPrice> = {}): MarketPrice => ({
  id, cropId: 'cr-tomato', region: 'Bono East', market: 'Techiman', unit: 'crate', pricePesewas, sourceId: 's1',
  observedOn: dateOnly(observedDaysAgo), createdBy: 'staff', createdAt: day(observedDaysAgo), ...over
});

describe('FarmLink listing workflow', () => {
  it('lets a farmer publish and sell, but not un-hide or un-sell', () => {
    expect(farmerCanMove('draft', 'active')).toBe(true);
    expect(farmerCanMove('active', 'sold')).toBe(true);
    expect(farmerCanMove('expired', 'active')).toBe(true);
    expect(farmerCanMove('hidden', 'active')).toBe(false);
    expect(farmerCanMove('sold', 'active')).toBe(false);
    expect(farmerCanMove('draft', 'sold')).toBe(false);
  });
  it('lets staff hide, restore and expire, but never touch a sold listing', () => {
    expect(staffCanMove('active', 'hidden')).toBe(true);
    expect(staffCanMove('hidden', 'active')).toBe(true);
    expect(staffCanMove('active', 'expired')).toBe(true);
    expect(staffCanMove('sold', 'hidden')).toBe(false);
    expect(staffCanMove('draft', 'active')).toBe(false);
  });
  it('flags active listings untouched for more than 14 days as stale', () => {
    expect(isStale(listing('a', { updatedAt: day(14) }), NOW)).toBe(false);
    expect(isStale(listing('b', { updatedAt: day(15) }), NOW)).toBe(true);
    expect(isStale(listing('c', { updatedAt: day(40), status: 'sold' }), NOW)).toBe(false);
    expect(daysSince('not-a-date', NOW)).toBe(Number.POSITIVE_INFINITY);
  });
});

describe('FarmLink search', () => {
  const farmers = new Map([['f1', farmer('f1')], ['f2', farmer('f2', 'suspended')], ['f3', farmer('f3', 'unverified')]]);
  const all = [
    listing('fresh-cheap', { farmerId: 'f1', askingPesewasPerUnit: 30_000 }),
    listing('fresh-dear', { farmerId: 'f1', askingPesewasPerUnit: 40_000 }),
    listing('stale', { farmerId: 'f3', updatedAt: day(20), harvestDate: dateOnly(5) }),
    listing('suspended', { farmerId: 'f2' }),
    listing('sold', { status: 'sold' }),
    listing('maize', { cropId: 'cr-maize', unit: 'bag', quantity: 200, region: 'Northern' })
  ];
  it('shows only active listings from farmers who are not suspended, fresh first', () => {
    const ids = searchListings(all, {}, farmers, NOW).map((l) => l.id);
    expect(ids).not.toContain('sold');
    expect(ids).not.toContain('suspended');
    expect(ids.at(-1)).toBe('stale');
  });
  it('filters by crop, quantity, region, harvest date and price', () => {
    expect(searchListings(all, { cropId: 'cr-maize' }, farmers, NOW).map((l) => l.id)).toEqual(['maize']);
    expect(searchListings(all, { minQuantity: 100 }, farmers, NOW).map((l) => l.id)).toEqual(['maize']);
    expect(searchListings(all, { region: 'northern' }, farmers, NOW).map((l) => l.id)).toEqual(['maize']);
    expect(searchListings(all, { cropId: 'cr-tomato', maxPricePesewas: 31_000 }, farmers, NOW).map((l) => l.id)).toEqual(['fresh-cheap']);
    expect(searchListings(all, { harvestFrom: dateOnly(3) }, farmers, NOW).every((l) => l.harvestDate >= dateOnly(3))).toBe(true);
  });
  it('only allows enquiries on active listings from farmers who are not suspended', () => {
    expect(canEnquire(listing('a'), farmer('f1'))).toBe(true);
    expect(canEnquire(listing('a', { status: 'sold' }), farmer('f1'))).toBe(false);
    expect(canEnquire(listing('a'), farmer('f2', 'suspended'))).toBe(false);
    expect(canEnquire(listing('a'), undefined)).toBe(false);
  });
  it('controls who can reply to and close an enquiry', () => {
    expect(canMoveEnquiry('farmer', 'open', 'replied')).toBe(true);
    expect(canMoveEnquiry('buyer', 'open', 'replied')).toBe(false);
    expect(canMoveEnquiry('buyer', 'replied', 'closed')).toBe(true);
    expect(canMoveEnquiry('buyer', 'closed', 'open')).toBe(false);
  });
});

describe('FarmLink market prices (never invented)', () => {
  const prices = [price('p1', 32_000, 2), price('p2', 34_000, 3), price('p3', 36_000, 4), price('old', 10_000, 60), price('x', 99_000, 1, { sourceId: 's2' })];
  it('summarises recent prices from active sources, with the sources and newest date', () => {
    const s = summarisePrices(prices, sources, { cropId: 'cr-tomato', unit: 'crate' }, NOW)!;
    expect(s.count).toBe(3);
    expect(s.medianPesewas).toBe(34_000);
    expect(s.minPesewas).toBe(32_000);
    expect(s.maxPesewas).toBe(36_000);
    expect(s.sourceNames).toEqual(['Market survey']);
    expect(s.outdated).toBe(false);
  });
  it('marks a summary outdated when the newest price is over 14 days old', () => {
    expect(summarisePrices([price('a', 30_000, 20), price('b', 31_000, 21)], sources, { cropId: 'cr-tomato', unit: 'crate' }, NOW)!.outdated).toBe(true);
  });
  it('compares an asking price with the median, and refuses with fewer than 2 observations', () => {
    expect(compareToMarket(listing('a', { askingPesewasPerUnit: 35_000 }), prices, sources, NOW).position).toBe('within');
    const high = compareToMarket(listing('a', { askingPesewasPerUnit: 45_000 }), prices, sources, NOW);
    expect(high.position).toBe('above');
    expect(high.percentFromMedian).toBe(32);
    expect(compareToMarket(listing('a', { askingPesewasPerUnit: 20_000 }), prices, sources, NOW).position).toBe('below');
    expect(compareToMarket(listing('a'), [price('only', 30_000, 1)], sources, NOW).position).toBe('no_reference');
    expect(compareToMarket(listing('a', { cropId: 'cr-yam', unit: 'piece' }), prices, sources, NOW).position).toBe('no_reference');
  });
  it('builds a trend only from stored prices and says so when there is too little data', () => {
    expect(summariseTrend([price('a', 30_000, 1), price('b', 31_000, 1)], { cropId: 'cr-tomato', unit: 'crate' }).direction).toBe('unknown');
    const rising = [price('a', 30_000, 20), price('b', 31_000, 18), price('c', 36_000, 3), price('d', 38_000, 1)];
    const t = summariseTrend(rising, { cropId: 'cr-tomato', unit: 'crate' });
    expect(t.direction).toBe('rising');
    expect(t.percent).toBeGreaterThan(5);
    const flat = [price('a', 30_000, 20), price('b', 30_500, 18), price('c', 30_000, 3), price('d', 30_500, 1)];
    expect(summariseTrend(flat, { cropId: 'cr-tomato', unit: 'crate' }).direction).toBe('steady');
  });
});
