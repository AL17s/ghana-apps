export type PriceCheckRole =
  | 'public_user'
  | 'contributor'
  | 'merchant'
  | 'moderator'
  | 'administrator';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: PriceCheckRole;
  city: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProductItem {
  id: string;
  name: string;
  brand: string;
  category: 'Grains & Staples' | 'Cooking Oils & Dairy' | 'Protein & Fresh' | 'Building Materials' | 'Household & LPG';
  status: 'active' | 'merged_duplicate' | 'archived';
  mergedIntoProductId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProductVariant {
  id: string;
  productId: string;
  productName: string;
  variantLabel: string;
  unitSize: string;
  barcodeOrCode: string;
  status: 'active' | 'archived';
  updatedAt: string;
}

export interface MarketLocation {
  id: string;
  name: string;
  city: string;
  region: string;
  marketType: 'open_market' | 'supermarket_corridor' | 'hardware_hub';
  active: boolean;
}

export interface MerchantProfile {
  id: string;
  ownerUid: string;
  businessName: string;
  city: string;
  phone: string;
  verificationStatus: 'pending' | 'verified' | 'suspended';
  updatedAt: string;
}

export interface ShopRecord {
  id: string;
  merchantId: string;
  shopName: string;
  locationId: string;
  landmark: string;
  updatedAt: string;
}

export type PriceSourceType = 'community' | 'verified_merchant' | 'unverified_merchant';

export interface PriceObservation {
  id: string;
  productId: string;
  variantId: string;
  locationId: string;
  locationName: string;
  shopId?: string;
  merchantId?: string;
  submitterUid: string;
  submitterRole: 'contributor' | 'merchant';
  sourceType: PriceSourceType;
  pricePesewas: number;
  observedDate: string; // YYYY-MM-DD in Africa/Accra
  observedAt: string;
  status: 'active' | 'flagged' | 'archived';
}

export interface AnnotatedPriceObservation extends PriceObservation {
  isStatisticalOutlier: boolean;
  outlierReason?: string;
}

export type FreshnessLevel = 'fresh' | 'aging' | 'stale' | 'no_data';

export interface VariantPriceSummary {
  variantId: string;
  totalSampleSize: number;
  cleanSampleSize: number;
  outlierCount: number;
  medianPesewas: number | null;
  averagePesewas: number | null;
  lowestPesewas: number | null;
  highestPesewas: number | null;
  earliestDate: string | null;
  latestDate: string | null;
  freshness: FreshnessLevel;
  contextBanner: string;
  annotatedObservations: AnnotatedPriceObservation[];
}

export interface SuspiciousPriceReport {
  id: string;
  priceId: string;
  variantId: string;
  reporterUid: string;
  reason: 'typo_extreme' | 'outdated_shelf_tag' | 'wrong_pack_size' | 'fake_promo';
  details: string;
  status: 'open' | 'upheld_archived' | 'dismissed';
  createdAt: string;
  updatedAt: string;
}

export interface ModerationActionRecord {
  id: string;
  actorUid: string;
  actionType: string;
  targetCollection: string;
  targetId: string;
  reason: string;
  createdAt: string;
}

export interface ShoppingListEntry {
  variantId: string;
  quantity: number;
}
