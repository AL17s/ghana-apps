import { generateRandomId, nowISO, todayAccraDate } from '@ghana-apps/core';
import { collection, doc, getDoc, getDocs, limit, query, setDoc, updateDoc, where } from 'firebase/firestore';
import {
  SEED_LOCATIONS,
  SEED_MERCHANTS,
  SEED_MODERATION_ACTIONS,
  SEED_PRICES,
  SEED_PRODUCTS,
  SEED_REPORTS,
  SEED_SHOPS,
  SEED_USERS,
  SEED_VARIANTS
} from '../data/seedData';
import { computeVariantPriceSummary } from '../domain/priceStatsEngine';
import {
  MarketLocation,
  MerchantProfile,
  ModerationActionRecord,
  PriceCheckRole,
  PriceObservation,
  PriceSourceType,
  ProductItem,
  ProductVariant,
  ShopRecord,
  SuspiciousPriceReport,
  UserProfile,
  VariantPriceSummary
} from '../types';
import { getFirebaseBundle } from './firebaseClient';

export interface PriceCheckSnapshot {
  dataMode: 'firebase' | 'local-demo';
  currentUser: UserProfile;
  products: ProductItem[];
  variants: ProductVariant[];
  locations: MarketLocation[];
  merchants: MerchantProfile[];
  shops: ShopRecord[];
  prices: PriceObservation[];
  summaries: Record<string, VariantPriceSummary>;
  reports: SuspiciousPriceReport[];
  moderationActions: ModerationActionRecord[];
}

const STORAGE_KEY = 'pricecheck_gh_demo_state_v1';

interface LocalState {
  activeRole: PriceCheckRole;
  products: ProductItem[];
  variants: ProductVariant[];
  locations: MarketLocation[];
  merchants: MerchantProfile[];
  shops: ShopRecord[];
  prices: PriceObservation[];
  reports: SuspiciousPriceReport[];
  moderationActions: ModerationActionRecord[];
}

const ROLE_UID: Record<PriceCheckRole, string> = {
  public_user: 'pub-visitor',
  contributor: 'contrib-abena-01',
  merchant: 'merch-kojo-01',
  moderator: 'mod-esi-01',
  administrator: 'admin-nana-01'
};

function loadLocal(): LocalState {
  if (typeof window !== 'undefined') {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        return JSON.parse(raw) as LocalState;
      } catch {
        // reset corrupted state
      }
    }
  }
  return {
    activeRole: 'contributor',
    products: structuredClone(SEED_PRODUCTS),
    variants: structuredClone(SEED_VARIANTS),
    locations: structuredClone(SEED_LOCATIONS),
    merchants: structuredClone(SEED_MERCHANTS),
    shops: structuredClone(SEED_SHOPS),
    prices: structuredClone(SEED_PRICES),
    reports: structuredClone(SEED_REPORTS),
    moderationActions: structuredClone(SEED_MODERATION_ACTIONS)
  };
}

function saveLocal(state: LocalState): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }
}

function buildSummaries(variants: ProductVariant[], prices: PriceObservation[]): Record<string, VariantPriceSummary> {
  const today = todayAccraDate();
  return Object.fromEntries(variants.map((v) => [v.id, computeVariantPriceSummary(v.id, prices, today)]));
}

function isStaffRole(role: PriceCheckRole): boolean {
  return role === 'moderator' || role === 'administrator';
}

