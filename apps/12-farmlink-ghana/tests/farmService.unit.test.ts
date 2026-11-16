import { beforeEach, describe, expect, it } from 'vitest';
import { buildSeed } from '../src/data/seedData';
import { compareToMarket, isStale, searchListings } from '../src/domain/farmEngine';
import { farmService } from '../src/services/farmService';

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
  farmService.resetDemo();
});

describe('FarmLink seed data is consistent', () => {
  const seed = buildSeed(new Date());
  it('every listing, enquiry and price points at something that exists', () => {
    for (const l of seed.listings) {
      expect(seed.farmers.find((f) => f.id === l.farmerId)).toBeTruthy();
      expect(seed.crops.find((c) => c.id === l.cropId)).toBeTruthy();
      expect(Number.isInteger(l.askingPesewasPerUnit)).toBe(true);
    }
    for (const e of seed.enquiries) expect(seed.listings.find((l) => l.id === e.listingId)?.farmerId).toBe(e.farmerId);
    for (const p of seed.prices) {
      expect(seed.sources.find((s) => s.id === p.sourceId)).toBeTruthy();
      expect(p.observedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
  it('the demo has one stale listing and one price comparison with a real reference', () => {
    const now = new Date();
    expect(seed.listings.filter((l) => isStale(l, now)).map((l) => l.id)).toEqual(['l-4']);
    const l1 = seed.listings.find((l) => l.id === 'l-1')!;
    expect(compareToMarket(l1, seed.prices, seed.sources, now).position).not.toBe('no_reference');
  });
});

describe('FarmLink journey (local demo mode)', () => {
  it('buyer finds produce, enquires through the platform, farmer replies, either side closes', async () => {
    let snap = await farmService.loadSnapshot();
    const farmers = new Map(snap.farmers.map((f) => [f.id, f]));
    const found = searchListings(snap.listings, { cropId: 'cr-tomato', minQuantity: 20, region: 'Bono East' }, farmers, new Date());
    expect(found.map((l) => l.id)).toEqual(['l-1']);

    await farmService.sendEnquiry('l-1', 'Please keep 15 crates for Friday.', 15);
    await expect(farmService.sendEnquiry('l-5', 'Is any left?', 5)).rejects.toThrow(); // sold
    await expect(farmService.sendEnquiry('l-1', 'Hi', 5)).rejects.toThrow(); // too short
    await expect(farmService.sendEnquiry('l-1', 'Please keep some.', 0)).rejects.toThrow();

    snap = await farmService.loadSnapshot();
    const e = snap.enquiries.find((x) => x.message.startsWith('Please keep 15'))!;
    await expect(farmService.replyToEnquiry(e.id, 'Yes')).rejects.toThrow(); // a buyer cannot reply

    farmService.switchDemoRole('farmer');
    await farmService.replyToEnquiry(e.id, 'Yes, 15 crates are reserved for you.');
    await expect(farmService.replyToEnquiry(e.id, 'Again')).rejects.toThrow();
    await farmService.closeEnquiry(e.id);
    snap = await farmService.loadSnapshot();
    expect(snap.enquiries.find((x) => x.id === e.id)?.status).toBe('closed');
  });

  it('farmer publishes, updates and sells; sold is final; buyers cannot sell', async () => {
    farmService.switchDemoRole('farmer');
    const input = { cropId: 'cr-cassava', quantity: 30, unit: 'bag' as const, harvestDate: '2026-12-01', region: 'Ashanti', location: 'Ejura', askingPesewasPerUnit: 18_000, note: '', publish: true };
    await expect(farmService.createListing({ ...input, askingPesewasPerUnit: 180.5 })).rejects.toThrow();
    await expect(farmService.createListing({ ...input, quantity: 0 })).rejects.toThrow();
    await farmService.createListing(input);
    let snap = await farmService.loadSnapshot();
    const mine = snap.listings.find((l) => l.cropId === 'cr-cassava')!;
    expect(mine.status).toBe('active');
    await farmService.updateListing(mine.id, { quantity: 25, askingPesewasPerUnit: 17_500, harvestDate: '2026-12-02', note: 'Price reduced' });
    await farmService.setListingStatus(mine.id, 'sold');
    await expect(farmService.setListingStatus(mine.id, 'active')).rejects.toThrow();
    await expect(farmService.updateListing(mine.id, { quantity: 1, askingPesewasPerUnit: 1, harvestDate: '2026-12-02', note: '' })).rejects.toThrow();
    snap = await farmService.loadSnapshot();
    expect(snap.listings.find((l) => l.id === mine.id)?.status).toBe('sold');

    farmService.switchDemoRole('buyer');
    await expect(farmService.createListing(input)).rejects.toThrow();
  });

  it('staff hide and restore listings, expire stale ones and add sourced prices; every step is logged', async () => {
    farmService.switchDemoRole('moderator');
    await farmService.moderateListing('l-1', 'hidden', 'Wrong photo description');
    farmService.switchDemoRole('buyer');
    await expect(farmService.sendEnquiry('l-1', 'Is this still available?', 5)).rejects.toThrow(); // hidden
    farmService.switchDemoRole('moderator');
    await farmService.moderateListing('l-1', 'active', 'Checked, fine');
    expect(await farmService.expireStaleListings('Not refreshed for 14 days')).toBe(1);
    await expect(farmService.moderateListing('l-5', 'hidden', 'x')).rejects.toThrow(); // sold is final

    await farmService.addMarketPrice({ cropId: 'cr-tomato', region: 'Bono East', market: 'Techiman', unit: 'crate', pricePesewas: 35_000, sourceId: 'src-survey', observedOn: '2026-11-08' });
    await expect(farmService.addMarketPrice({ cropId: 'cr-tomato', region: 'Bono East', market: 'Techiman', unit: 'crate', pricePesewas: 350.5, sourceId: 'src-survey', observedOn: '2026-11-08' })).rejects.toThrow();
    await expect(farmService.addCrop('Okra', 'kg')).rejects.toThrow(); // admin only

    farmService.switchDemoRole('administrator');
    await farmService.setSourceActive('src-survey', false);
    farmService.switchDemoRole('moderator');
    await expect(farmService.addMarketPrice({ cropId: 'cr-tomato', region: 'Bono East', market: 'Techiman', unit: 'crate', pricePesewas: 36_000, sourceId: 'src-survey', observedOn: '2026-11-08' })).rejects.toThrow();

    const snap = await farmService.loadSnapshot();
    expect(snap.listings.find((l) => l.id === 'l-4')?.status).toBe('expired');
    expect(snap.actions.slice(0, 3).map((a) => a.actionType)).toEqual(['listing_expired', 'listing_active', 'listing_hidden']);
  });

  it('keeps saved listings per buyer and farm records only with the farmer', async () => {
    await farmService.toggleSaved('l-2');
    let snap = await farmService.loadSnapshot();
    expect(snap.saved.map((s) => s.listingId).sort()).toEqual(['l-1', 'l-2']);
    await farmService.toggleSaved('l-2');
    snap = await farmService.loadSnapshot();
    expect(snap.saved).toHaveLength(1);

    farmService.switchDemoRole('farmer');
    await farmService.addFarmRecord({ recordType: 'input_cost', cropId: 'cr-pepper', date: '2026-11-01', amountPesewas: 9_000, note: 'Seedlings' });
    await expect(farmService.addFarmRecord({ recordType: 'sale', cropId: 'cr-pepper', date: '2026-11-01', amountPesewas: 90.5, note: '' })).rejects.toThrow();
  });
});
