import {
  assertNonNegativePesewas,
  assertPositivePesewas,
  deterministicSubmissionId,
  generateRandomId,
  isValidGhanaPhone,
  nowISO,
  todayAccraDate,
} from '@ghana-apps/core';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { createMarketMateSeed, type MarketMateDataset } from '../data/seedData';
import { computeSaleFromCart, type CartDraftLine } from '../domain/operations';
import type {
  AuditLogEntry,
  Business,
  BusinessMember,
  CreditPaymentEntry,
  Customer,
  CustomerCreditEntry,
  ExpenseRecord,
  InventoryTransaction,
  MerchantRole,
  MerchantSettings,
  NotificationItem,
  Product,
  ProductVariant,
  SaleItem,
  SalePaymentMode,
  SaleRecord,
  Supplier,
  SupportTicket,
  UserProfile,
} from '../types';
import { getFirebaseConnection } from './firebaseClient';

const STORAGE_KEY = 'marketmate_gh_v1_dataset';
const ACTIVE_UID_KEY = 'marketmate_gh_v1_active_uid';

function loadLocal(): MarketMateDataset {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as MarketMateDataset;
  } catch {
    // ignore
  }
  const seed = createMarketMateSeed();
  saveLocal(seed);
  return seed;
}

function saveLocal(ds: MarketMateDataset): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ds));
  } catch {
    // ignore
  }
}

export interface MarketMateSnapshot {
  mode: 'firebase' | 'demo-local';
  currentUser: UserProfile | null;
  business: Business | null;
  membership: BusinessMember | null;
  members: BusinessMember[];
  products: Product[];
  variants: ProductVariant[];
  inventoryTransactions: InventoryTransaction[];
  sales: SaleRecord[];
  saleItems: SaleItem[];
  expenses: ExpenseRecord[];
  customers: Customer[];
  customerCredit: CustomerCreditEntry[];
  creditPayments: CreditPaymentEntry[];
  suppliers: Supplier[];
  notifications: NotificationItem[];
  settings: MerchantSettings | null;
  supportTickets: SupportTicket[];
  auditLogs: AuditLogEntry[];
  fetchedAt: string;
}

