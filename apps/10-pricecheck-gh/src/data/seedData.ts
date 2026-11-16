import {
  MarketLocation,
  MerchantProfile,
  ModerationActionRecord,
  PriceObservation,
  ProductItem,
  ProductVariant,
  ShopRecord,
  SuspiciousPriceReport,
  UserProfile
} from '../types';

export const SEED_USERS: Record<string, UserProfile> = {
  'pub-visitor': {
    uid: 'pub-visitor',
    email: 'guest@pricecheck.org.gh',
    displayName: 'Public Shopper (Accra)',
    role: 'public_user',
    city: 'Accra',
    createdAt: '2026-10-01T08:00:00.000Z',
    updatedAt: '2026-11-01T08:00:00.000Z'
  },
  'contrib-abena-01': {
    uid: 'contrib-abena-01',
    email: 'abena.owusu@example.com.gh',
    displayName: 'Abena Owusu (Contributor)',
    role: 'contributor',
    city: 'Kaneshie, Accra',
    createdAt: '2026-10-05T09:00:00.000Z',
    updatedAt: '2026-11-01T09:00:00.000Z'
  },
  'merch-kojo-01': {
    uid: 'merch-kojo-01',
    email: 'kojo@adumprovisions.com.gh',
    displayName: 'Kojo Antwi (Adum Wholesale)',
    role: 'merchant',
    city: 'Kumasi',
    createdAt: '2026-10-08T10:00:00.000Z',
    updatedAt: '2026-11-01T10:00:00.000Z'
  },
  'mod-esi-01': {
    uid: 'mod-esi-01',
    email: 'esi.mod@pricecheck.org.gh',
    displayName: 'Esi Mensimah (Market Moderator)',
    role: 'moderator',
    city: 'Accra',
    createdAt: '2026-10-01T08:00:00.000Z',
    updatedAt: '2026-11-01T08:00:00.000Z'
  },
  'admin-nana-01': {
    uid: 'admin-nana-01',
    email: 'nana.admin@pricecheck.org.gh',
    displayName: 'Nana Yaw Boadu (Admin)',
    role: 'administrator',
    city: 'Accra',
    createdAt: '2026-10-01T08:00:00.000Z',
    updatedAt: '2026-11-01T08:00:00.000Z'
  }
};

export const SEED_LOCATIONS: MarketLocation[] = [
  { id: 'loc-makola', name: 'Makola Central Market', city: 'Accra', region: 'Greater Accra', marketType: 'open_market', active: true },
  { id: 'loc-kaneshie', name: 'Kaneshie Market Complex', city: 'Accra', region: 'Greater Accra', marketType: 'open_market', active: true },
  { id: 'loc-spintex', name: 'Spintex Supermarket Corridor', city: 'Accra', region: 'Greater Accra', marketType: 'supermarket_corridor', active: true },
  { id: 'loc-kejetia', name: 'Kejetia / Adum Market', city: 'Kumasi', region: 'Ashanti', marketType: 'open_market', active: true },
  { id: 'loc-takoradi', name: 'Takoradi Market Circle', city: 'Takoradi', region: 'Western', marketType: 'hardware_hub', active: true }
];

export const SEED_PRODUCTS: ProductItem[] = [
  {
    id: 'prod-perfumed-rice',
    name: 'Long-Grain Perfumed Rice',
    brand: 'Royal Feast / Copa Ghana Pack',
    category: 'Grains & Staples',
    status: 'active',
    createdAt: '2026-10-01T08:00:00.000Z',
    updatedAt: '2026-10-01T08:00:00.000Z'
  },
  {
    id: 'prod-frytol-oil',
    name: 'Refined Fortified Vegetable Cooking Oil',
    brand: 'Frytol',
    category: 'Cooking Oils & Dairy',
    status: 'active',
    createdAt: '2026-10-01T08:00:00.000Z',
    updatedAt: '2026-10-01T08:00:00.000Z'
  },
  {
    id: 'prod-ghacem-cement',
    name: 'Super Strong Portland Limestone Cement 42.5R',
    brand: 'GHACEM',
    category: 'Building Materials',
    status: 'active',
    createdAt: '2026-10-01T08:00:00.000Z',
    updatedAt: '2026-10-01T08:00:00.000Z'
  },
  {
    id: 'prod-poultry-eggs',
    name: 'Fresh Layer Poultry Eggs (30-Egg Crate)',
    brand: 'Dormaa / Ashanti Farms',
    category: 'Protein & Fresh',
    status: 'active',
    createdAt: '2026-10-01T08:00:00.000Z',
    updatedAt: '2026-10-01T08:00:00.000Z'
  }
];

