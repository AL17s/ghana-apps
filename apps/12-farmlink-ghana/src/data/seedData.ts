import {
  Crop,
  Enquiry,
  FarmRecord,
  Farmer,
  Listing,
  MarketPrice,
  ModerationAction,
  PriceSource,
  SavedListing,
  UserProfile
} from '../types';

export interface SeedBundle {
  users: UserProfile[];
  crops: Crop[];
  sources: PriceSource[];
  prices: MarketPrice[];
  farmers: Farmer[];
  listings: Listing[];
  enquiries: Enquiry[];
  saved: SavedListing[];
  records: FarmRecord[];
  actions: ModerationAction[];
}

export const REGIONS = ['Ashanti', 'Bono East', 'Eastern', 'Greater Accra', 'Northern', 'Volta'];

/** Dates are relative to `now`, so the demo never looks out of date. */
export function buildSeed(now: Date): SeedBundle {
  const ago = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
  const dayAgo = (days: number) => ago(days).slice(0, 10);
  const ahead = (days: number) => new Date(now.getTime() + days * 86_400_000).toISOString().slice(0, 10);

  const user = (uid: string, displayName: string, role: UserProfile['role']): UserProfile => ({
    uid, email: `${uid.replace('user-', '')}@example.com.gh`, displayName, role, status: 'active', createdAt: ago(60), updatedAt: ago(60)
  });
  const users = [
    user('user-admin', 'Adwoa Asante (Admin)', 'administrator'),
    user('user-mod', 'Yaw Owusu (Moderator)', 'moderator'),
    user('user-esi', 'Esi Pokuaa', 'farmer'),
    user('user-kwabena', 'Kwabena Antwi', 'farmer'),
    user('user-iddrisu', 'Alhassan Iddrisu', 'farmer'),
    user('user-ama', 'Ama Serwaa (Market trader, Kumasi)', 'buyer'),
    user('user-yaw', 'Yaw Boateng (Aggregator, Accra)', 'buyer')
  ];

  const crops: Crop[] = [
    { id: 'cr-tomato', name: 'Tomatoes', defaultUnit: 'crate', active: true },
    { id: 'cr-maize', name: 'Maize', defaultUnit: 'bag', active: true },
    { id: 'cr-plantain', name: 'Plantain', defaultUnit: 'bunch', active: true },
    { id: 'cr-cassava', name: 'Cassava', defaultUnit: 'bag', active: true },
    { id: 'cr-yam', name: 'Yam', defaultUnit: 'piece', active: true },
    { id: 'cr-pepper', name: 'Pepper', defaultUnit: 'kg', active: true }
  ];

  const sources: PriceSource[] = [
    { id: 'src-survey', name: 'FarmLink sample market survey', kind: 'survey', active: true },
    { id: 'src-assoc', name: 'Sample traders’ association', kind: 'market_association', active: true }
  ];

  let n = 0;
  const price = (cropId: string, region: string, market: string, unit: MarketPrice['unit'], pricePesewas: number, days: number, sourceId = 'src-survey'): MarketPrice => ({
    id: `mp-${++n}`, cropId, region, market, unit, pricePesewas, sourceId, observedOn: dayAgo(days), createdBy: 'user-mod', createdAt: ago(days)
  });
  const prices: MarketPrice[] = [
    price('cr-tomato', 'Bono East', 'Techiman', 'crate', 31_000, 22), price('cr-tomato', 'Bono East', 'Techiman', 'crate', 32_500, 15),
    price('cr-tomato', 'Bono East', 'Techiman', 'crate', 34_000, 8, 'src-assoc'), price('cr-tomato', 'Ashanti', 'Kejetia', 'crate', 36_000, 4),
    price('cr-tomato', 'Greater Accra', 'Agbogbloshie', 'crate', 38_000, 2, 'src-assoc'),
    price('cr-maize', 'Northern', 'Tamale Central', 'bag', 26_000, 20), price('cr-maize', 'Northern', 'Tamale Central', 'bag', 27_000, 9),
    price('cr-maize', 'Northern', 'Tamale Central', 'bag', 27_500, 3, 'src-assoc'),
    price('cr-plantain', 'Ashanti', 'Kejetia', 'bunch', 5_500, 6), price('cr-plantain', 'Ashanti', 'Kejetia', 'bunch', 6_000, 2, 'src-assoc'),
    price('cr-pepper', 'Greater Accra', 'Makola', 'kg', 1_800, 25)
  ];

  const farmer = (id: string, farmName: string, region: string, district: string, cropIds: string[], bio: string, verificationStatus: Farmer['verificationStatus']): Farmer => ({
    id, ownerUid: id, farmName, region, district, cropIds, bio, verificationStatus, createdAt: ago(50), updatedAt: ago(10)
  });
  const farmers: Farmer[] = [
    farmer('user-esi', 'Esi Pokuaa Farms', 'Bono East', 'Techiman', ['cr-tomato', 'cr-pepper'], 'Tomatoes and pepper grown with drip irrigation. Selling at Techiman and delivering in bulk.', 'verified'),
    farmer('user-kwabena', 'Antwi Plantain Farm', 'Ashanti', 'Ejura-Sekyedumase', ['cr-plantain', 'cr-cassava'], 'Plantain and cassava from our family farm, harvested to order.', 'unverified'),
    farmer('user-iddrisu', 'Iddrisu Maize Growers', 'Northern', 'Tamale', ['cr-maize'], 'Maize in 100 kg bags from the Tamale area. Group of eight farmers.', 'pending')
  ];

  const listing = (id: string, farmerId: string, cropId: string, quantity: number, unit: Listing['unit'], harvestDate: string, region: string, location: string, askingPesewasPerUnit: number, status: Listing['status'], updatedDaysAgo: number, note = ''): Listing => ({
    id, farmerId, cropId, quantity, unit, harvestDate, region, location, askingPesewasPerUnit, status, note, createdAt: ago(updatedDaysAgo + 2), updatedAt: ago(updatedDaysAgo)
  });
  const listings: Listing[] = [
    listing('l-1', 'user-esi', 'cr-tomato', 40, 'crate', ahead(2), 'Bono East', 'Techiman farm gate', 35_000, 'active', 1, 'Firm red tomatoes, graded.'),
    listing('l-2', 'user-esi', 'cr-pepper', 120, 'kg', dayAgo(1), 'Bono East', 'Techiman farm gate', 2_200, 'active', 2),
    listing('l-3', 'user-kwabena', 'cr-plantain', 80, 'bunch', ahead(4), 'Ashanti', 'Ejura road junction', 7_800, 'active', 3, 'Harvested to order.'),
    listing('l-4', 'user-iddrisu', 'cr-maize', 200, 'bag', dayAgo(3), 'Northern', 'Tamale outskirts', 27_000, 'active', 20, 'Old listing, not refreshed.'),
    listing('l-5', 'user-esi', 'cr-tomato', 25, 'crate', dayAgo(6), 'Bono East', 'Techiman farm gate', 33_000, 'sold', 5)
  ];

  const enquiries: Enquiry[] = [
    { id: 'e-1', listingId: 'l-1', farmerId: 'user-esi', buyerUid: 'user-ama', message: 'Can you deliver 10 crates to Kejetia market on Friday?', quantityWanted: 10, status: 'open', createdAt: ago(1), updatedAt: ago(1) },
    { id: 'e-2', listingId: 'l-2', farmerId: 'user-esi', buyerUid: 'user-yaw', message: 'Interested in the whole lot for Accra. What is your best price?', quantityWanted: 120, status: 'replied', reply: 'Price is firm at GHS 22 per kg, collection at the farm gate.', repliedAt: ago(1), createdAt: ago(2), updatedAt: ago(1) }
  ];

  const saved: SavedListing[] = [{ id: 'user-ama_l-1', buyerUid: 'user-ama', listingId: 'l-1', createdAt: ago(1) }];

  const records: FarmRecord[] = [
    { id: 'r-1', ownerUid: 'user-esi', recordType: 'input_cost', cropId: 'cr-tomato', date: dayAgo(40), amountPesewas: 45_000, note: 'Seeds and fertiliser', createdAt: ago(40) },
    { id: 'r-2', ownerUid: 'user-esi', recordType: 'sale', cropId: 'cr-tomato', date: dayAgo(5), amountPesewas: 82_500, note: '25 crates sold at the farm gate', createdAt: ago(5) }
  ];

  const actions: ModerationAction[] = [
    { id: 'act-1', actorUid: 'user-mod', actionType: 'verify_farmer', targetCollection: 'farmers', targetId: 'user-esi', reason: 'Farm visited by district officer, details match.', createdAt: ago(30) }
  ];

  return { users, crops, sources, prices, farmers, listings, enquiries, saved, records, actions };
}