export const marketmateService = {
  isFirebaseConfigured(): boolean {
    return getFirebaseConnection().configured;
  },

  switchDemoRole(uid: string): void {
    localStorage.setItem(ACTIVE_UID_KEY, uid);
  },

  resetDemoData(): void {
    saveLocal(createMarketMateSeed());
    localStorage.setItem(ACTIVE_UID_KEY, 'usr_esi_owner');
  },

  subscribeAuth(cb: (uid: string | null) => void): () => void {
    const conn = getFirebaseConnection();
    if (conn.configured && conn.auth) {
      return onAuthStateChanged(conn.auth, (u) => cb(u ? u.uid : null));
    }
    const uid = localStorage.getItem(ACTIVE_UID_KEY) ?? 'usr_esi_owner';
    cb(uid === 'signed_out' ? null : uid);
    return () => {};
  },

  async signInEmail(email: string, password: string): Promise<void> {
    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.auth) {
      const ds = loadLocal();
      const found = ds.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
      if (!found) {
        throw new Error('Demo account not found. Choose a Ghana demo role below or register.');
      }
      localStorage.setItem(ACTIVE_UID_KEY, found.uid);
      return;
    }
    await signInWithEmailAndPassword(conn.auth, email.trim(), password);
  },

  async registerEmail(fullName: string, email: string, password: string): Promise<void> {
    if (fullName.trim().length < 2) throw new Error('Enter your full name.');
    const conn = getFirebaseConnection();
    const now = nowISO();
    if (!conn.configured || !conn.auth || !conn.db) {
      const ds = loadLocal();
      const uid = generateRandomId('usr');
      ds.users.push({
        uid,
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        platformRole: 'user',
        activeBusinessId: null,
        onboardingCompleted: false,
        createdAt: now,
      });
      saveLocal(ds);
      localStorage.setItem(ACTIVE_UID_KEY, uid);
      return;
    }
    const cred = await createUserWithEmailAndPassword(conn.auth, email.trim(), password);
    await setDoc(doc(conn.db, 'users', cred.user.uid), {
      uid: cred.user.uid,
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      platformRole: 'user',
      activeBusinessId: null,
      onboardingCompleted: false,
      createdAt: now,
    } satisfies UserProfile);
  },

  async signInGoogle(): Promise<void> {
    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.auth || !conn.db) {
      throw new Error('Configure Firebase Spark keys in .env to enable Google Sign-In.');
    }
    const res = await signInWithPopup(conn.auth, new GoogleAuthProvider());
    const ref = doc(conn.db, 'users', res.user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: res.user.uid,
        fullName: res.user.displayName || 'Ghana Merchant',
        email: res.user.email || '',
        platformRole: 'user',
        activeBusinessId: null,
        onboardingCompleted: false,
        createdAt: nowISO(),
      } satisfies UserProfile);
    }
  },

  async signOutUser(): Promise<void> {
    const conn = getFirebaseConnection();
    if (conn.configured && conn.auth) {
      await signOut(conn.auth);
      return;
    }
    localStorage.setItem(ACTIVE_UID_KEY, 'signed_out');
  },

  async loadSnapshot(uid: string | null): Promise<MarketMateSnapshot> {
    const fetchedAt = nowISO();
    const conn = getFirebaseConnection();

    const empty = (mode: 'firebase' | 'demo-local'): MarketMateSnapshot => ({
      mode,
      currentUser: null,
      business: null,
      membership: null,
      members: [],
      products: [],
      variants: [],
      inventoryTransactions: [],
      sales: [],
      saleItems: [],
      expenses: [],
      customers: [],
      customerCredit: [],
      creditPayments: [],
      suppliers: [],
      notifications: [],
      settings: null,
      supportTickets: [],
      auditLogs: [],
      fetchedAt,
    });

    if (!uid) return empty(conn.configured ? 'firebase' : 'demo-local');

    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      const currentUser = ds.users.find((u) => u.uid === uid) ?? null;
      if (!currentUser) return empty('demo-local');

      if (currentUser.platformRole === 'admin') {
        return {
          ...empty('demo-local'),
          currentUser,
          supportTickets: ds.supportTickets,
          auditLogs: ds.auditLogs,
        };
      }

      const membership =
        ds.businessMembers.find(
          (m) =>
            m.uid === uid &&
            m.active &&
            (!currentUser.activeBusinessId || m.businessId === currentUser.activeBusinessId)
        ) ?? null;
      const bizId = membership?.businessId ?? null;
      const business = bizId ? ds.businesses.find((b) => b.id === bizId) ?? null : null;

      return {
        mode: 'demo-local',
        currentUser,
        business,
        membership,
        members: bizId ? ds.businessMembers.filter((m) => m.businessId === bizId) : [],
        products: bizId ? ds.products.filter((p) => p.businessId === bizId) : [],
        variants: bizId ? ds.productVariants.filter((v) => v.businessId === bizId) : [],
        inventoryTransactions: bizId ? ds.inventoryTransactions.filter((t) => t.businessId === bizId) : [],
        sales: bizId ? ds.sales.filter((s) => s.businessId === bizId) : [],
        saleItems: bizId ? ds.saleItems.filter((i) => i.businessId === bizId) : [],
        expenses: bizId ? ds.expenses.filter((e) => e.businessId === bizId) : [],
        customers: bizId ? ds.customers.filter((c) => c.businessId === bizId) : [],
        customerCredit: bizId ? ds.customerCredit.filter((c) => c.businessId === bizId) : [],
        creditPayments: bizId ? ds.creditPayments.filter((p) => p.businessId === bizId) : [],
        suppliers: bizId ? ds.suppliers.filter((s) => s.businessId === bizId) : [],
        notifications: bizId ? ds.notifications.filter((n) => n.businessId === bizId) : [],
        settings: bizId ? ds.settings.find((s) => s.businessId === bizId) ?? null : null,
        supportTickets: ds.supportTickets.filter((t) => t.createdByUid === uid),
        auditLogs:
          bizId && membership?.role === 'owner'
            ? ds.auditLogs.filter((a) => a.businessId === bizId)
            : [],
        fetchedAt,
      };
    }

    const db = conn.db;
    const uSnap = await getDoc(doc(db, 'users', uid));
    const currentUser = uSnap.exists() ? (uSnap.data() as UserProfile) : null;
    if (!currentUser) return empty('firebase');

    if (currentUser.platformRole === 'admin') {
      const [tSnap, aSnap] = await Promise.all([
        getDocs(query(collection(db, 'support_tickets'), limit(100))),
        getDocs(query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(100))),
      ]);
      return {
        ...empty('firebase'),
        currentUser,
        supportTickets: tSnap.docs.map((d) => d.data() as SupportTicket),
        auditLogs: aSnap.docs.map((d) => d.data() as AuditLogEntry),
      };
    }

    let bizId = currentUser.activeBusinessId;
    let membership: BusinessMember | null = null;
    if (bizId) {
      const mSnap = await getDoc(doc(db, 'business_members', `${bizId}_${uid}`));
      if (mSnap.exists() && (mSnap.data() as BusinessMember).active) {
        membership = mSnap.data() as BusinessMember;
      }
    }
    if (!membership) {
      const mList = await getDocs(
        query(collection(db, 'business_members'), where('uid', '==', uid), limit(5))
      );
      const active = mList.docs.map((d) => d.data() as BusinessMember).find((m) => m.active);
      if (active) {
        membership = active;
        bizId = active.businessId;
      }
    }
    if (!bizId || !membership) {
      return { ...empty('firebase'), currentUser };
    }

    const byBiz = (col: string, max = 300) =>
      getDocs(query(collection(db, col), where('businessId', '==', bizId), limit(max)));

    const [
      bizSnap,
      setSnap,
      memSnap,
      prdSnap,
      varSnap,
      invSnap,
      salSnap,
      itmSnap,
      expSnap,
      cstSnap,
      ccSnap,
      cpSnap,
      supSnap,
      ntfSnap,
    ] = await Promise.all([
      getDoc(doc(db, 'businesses', bizId)),
      getDoc(doc(db, 'settings', bizId)),
      byBiz('business_members', 50),
      byBiz('products', 200),
      byBiz('product_variants', 300),
      byBiz('inventory_transactions', 500),
      byBiz('sales', 300),
      byBiz('sale_items', 500),
      byBiz('expenses', 300),
      byBiz('customers', 200),
      byBiz('customer_credit', 300),
      byBiz('credit_payments', 300),
      byBiz('suppliers', 100),
      byBiz('notifications', 50),
    ]);

    let auditLogs: AuditLogEntry[] = [];
    if (membership.role === 'owner') {
      const audSnap = await byBiz('audit_logs', 100);
      auditLogs = audSnap.docs.map((d) => d.data() as AuditLogEntry);
    }

    return {
      mode: 'firebase',
      currentUser,
      business: bizSnap.exists() ? (bizSnap.data() as Business) : null,
      membership,
      members: memSnap.docs.map((d) => d.data() as BusinessMember),
      products: prdSnap.docs.map((d) => d.data() as Product),
      variants: varSnap.docs.map((d) => d.data() as ProductVariant),
      inventoryTransactions: invSnap.docs.map((d) => d.data() as InventoryTransaction),
      sales: salSnap.docs.map((d) => d.data() as SaleRecord),
      saleItems: itmSnap.docs.map((d) => d.data() as SaleItem),
      expenses: expSnap.docs.map((d) => d.data() as ExpenseRecord),
      customers: cstSnap.docs.map((d) => d.data() as Customer),
      customerCredit: ccSnap.docs.map((d) => d.data() as CustomerCreditEntry),
      creditPayments: cpSnap.docs.map((d) => d.data() as CreditPaymentEntry),
      suppliers: supSnap.docs.map((d) => d.data() as Supplier),
      notifications: ntfSnap.docs.map((d) => d.data() as NotificationItem),
      settings: setSnap.exists() ? (setSnap.data() as MerchantSettings) : null,
      supportTickets: [],
      auditLogs,
      fetchedAt,
    };
  },

  async saveBusinessSetup(params: {
    actor: UserProfile;
    existing: Business | null;
    name: string;
    businessType: string;
    location: string;
    phone: string;
    defaultLowStockThreshold: number;
  }): Promise<void> {
    const name = params.name.trim();
    const location = params.location.trim();
    const phone = params.phone.trim();
    if (name.length < 2) throw new Error('Enter your shop name.');
    if (!location) throw new Error('Enter your shop market or town location.');
    if (!isValidGhanaPhone(phone)) throw new Error('Enter a valid Ghana phone number.');
    if (!Number.isInteger(params.defaultLowStockThreshold) || params.defaultLowStockThreshold < 0) {
      throw new Error('Default low-stock threshold must be 0 or higher.');
    }

    const now = nowISO();
    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      if (params.existing) {
        const idx = ds.businesses.findIndex((b) => b.id === params.existing!.id);
        if (idx >= 0) {
          ds.businesses[idx] = {
            ...ds.businesses[idx],
            name,
            businessType: params.businessType,
            location,
            phone,
            defaultLowStockThreshold: params.defaultLowStockThreshold,
            updatedAt: now,
          };
        }
      } else {
        const id = generateRandomId('biz');
        ds.businesses.push({
          id,
          ownerUid: params.actor.uid,
          name,
          businessType: params.businessType,
          location,
          phone,
          defaultLowStockThreshold: params.defaultLowStockThreshold,
          status: 'active',
          createdAt: now,
          updatedAt: now,
        });
        ds.businessMembers.push({
          id: `${id}_${params.actor.uid}`,
          businessId: id,
          uid: params.actor.uid,
          memberName: params.actor.fullName,
          memberEmail: params.actor.email,
          role: 'owner',
          active: true,
          addedByUid: params.actor.uid,
          createdAt: now,
        });
        ds.settings.push({
          businessId: id,
          aiAssistantEnabled: false,
          expenseCategories: [
            'ECG Prepaid Electricity',
            'Shop Rent & AMA Levy',
            'Kayayei & Aboboyaa Haulage',
            'Packaging & Polybags',
            'Staff Chop / Allowance',
          ],
          updatedByUid: params.actor.uid,
          updatedAt: now,
        });
        const u = ds.users.find((x) => x.uid === params.actor.uid);
        if (u) {
          u.activeBusinessId = id;
          u.onboardingCompleted = true;
        }
      }
      saveLocal(ds);
      return;
    }

    const db = conn.db;
    if (params.existing) {
      await updateDoc(doc(db, 'businesses', params.existing.id), {
        name,
        businessType: params.businessType,
        location,
        phone,
        defaultLowStockThreshold: params.defaultLowStockThreshold,
        updatedAt: now,
      });
    } else {
      const id = generateRandomId('biz');
      const batch = writeBatch(db);
      batch.set(doc(db, 'businesses', id), {
        id,
        ownerUid: params.actor.uid,
        name,
        businessType: params.businessType,
        location,
        phone,
        defaultLowStockThreshold: params.defaultLowStockThreshold,
        status: 'active',
        createdAt: now,
        updatedAt: now,
      } satisfies Business);
      batch.set(doc(db, 'business_members', `${id}_${params.actor.uid}`), {
        id: `${id}_${params.actor.uid}`,
        businessId: id,
        uid: params.actor.uid,
        memberName: params.actor.fullName,
        memberEmail: params.actor.email,
        role: 'owner',
        active: true,
        addedByUid: params.actor.uid,
        createdAt: now,
      } satisfies BusinessMember);
      batch.set(doc(db, 'settings', id), {
        businessId: id,
        aiAssistantEnabled: false,
        expenseCategories: [
          'ECG Prepaid Electricity',
          'Shop Rent & AMA Levy',
          'Kayayei & Aboboyaa Haulage',
          'Packaging & Polybags',
        ],
        updatedByUid: params.actor.uid,
        updatedAt: now,
      } satisfies MerchantSettings);
      batch.update(doc(db, 'users', params.actor.uid), {
        activeBusinessId: id,
        onboardingCompleted: true,
      });
      await batch.commit();
    }
  },

  async createProductWithVariant(params: {
    actor: UserProfile;
    role: MerchantRole;
    businessId: string;
    name: string;
    category: string;
    sku: string;
    variantLabel: string;
    sellingPricePesewas: number;
    costPricePesewas: number;
    lowStockThreshold: number;
    initialStock: number;
  }): Promise<void> {
    if (params.role === 'staff') {
      throw new Error('Only Owners and Managers can add catalogue products.');
    }
    assertPositivePesewas(params.sellingPricePesewas, 'Selling price');
    assertNonNegativePesewas(params.costPricePesewas, 'Cost price');
    if (!Number.isInteger(params.initialStock) || params.initialStock < 0) {
      throw new Error('Opening stock must be 0 or a positive whole number.');
    }

    const now = nowISO();
    const productId = deterministicSubmissionId('prd', [params.businessId, params.name, params.variantLabel]);
    const variantId = deterministicSubmissionId('var', [params.businessId, params.sku || params.name, params.variantLabel]);

    const product: Product = {
      id: productId,
      businessId: params.businessId,
      name: params.name.trim(),
      category: params.category.trim(),
      status: 'active',
      createdByUid: params.actor.uid,
      createdAt: now,
      updatedAt: now,
    };
    const variant: ProductVariant = {
      id: variantId,
      businessId: params.businessId,
      productId,
      sku: params.sku.trim().toUpperCase() || `SKU-${variantId.slice(-6).toUpperCase()}`,
      variantLabel: params.variantLabel.trim() || 'Standard',
      sellingPricePesewas: params.sellingPricePesewas,
      costPricePesewas: params.costPricePesewas,
      lowStockThreshold: params.lowStockThreshold,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };
    const openingTx: InventoryTransaction | null =
      params.initialStock > 0
        ? {
            id: generateRandomId('inv'),
            businessId: params.businessId,
            productId,
            variantId,
            txType: 'RESTOCK',
            quantityDelta: params.initialStock,
            reason: 'Opening stock recorded via inventory_transactions',
            referenceSaleId: null,
            supplierId: null,
            recordedByUid: params.actor.uid,
            recordedByName: params.actor.fullName,
            businessDate: todayAccraDate(),
            createdAt: now,
          }
        : null;

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      if (ds.productVariants.some((v) => v.id === variantId)) {
        throw new Error('This product variant already exists.');
      }
      ds.products.push(product);
      ds.productVariants.push(variant);
      if (openingTx) ds.inventoryTransactions.push(openingTx);
      saveLocal(ds);
      return;
    }

    const batch = writeBatch(conn.db);
    batch.set(doc(conn.db, 'products', productId), product);
    batch.set(doc(conn.db, 'product_variants', variantId), variant);
    if (openingTx) batch.set(doc(conn.db, 'inventory_transactions', openingTx.id), openingTx);
    await batch.commit();
  },

  async updateVariantPrices(params: {
    actor: UserProfile;
    role: MerchantRole;
    businessId: string;
    variantId: string;
    sellingPricePesewas: number;
    costPricePesewas: number;
  }): Promise<void> {
    if (params.role === 'staff') {
      throw new Error('Staff cannot change product prices.');
    }
    assertPositivePesewas(params.sellingPricePesewas, 'Selling price');
    assertNonNegativePesewas(params.costPricePesewas, 'Cost price');
    const now = nowISO();

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      const v = ds.productVariants.find((x) => x.id === params.variantId && x.businessId === params.businessId);
      if (v) {
        v.sellingPricePesewas = params.sellingPricePesewas;
        v.costPricePesewas = params.costPricePesewas;
        v.updatedAt = now;
        ds.auditLogs.unshift({
          id: generateRandomId('aud'),
          actorUid: params.actor.uid,
          actorName: params.actor.fullName,
          businessId: params.businessId,
          action: 'PRICE_UPDATED_FUTURE_ONLY',
          targetId: params.variantId,
          details: `Updated ${v.variantLabel} price to ${params.sellingPricePesewas}p (historical sales untouched)`,
          createdAt: now,
        });
        saveLocal(ds);
      }
      return;
    }

    const batch = writeBatch(conn.db);
    batch.update(doc(conn.db, 'product_variants', params.variantId), {
      sellingPricePesewas: params.sellingPricePesewas,
      costPricePesewas: params.costPricePesewas,
      updatedAt: now,
    });
    const audId = generateRandomId('aud');
    batch.set(doc(conn.db, 'audit_logs', audId), {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      businessId: params.businessId,
      action: 'PRICE_UPDATED_FUTURE_ONLY',
      targetId: params.variantId,
      details: `Updated variant ${params.variantId} price to ${params.sellingPricePesewas}p`,
      createdAt: now,
    } satisfies AuditLogEntry);
    await batch.commit();
  },

  async appendStockAdjustment(params: {
    actor: UserProfile;
    role: MerchantRole;
    businessId: string;
    productId: string;
    variantId: string;
    txType: 'RESTOCK' | 'ADJUSTMENT' | 'RETURN_IN';
    quantityDelta: number;
    reason: string;
    supplierId: string | null;
  }): Promise<void> {
    if (params.role === 'staff') {
      throw new Error('Only Owners and Managers can restock or adjust inventory.');
    }
    if (!Number.isInteger(params.quantityDelta) || params.quantityDelta === 0) {
      throw new Error('Stock quantity delta must be a non-zero whole number.');
    }
    if (params.reason.trim().length < 3) {
      throw new Error('Provide an audit reason for this stock transaction.');
    }

    const now = nowISO();
    const tx: InventoryTransaction = {
      id: generateRandomId('inv'),
      businessId: params.businessId,
      productId: params.productId,
      variantId: params.variantId,
      txType: params.txType,
      quantityDelta: params.quantityDelta,
      reason: params.reason.trim(),
      referenceSaleId: null,
      supplierId: params.supplierId,
      recordedByUid: params.actor.uid,
      recordedByName: params.actor.fullName,
      businessDate: todayAccraDate(),
      createdAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      ds.inventoryTransactions.unshift(tx);
      ds.auditLogs.unshift({
        id: generateRandomId('aud'),
        actorUid: params.actor.uid,
        actorName: params.actor.fullName,
        businessId: params.businessId,
        action: `INVENTORY_${params.txType}`,
        targetId: params.variantId,
        details: `Delta ${params.quantityDelta}: ${tx.reason}`,
        createdAt: now,
      });
      saveLocal(ds);
      return;
    }

    const batch = writeBatch(conn.db);
    batch.set(doc(conn.db, 'inventory_transactions', tx.id), tx);
    const audId = generateRandomId('aud');
    batch.set(doc(conn.db, 'audit_logs', audId), {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      businessId: params.businessId,
      action: `INVENTORY_${params.txType}`,
      targetId: params.variantId,
      details: `Delta ${params.quantityDelta}: ${tx.reason}`,
      createdAt: now,
    } satisfies AuditLogEntry);
    await batch.commit();
  },

  async recordSale(params: {
    actor: UserProfile;
    businessId: string;
    cartLines: readonly CartDraftLine[];
    paymentMode: SalePaymentMode;
    amountPaidPesewas: number;
    customerId: string | null;
    creditDueDate: string;
    submissionKey: string;
  }): Promise<SaleRecord> {
    const computed = computeSaleFromCart(params.cartLines);
    const totalPesewas = computed.totalPesewas;

    let paid = totalPesewas;
    let credit = 0;
    if (params.paymentMode === 'CREDIT') {
      if (!params.customerId) throw new Error('Select a customer when recording a credit sale.');
      paid = 0;
      credit = totalPesewas;
    } else if (params.paymentMode === 'PARTIAL_CREDIT') {
      if (!params.customerId) throw new Error('Select a customer for split Cash + Credit sales.');
      assertNonNegativePesewas(params.amountPaidPesewas, 'Upfront amount paid');
      if (params.amountPaidPesewas <= 0 || params.amountPaidPesewas >= totalPesewas) {
        throw new Error('Partial upfront payment must be greater than GHS 0.00 and less than the sale total.');
      }
      paid = params.amountPaidPesewas;
      credit = totalPesewas - paid;
    }

    const now = nowISO();
    const businessDate = todayAccraDate();
    const saleId = deterministicSubmissionId('sale', [
      params.businessId,
      params.actor.uid,
      String(totalPesewas),
      params.submissionKey,
    ]);

    const sale: SaleRecord = {
      id: saleId,
      businessId: params.businessId,
      customerId: params.customerId,
      paymentMode: params.paymentMode,
      totalPesewas,
      amountPaidPesewas: paid,
      creditAmountPesewas: credit,
      itemCount: computed.totalQuantity,
      recordedByUid: params.actor.uid,
      recordedByName: params.actor.fullName,
      businessDate,
      createdAt: now,
    };

    const items: SaleItem[] = computed.snapshots.map((snap, idx) => ({
      id: `${saleId}_item_${idx + 1}`,
      businessId: params.businessId,
      saleId,
      ...snap,
      createdAt: now,
    }));

    const invTxs: InventoryTransaction[] = computed.snapshots.map((snap, idx) => ({
      id: `${saleId}_inv_${idx + 1}`,
      businessId: params.businessId,
      productId: snap.productId,
      variantId: snap.variantId,
      txType: 'SALE_OUT',
      quantityDelta: -snap.quantity,
      reason: `Sale ${saleId}`,
      referenceSaleId: saleId,
      supplierId: null,
      recordedByUid: params.actor.uid,
      recordedByName: params.actor.fullName,
      businessDate,
      createdAt: now,
    }));

    const creditEntry: CustomerCreditEntry | null =
      credit > 0 && params.customerId
        ? {
            id: `${saleId}_cred`,
            businessId: params.businessId,
            customerId: params.customerId,
            saleId,
            entryType: 'CREDIT',
            amountPesewas: credit,
            dueDate: params.creditDueDate,
            note: `Credit portion of sale ${saleId}`,
            recordedByUid: params.actor.uid,
            businessDate,
            createdAt: now,
          }
        : null;

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      if (ds.sales.some((s) => s.id === saleId)) {
        throw new Error('Duplicate sale submission blocked.');
      }
      ds.sales.unshift(sale);
      ds.saleItems.push(...items);
      ds.inventoryTransactions.push(...invTxs);
      if (creditEntry) ds.customerCredit.push(creditEntry);
      saveLocal(ds);
      return sale;
    }

    const existing = await getDoc(doc(conn.db, 'sales', saleId));
    if (existing.exists()) {
      throw new Error('Duplicate sale submission blocked.');
    }

    const batch = writeBatch(conn.db);
    batch.set(doc(conn.db, 'sales', saleId), sale);
    for (const item of items) batch.set(doc(conn.db, 'sale_items', item.id), item);
    for (const inv of invTxs) batch.set(doc(conn.db, 'inventory_transactions', inv.id), inv);
    if (creditEntry) batch.set(doc(conn.db, 'customer_credit', creditEntry.id), creditEntry);
    await batch.commit();
    return sale;
  },

  async addExpense(params: {
    actor: UserProfile;
    businessId: string;
    category: string;
    amountPesewas: number;
    paymentMethod: 'CASH' | 'MOMO' | 'BANK_TRANSFER';
    description: string;
    submissionKey: string;
  }): Promise<void> {
    assertPositivePesewas(params.amountPesewas, 'Expense amount');
    const description = params.description.trim();
    if (!description) throw new Error('Describe the shop expense.');

    const now = nowISO();
    const id = deterministicSubmissionId('exp', [
      params.businessId,
      params.category,
      String(params.amountPesewas),
      params.submissionKey,
    ]);
    const exp: ExpenseRecord = {
      id,
      businessId: params.businessId,
      category: params.category,
      amountPesewas: params.amountPesewas,
      paymentMethod: params.paymentMethod,
      description,
      recordedByUid: params.actor.uid,
      recordedByName: params.actor.fullName,
      businessDate: todayAccraDate(),
      createdAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      if (ds.expenses.some((e) => e.id === id)) throw new Error('Duplicate expense blocked.');
      ds.expenses.unshift(exp);
      saveLocal(ds);
      return;
    }
    await setDoc(doc(conn.db, 'expenses', id), exp);
  },

  async addCustomer(params: {
    actor: UserProfile;
    businessId: string;
    fullName: string;
    phone: string;
    area: string;
  }): Promise<void> {
    if (params.fullName.trim().length < 2) throw new Error('Customer name is required.');
    if (params.phone.trim() && !isValidGhanaPhone(params.phone)) {
      throw new Error('Enter a valid Ghana phone number.');
    }
    const now = nowISO();
    const customer: Customer = {
      id: generateRandomId('cust'),
      businessId: params.businessId,
      fullName: params.fullName.trim(),
      phone: params.phone.trim(),
      area: params.area.trim(),
      status: 'active',
      createdByUid: params.actor.uid,
      createdAt: now,
      updatedAt: now,
    };
    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      ds.customers.push(customer);
      saveLocal(ds);
      return;
    }
    await setDoc(doc(conn.db, 'customers', customer.id), customer);
  },

  async recordCreditPayment(params: {
    actor: UserProfile;
    businessId: string;
    customerId: string;
    amountPesewas: number;
    method: 'CASH' | 'MOMO' | 'BANK_TRANSFER';
    referenceNote: string;
    submissionKey: string;
  }): Promise<void> {
    assertPositivePesewas(params.amountPesewas, 'Repayment amount');
    const now = nowISO();
    const id = deterministicSubmissionId('cp', [
      params.businessId,
      params.customerId,
      String(params.amountPesewas),
      params.submissionKey,
    ]);
    const rec: CreditPaymentEntry = {
      id,
      businessId: params.businessId,
      customerId: params.customerId,
      entryType: 'PAYMENT',
      amountPesewas: params.amountPesewas,
      method: params.method,
      referenceNote: params.referenceNote.trim(),
      recordedByUid: params.actor.uid,
      recordedByName: params.actor.fullName,
      businessDate: todayAccraDate(),
      createdAt: now,
    };
    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      if (ds.creditPayments.some((p) => p.id === id)) throw new Error('Duplicate payment blocked.');
      ds.creditPayments.unshift(rec);
      saveLocal(ds);
      return;
    }
    await setDoc(doc(conn.db, 'credit_payments', id), rec);
  },

  async addSupplier(params: {
    actor: UserProfile;
    role: MerchantRole;
    businessId: string;
    name: string;
    contactPerson: string;
    phone: string;
    marketArea: string;
    suppliedCategories: string;
  }): Promise<void> {
    if (params.role === 'staff') throw new Error('Only Owners and Managers can add suppliers.');
    if (params.name.trim().length < 2) throw new Error('Supplier name is required.');
    const now = nowISO();
    const sup: Supplier = {
      id: generateRandomId('sup'),
      businessId: params.businessId,
      name: params.name.trim(),
      contactPerson: params.contactPerson.trim(),
      phone: params.phone.trim(),
      marketArea: params.marketArea.trim(),
      suppliedCategories: params.suppliedCategories.trim(),
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };
    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      ds.suppliers.push(sup);
      saveLocal(ds);
      return;
    }
    await setDoc(doc(conn.db, 'suppliers', sup.id), sup);
  },

  async markNotificationRead(businessId: string, notifId: string): Promise<void> {
    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      const n = ds.notifications.find((x) => x.id === notifId && x.businessId === businessId);
      if (n) n.read = true;
      saveLocal(ds);
      return;
    }
    await updateDoc(doc(conn.db, 'notifications', notifId), { read: true });
  },

  async updateSettings(params: {
    actor: UserProfile;
    role: MerchantRole;
    businessId: string;
    aiAssistantEnabled: boolean;
    expenseCategories: string[];
  }): Promise<void> {
    if (params.role !== 'owner') throw new Error('Only the Business Owner can change shop settings.');
    const updated: MerchantSettings = {
      businessId: params.businessId,
      aiAssistantEnabled: params.aiAssistantEnabled,
      expenseCategories: params.expenseCategories,
      updatedByUid: params.actor.uid,
      updatedAt: nowISO(),
    };
    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      const idx = ds.settings.findIndex((s) => s.businessId === params.businessId);
      if (idx >= 0) ds.settings[idx] = updated;
      else ds.settings.push(updated);
      saveLocal(ds);
      return;
    }
    await setDoc(doc(conn.db, 'settings', params.businessId), updated);
  },

  async manageMemberRole(params: {
    actor: UserProfile;
    actorRole: MerchantRole;
    businessId: string;
    targetUid: string;
    memberName: string;
    memberEmail: string;
    newRole: MerchantRole;
    active: boolean;
  }): Promise<void> {
    if (params.actorRole !== 'owner') throw new Error('Only the Business Owner can manage staff roles.');
    const now = nowISO();
    const id = `${params.businessId}_${params.targetUid.trim()}`;
    const rec: BusinessMember = {
      id,
      businessId: params.businessId,
      uid: params.targetUid.trim(),
      memberName: params.memberName.trim(),
      memberEmail: params.memberEmail.trim().toLowerCase(),
      role: params.newRole,
      active: params.active,
      addedByUid: params.actor.uid,
      createdAt: now,
    };
    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      const idx = ds.businessMembers.findIndex((m) => m.id === id);
      if (idx >= 0) ds.businessMembers[idx] = { ...ds.businessMembers[idx], role: params.newRole, active: params.active };
      else ds.businessMembers.push(rec);
      ds.auditLogs.unshift({
        id: generateRandomId('aud'),
        actorUid: params.actor.uid,
        actorName: params.actor.fullName,
        businessId: params.businessId,
        action: 'MEMBER_ROLE_CHANGED',
        targetId: params.targetUid,
        details: `${params.memberName} -> role=${params.newRole}, active=${params.active}`,
        createdAt: now,
      });
      saveLocal(ds);
      return;
    }
    const batch = writeBatch(conn.db);
    batch.set(doc(conn.db, 'business_members', id), rec, { merge: true });
    const audId = generateRandomId('aud');
    batch.set(doc(conn.db, 'audit_logs', audId), {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      businessId: params.businessId,
      action: 'MEMBER_ROLE_CHANGED',
      targetId: params.targetUid,
      details: `${params.memberName} -> role=${params.newRole}, active=${params.active}`,
      createdAt: now,
    } satisfies AuditLogEntry);
    await batch.commit();
  },

  async resolveSupportTicket(params: {
    actor: UserProfile;
    ticketId: string;
    status: 'open' | 'in_review' | 'resolved';
    resolutionNote: string;
  }): Promise<void> {
    if (params.actor.platformRole !== 'admin') throw new Error('Platform admin required.');
    const now = nowISO();
    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      const t = ds.supportTickets.find((x) => x.id === params.ticketId);
      if (t) {
        t.status = params.status;
        t.resolutionNote = params.resolutionNote.trim();
        t.updatedAt = now;
      }
      saveLocal(ds);
      return;
    }
    await updateDoc(doc(conn.db, 'support_tickets', params.ticketId), {
      status: params.status,
      resolutionNote: params.resolutionNote.trim(),
      updatedAt: now,
    });
  },
};
