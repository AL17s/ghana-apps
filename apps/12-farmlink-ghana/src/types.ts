export type FarmRole = 'farmer' | 'buyer' | 'moderator' | 'administrator';
export type FarmerVerification = 'unverified' | 'pending' | 'verified' | 'suspended';
export type ListingStatus = 'draft' | 'active' | 'reserved' | 'sold' | 'hidden' | 'expired';
export type EnquiryStatus = 'open' | 'replied' | 'closed';
export type Unit = 'kg' | 'bag' | 'crate' | 'bunch' | 'tonne' | 'piece';
export type PriceSourceKind = 'survey' | 'ministry' | 'market_association' | 'community';
export type RecordType = 'planting' | 'input_cost' | 'harvest' | 'sale';

export const UNITS: Unit[] = ['kg', 'bag', 'crate', 'bunch', 'tonne', 'piece'];

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: FarmRole;
  status: 'active' | 'suspended';
  createdAt: string;
  updatedAt: string;
}

export interface Crop {
  id: string;
  name: string;
  defaultUnit: Unit;
  active: boolean;
}

/** Document id === ownerUid. No phone number is stored here: contact goes through enquiries. */
export interface Farmer {
  id: string;
  ownerUid: string;
  farmName: string;
  region: string;
  district: string;
  cropIds: string[];
  bio: string;
  verificationStatus: FarmerVerification;
  createdAt: string;
  updatedAt: string;
}

export interface Listing {
  id: string;
  farmerId: string;
  cropId: string;
  /** Whole units on offer. */
  quantity: number;
  unit: Unit;
  /** YYYY-MM-DD (Africa/Accra). */
  harvestDate: string;
  region: string;
  location: string;
  /** Integer pesewas per one unit. */
  askingPesewasPerUnit: number;
  status: ListingStatus;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface PriceSource {
  id: string;
  name: string;
  kind: PriceSourceKind;
  active: boolean;
}

/** Append-only. Every price carries its source and the date it was observed. */
export interface MarketPrice {
  id: string;
  cropId: string;
  region: string;
  market: string;
  unit: Unit;
  pricePesewas: number;
  sourceId: string;
  /** YYYY-MM-DD */
  observedOn: string;
  createdBy: string;
  createdAt: string;
}

export interface Enquiry {
  id: string;
  listingId: string;
  farmerId: string;
  buyerUid: string;
  message: string;
  quantityWanted: number;
  status: EnquiryStatus;
  reply?: string;
  repliedAt?: string;
  createdAt: string;
  updatedAt: string;
}

/** Document id === `${buyerUid}_${listingId}`. */
export interface SavedListing {
  id: string;
  buyerUid: string;
  listingId: string;
  createdAt: string;
}

/** Private to the farmer who wrote it. */
export interface FarmRecord {
  id: string;
  ownerUid: string;
  recordType: RecordType;
  cropId: string;
  date: string;
  /** Integer pesewas, 0 when not a money entry. */
  amountPesewas: number;
  note: string;
  createdAt: string;
}

export interface ModerationAction {
  id: string;
  actorUid: string;
  actionType: string;
  targetCollection: string;
  targetId: string;
  reason: string;
  createdAt: string;
}