export const priceService = {
  async loadSnapshot(preferredRole?: PriceCheckRole): Promise<PriceCheckSnapshot> {
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      const uid = bundle.auth.currentUser.uid;
      const now = nowISO();
      const userSnap = await getDoc(doc(bundle.db, 'users', uid));
      const currentUser: UserProfile = userSnap.exists()
        ? (userSnap.data() as UserProfile)
        : {
            uid,
            email: bundle.auth.currentUser.email || 'shopper@pricecheck.org.gh',
            displayName: bundle.auth.currentUser.displayName || 'Ghana Shopper',
            role: 'contributor',
            city: 'Accra',
            createdAt: now,
            updatedAt: now
          };
      if (!userSnap.exists()) await setDoc(doc(bundle.db, 'users', uid), currentUser);

      const [prodSnap, varSnap, locSnap, merSnap, shopSnap, priceSnap] = await Promise.all([
        getDocs(query(collection(bundle.db, 'products'), limit(100))),
        getDocs(query(collection(bundle.db, 'product_variants'), limit(200))),
        getDocs(query(collection(bundle.db, 'locations'), limit(50))),
        getDocs(query(collection(bundle.db, 'merchants'), limit(50))),
        getDocs(query(collection(bundle.db, 'shops'), limit(50))),
        getDocs(query(collection(bundle.db, 'prices'), where('status', 'in', ['active', 'flagged']), limit(300)))
      ]);
      const variants = varSnap.docs.map((d) => d.data() as ProductVariant);
      const prices = priceSnap.docs.map((d) => d.data() as PriceObservation);

      let reports: SuspiciousPriceReport[] = [];
      let moderationActions: ModerationActionRecord[] = [];
      if (isStaffRole(currentUser.role)) {
        const [repSnap, actSnap] = await Promise.all([
          getDocs(query(collection(bundle.db, 'price_reports'), limit(50))),
          getDocs(query(collection(bundle.db, 'moderation_actions'), limit(50)))
        ]);
        reports = repSnap.docs.map((d) => d.data() as SuspiciousPriceReport);
        moderationActions = actSnap.docs.map((d) => d.data() as ModerationActionRecord);
      }

      return {
        dataMode: 'firebase',
        currentUser,
        products: prodSnap.docs.map((d) => d.data() as ProductItem),
        variants,
        locations: locSnap.docs.map((d) => d.data() as MarketLocation),
        merchants: merSnap.docs.map((d) => d.data() as MerchantProfile),
        shops: shopSnap.docs.map((d) => d.data() as ShopRecord),
        prices,
        summaries: buildSummaries(variants, prices),
        reports,
        moderationActions
      };
    }

    const state = loadLocal();
    if (preferredRole && preferredRole !== state.activeRole) {
      state.activeRole = preferredRole;
      saveLocal(state);
    }
    const currentUser = SEED_USERS[ROLE_UID[state.activeRole]];
    const visiblePrices = state.prices.filter((p) => p.status !== 'archived');
    return {
      dataMode: 'local-demo',
      currentUser,
      products: state.products,
      variants: state.variants,
      locations: state.locations,
      merchants: state.merchants,
      shops: state.shops,
      prices: visiblePrices,
      summaries: buildSummaries(state.variants, visiblePrices),
      reports: isStaffRole(currentUser.role) ? state.reports : state.reports.filter((r) => r.reporterUid === currentUser.uid),
      moderationActions: isStaffRole(currentUser.role) ? state.moderationActions : []
    };
  },

  async submitPrice(input: {
    user: UserProfile;
    variant: ProductVariant;
    location: MarketLocation;
    pricePesewas: number;
    observedDate: string;
    merchant?: MerchantProfile;
    shopId?: string;
  }): Promise<PriceObservation> {
    if (input.user.role === 'public_user') {
      throw new Error('Sign in as a contributor or merchant to submit prices.');
    }
    if (!Number.isInteger(input.pricePesewas) || input.pricePesewas <= 0 || input.pricePesewas > 100_000_000) {
      throw new Error('Price must be a positive GHS amount up to GHS 1,000,000.00.');
    }
    const today = todayAccraDate();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.observedDate) || input.observedDate > today) {
      throw new Error('Observed date must be today or earlier (Africa/Accra).');
    }

    let sourceType: PriceSourceType = 'community';
    if (input.user.role === 'merchant' && input.merchant && input.merchant.ownerUid === input.user.uid) {
      sourceType = input.merchant.verificationStatus === 'verified' ? 'verified_merchant' : 'unverified_merchant';
    }

    const observation: PriceObservation = {
      id: generateRandomId('pr'),
      productId: input.variant.productId,
      variantId: input.variant.id,
      locationId: input.location.id,
      locationName: input.location.name,
      shopId: sourceType === 'community' ? undefined : input.shopId,
      merchantId: sourceType === 'community' ? undefined : input.merchant?.id,
      submitterUid: input.user.uid,
      submitterRole: input.user.role === 'merchant' ? 'merchant' : 'contributor',
      sourceType,
      pricePesewas: input.pricePesewas,
      observedDate: input.observedDate,
      observedAt: nowISO(),
      status: 'active'
    };

    const clean = Object.fromEntries(Object.entries(observation).filter(([, v]) => v !== undefined));

    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await setDoc(doc(bundle.db, 'prices', observation.id), clean);
      return observation;
    }
    const state = loadLocal();
    state.prices.unshift(observation);
    saveLocal(state);
    return observation;
  },

  async reportPrice(input: {
    reporterUid: string;
    price: PriceObservation;
    reason: SuspiciousPriceReport['reason'];
    details: string;
  }): Promise<SuspiciousPriceReport> {
    const now = nowISO();
    const report: SuspiciousPriceReport = {
      id: `${input.reporterUid}_${input.price.id}`,
      priceId: input.price.id,
      variantId: input.price.variantId,
      reporterUid: input.reporterUid,
      reason: input.reason,
      details: input.details.trim(),
      status: 'open',
      createdAt: now,
      updatedAt: now
    };
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await setDoc(doc(bundle.db, 'price_reports', report.id), report);
      return report;
    }
    const state = loadLocal();
    if (state.reports.some((r) => r.id === report.id)) {
      throw new Error('You have already reported this price observation.');
    }
    state.reports.unshift(report);
    saveLocal(state);
    return report;
  },

  async resolveReport(
    report: SuspiciousPriceReport,
    decision: 'upheld_archived' | 'dismissed',
    actorUid: string,
    reason: string
  ): Promise<void> {
    const now = nowISO();
    const action: ModerationActionRecord = {
      id: generateRandomId('modact'),
      actorUid,
      actionType: decision === 'upheld_archived' ? 'ARCHIVE_PRICE' : 'DISMISS_REPORT',
      targetCollection: 'prices',
      targetId: report.priceId,
      reason: reason.trim() || decision,
      createdAt: now
    };
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await updateDoc(doc(bundle.db, 'price_reports', report.id), { status: decision, updatedAt: now });
      if (decision === 'upheld_archived') {
        await updateDoc(doc(bundle.db, 'prices', report.priceId), { status: 'archived' });
      }
      await setDoc(doc(bundle.db, 'moderation_actions', action.id), action);
      return;
    }
    const state = loadLocal();
    const rep = state.reports.find((r) => r.id === report.id);
    if (rep) {
      rep.status = decision;
      rep.updatedAt = now;
    }
    if (decision === 'upheld_archived') {
      const p = state.prices.find((x) => x.id === report.priceId);
      if (p) p.status = 'archived';
    }
    state.moderationActions.unshift(action);
    saveLocal(state);
  },

  async setMerchantVerification(
    merchantId: string,
    status: 'verified' | 'suspended',
    actorUid: string
  ): Promise<void> {
    const now = nowISO();
    const action: ModerationActionRecord = {
      id: generateRandomId('modact'),
      actorUid,
      actionType: status === 'verified' ? 'VERIFY_MERCHANT' : 'SUSPEND_MERCHANT',
      targetCollection: 'merchants',
      targetId: merchantId,
      reason: `Merchant set to ${status} after human review.`,
      createdAt: now
    };
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await updateDoc(doc(bundle.db, 'merchants', merchantId), { verificationStatus: status, updatedAt: now });
      await setDoc(doc(bundle.db, 'moderation_actions', action.id), action);
      return;
    }
    const state = loadLocal();
    const m = state.merchants.find((x) => x.id === merchantId);
    if (m) {
      m.verificationStatus = status;
      m.updatedAt = now;
    }
    state.moderationActions.unshift(action);
    saveLocal(state);
  },

  async mergeDuplicateProduct(duplicateId: string, intoId: string, actorUid: string): Promise<void> {
    if (duplicateId === intoId) throw new Error('Choose two different products to merge.');
    const now = nowISO();
    const action: ModerationActionRecord = {
      id: generateRandomId('modact'),
      actorUid,
      actionType: 'MERGE_DUPLICATE_PRODUCT',
      targetCollection: 'products',
      targetId: duplicateId,
      reason: `Merged into ${intoId}`,
      createdAt: now
    };
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await updateDoc(doc(bundle.db, 'products', duplicateId), {
        status: 'merged_duplicate',
        mergedIntoProductId: intoId,
        updatedAt: now
      });
      await setDoc(doc(bundle.db, 'moderation_actions', action.id), action);
      return;
    }
    const state = loadLocal();
    const p = state.products.find((x) => x.id === duplicateId);
    if (p) {
      p.status = 'merged_duplicate';
      p.mergedIntoProductId = intoId;
      p.updatedAt = now;
    }
    state.moderationActions.unshift(action);
    saveLocal(state);
  },

  async toggleLocation(locationId: string, actorUid: string): Promise<void> {
    const state = loadLocal();
    const loc = state.locations.find((l) => l.id === locationId);
    if (!loc) return;
    loc.active = !loc.active;
    state.moderationActions.unshift({
      id: generateRandomId('modact'),
      actorUid,
      actionType: loc.active ? 'ACTIVATE_LOCATION' : 'DEACTIVATE_LOCATION',
      targetCollection: 'locations',
      targetId: locationId,
      reason: `${loc.name} set ${loc.active ? 'active' : 'inactive'}`,
      createdAt: nowISO()
    });
    saveLocal(state);
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await updateDoc(doc(bundle.db, 'locations', locationId), { active: loc.active });
    }
  }
};