export const SEED_VARIANTS: ProductVariant[] = [
  {
    id: 'var-rice-5kg',
    productId: 'prod-perfumed-rice',
    productName: 'Long-Grain Perfumed Rice',
    variantLabel: '5 kg Sealed Sack',
    unitSize: '5 kg',
    barcodeOrCode: 'GH-RICE-5KG',
    status: 'active',
    updatedAt: '2026-10-01T08:00:00.000Z'
  },
  {
    id: 'var-rice-25kg',
    productId: 'prod-perfumed-rice',
    productName: 'Long-Grain Perfumed Rice',
    variantLabel: '25 kg Catering Bag',
    unitSize: '25 kg',
    barcodeOrCode: 'GH-RICE-25KG',
    status: 'active',
    updatedAt: '2026-10-01T08:00:00.000Z'
  },
  {
    id: 'var-oil-1l',
    productId: 'prod-frytol-oil',
    productName: 'Refined Fortified Vegetable Cooking Oil',
    variantLabel: '1 Litre Bottle',
    unitSize: '1 L',
    barcodeOrCode: 'GH-FRYTOL-1L',
    status: 'active',
    updatedAt: '2026-10-01T08:00:00.000Z'
  },
  {
    id: 'var-cement-50kg',
    productId: 'prod-ghacem-cement',
    productName: 'Super Strong Portland Limestone Cement 42.5R',
    variantLabel: '50 kg Bag',
    unitSize: '50 kg',
    barcodeOrCode: 'GH-GHACEM-50KG',
    status: 'active',
    updatedAt: '2026-10-01T08:00:00.000Z'
  },
  {
    id: 'var-eggs-crate30',
    productId: 'prod-poultry-eggs',
    productName: 'Fresh Layer Poultry Eggs (30-Egg Crate)',
    variantLabel: 'Large Size — Crate of 30',
    unitSize: '30 eggs',
    barcodeOrCode: 'GH-EGGS-30L',
    status: 'active',
    updatedAt: '2026-10-01T08:00:00.000Z'
  }
];

export const SEED_MERCHANTS: MerchantProfile[] = [
  {
    id: 'merch-adum-01',
    ownerUid: 'merch-kojo-01',
    businessName: 'Adum Nyameye Provisions Wholesale',
    city: 'Kumasi',
    phone: '0244778899',
    verificationStatus: 'verified',
    updatedAt: '2026-10-15T10:00:00.000Z'
  },
  {
    id: 'merch-makola-02',
    ownerUid: 'merch-akosua-02',
    businessName: 'Makola Sika Stores',
    city: 'Accra',
    phone: '0208334455',
    verificationStatus: 'pending',
    updatedAt: '2026-11-01T11:00:00.000Z'
  }
];

export const SEED_SHOPS: ShopRecord[] = [
  {
    id: 'shop-adum-main',
    merchantId: 'merch-adum-01',
    shopName: 'Adum Nyameye Store #14',
    locationId: 'loc-kejetia',
    landmark: 'Opposite Kejetia Overhead Footbridge, Kumasi',
    updatedAt: '2026-10-15T10:00:00.000Z'
  }
];

export const SEED_PRICES: PriceObservation[] = [
  {
    id: 'pr-rice5-1',
    productId: 'prod-perfumed-rice',
    variantId: 'var-rice-5kg',
    locationId: 'loc-makola',
    locationName: 'Makola Central Market',
    submitterUid: 'contrib-abena-01',
    submitterRole: 'contributor',
    sourceType: 'community',
    pricePesewas: 12_800, // GHS 128.00
    observedDate: '2026-11-01',
    observedAt: '2026-11-01T09:30:00.000Z',
    status: 'active'
  },
  {
    id: 'pr-rice5-2',
    productId: 'prod-perfumed-rice',
    variantId: 'var-rice-5kg',
    locationId: 'loc-kejetia',
    locationName: 'Kejetia / Adum Market',
    shopId: 'shop-adum-main',
    merchantId: 'merch-adum-01',
    submitterUid: 'merch-kojo-01',
    submitterRole: 'merchant',
    sourceType: 'verified_merchant',
    pricePesewas: 12_500, // GHS 125.00
    observedDate: '2026-11-02',
    observedAt: '2026-11-02T10:15:00.000Z',
    status: 'active'
  },
  {
    id: 'pr-rice5-3',
    productId: 'prod-perfumed-rice',
    variantId: 'var-rice-5kg',
    locationId: 'loc-spintex',
    locationName: 'Spintex Supermarket Corridor',
    submitterUid: 'contrib-abena-01',
    submitterRole: 'contributor',
    sourceType: 'community',
    pricePesewas: 13_500, // GHS 135.00
    observedDate: '2026-11-03',
    observedAt: '2026-11-03T08:00:00.000Z',
    status: 'active'
  },
  {
    id: 'pr-rice5-outlier',
    productId: 'prod-perfumed-rice',
    variantId: 'var-rice-5kg',
    locationId: 'loc-kaneshie',
    locationName: 'Kaneshie Market Complex',
    submitterUid: 'contrib-typo-99',
    submitterRole: 'contributor',
    sourceType: 'community',
    pricePesewas: 42_000, // GHS 420.00 — clear 25kg bag typo submitted under 5kg variant
    observedDate: '2026-11-02',
    observedAt: '2026-11-02T16:00:00.000Z',
    status: 'active'
  },
  {
    id: 'pr-oil1l-1',
    productId: 'prod-frytol-oil',
    variantId: 'var-oil-1l',
    locationId: 'loc-kaneshie',
    locationName: 'Kaneshie Market Complex',
    submitterUid: 'contrib-abena-01',
    submitterRole: 'contributor',
    sourceType: 'community',
    pricePesewas: 4_200, // GHS 42.00
    observedDate: '2026-11-01',
    observedAt: '2026-11-01T11:00:00.000Z',
    status: 'active'
  },
  {
    id: 'pr-oil1l-2',
    productId: 'prod-frytol-oil',
    variantId: 'var-oil-1l',
    locationId: 'loc-kejetia',
    locationName: 'Kejetia / Adum Market',
    shopId: 'shop-adum-main',
    merchantId: 'merch-adum-01',
    submitterUid: 'merch-kojo-01',
    submitterRole: 'merchant',
    sourceType: 'verified_merchant',
    pricePesewas: 4_000, // GHS 40.00
    observedDate: '2026-11-02',
    observedAt: '2026-11-02T12:00:00.000Z',
    status: 'active'
  },
  {
    id: 'pr-cement-1',
    productId: 'prod-ghacem-cement',
    variantId: 'var-cement-50kg',
    locationId: 'loc-takoradi',
    locationName: 'Takoradi Market Circle',
    submitterUid: 'contrib-abena-01',
    submitterRole: 'contributor',
    sourceType: 'community',
    pricePesewas: 10_800, // GHS 108.00 (single submission n=1 — explicitly badged as single submission!)
    observedDate: '2026-11-02',
    observedAt: '2026-11-02T14:00:00.000Z',
    status: 'active'
  },
  {
    id: 'pr-eggs-1',
    productId: 'prod-poultry-eggs',
    variantId: 'var-eggs-crate30',
    locationId: 'loc-makola',
    locationName: 'Makola Central Market',
    submitterUid: 'contrib-abena-01',
    submitterRole: 'contributor',
    sourceType: 'community',
    pricePesewas: 6_800, // GHS 68.00
    observedDate: '2026-11-01',
    observedAt: '2026-11-01T08:30:00.000Z',
    status: 'active'
  },
  {
    id: 'pr-eggs-2',
    productId: 'prod-poultry-eggs',
    variantId: 'var-eggs-crate30',
    locationId: 'loc-kejetia',
    locationName: 'Kejetia / Adum Market',
    submitterUid: 'merch-kojo-01',
    submitterRole: 'merchant',
    sourceType: 'verified_merchant',
    pricePesewas: 6_200, // GHS 62.00
    observedDate: '2026-11-03',
    observedAt: '2026-11-03T07:45:00.000Z',
    status: 'active'
  }
];

export const SEED_REPORTS: SuspiciousPriceReport[] = [
  {
    id: 'rep-001',
    priceId: 'pr-rice5-outlier',
    variantId: 'var-rice-5kg',
    reporterUid: 'contrib-abena-01',
    reason: 'wrong_pack_size',
    details: 'GHS 420.00 looks like a 15kg/25kg bag price entered under the 5kg variant.',
    status: 'open',
    createdAt: '2026-11-02T17:00:00.000Z',
    updatedAt: '2026-11-02T17:00:00.000Z'
  }
];

export const SEED_MODERATION_ACTIONS: ModerationActionRecord[] = [
  {
    id: 'modact-001',
    actorUid: 'mod-esi-01',
    actionType: 'VERIFY_MERCHANT',
    targetCollection: 'merchants',
    targetId: 'merch-adum-01',
    reason: 'Confirmed physical wholesale store #14 at Adum Kejetia footbridge.',
    createdAt: '2026-10-15T10:00:00.000Z'
  }
];
