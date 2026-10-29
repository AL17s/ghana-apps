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
import { createGhanaSeedDataset, type CreditBookDataset } from '../data/seedData';
import type {
  AuditLogEntry,
  Business,
  BusinessMember,
  BusinessRole,
  BusinessSettings,
  CreditTransaction,
  Customer,
  PaymentEntry,
  PaymentMethod,
  ReminderChannel,
  ReminderRecord,
  SupportTicket,
  UserProfile,
} from '../types';
import { getFirebaseConnection } from './firebaseClient';

const STORAGE_KEY = 'creditbook_gh_v1_dataset';
const SESSION_UID_KEY = 'creditbook_gh_v1_active_uid';

function loadLocalDataset(): CreditBookDataset {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as CreditBookDataset;
    }
  } catch {
    // Fallback to fresh seed if storage is unavailable
  }
  const seed = createGhanaSeedDataset();
  saveLocalDataset(seed);
  return seed;
}

function saveLocalDataset(dataset: CreditBookDataset): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(dataset));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export interface CreditBookSnapshot {
  mode: 'firebase' | 'demo-local';
  currentUser: UserProfile | null;
  business: Business | null;
  membership: BusinessMember | null;
  members: BusinessMember[];
  customers: Customer[];
  creditTransactions: CreditTransaction[];
  payments: PaymentEntry[];
  reminders: ReminderRecord[];
  settings: BusinessSettings | null;
  supportTickets: SupportTicket[];
  auditLogs: AuditLogEntry[];
  fetchedAt: string;
}

export const creditbookService = {
  isFirebaseConfigured(): boolean {
    return getFirebaseConnection().configured;
  },

  resetDemoData(): void {
    const seed = createGhanaSeedDataset();
    saveLocalDataset(seed);
    localStorage.setItem(SESSION_UID_KEY, 'usr_abena_owner');
  },

  switchDemoRole(uid: string): void {
    localStorage.setItem(SESSION_UID_KEY, uid);
  },

  subscribeAuth(callback: (uid: string | null) => void): () => void {
    const conn = getFirebaseConnection();
    if (conn.configured && conn.auth) {
      return onAuthStateChanged(conn.auth, (user) => {
        callback(user ? user.uid : null);
      });
    }
    const savedUid = localStorage.getItem(SESSION_UID_KEY) ?? 'usr_abena_owner';
    callback(savedUid === 'signed_out' ? null : savedUid);
    return () => {};
  },

  async signInEmail(email: string, password: string): Promise<void> {
    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.auth) {
      const ds = loadLocalDataset();
      const found = ds.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
      if (!found) {
        throw new Error('No matching demo account found. Use one of the listed Ghana demo accounts or register.');
      }
      localStorage.setItem(SESSION_UID_KEY, found.uid);
      return;
    }
    await signInWithEmailAndPassword(conn.auth, email.trim(), password);
  },

  async registerEmail(fullName: string, email: string, password: string): Promise<void> {
    if (fullName.trim().length < 2) {
      throw new Error('Full name must be at least 2 characters.');
    }
    const conn = getFirebaseConnection();
    const now = nowISO();
    if (!conn.configured || !conn.auth || !conn.db) {
      const ds = loadLocalDataset();
      const uid = generateRandomId('usr');
      const profile: UserProfile = {
        uid,
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        platformRole: 'user',
        activeBusinessId: null,
        createdAt: now,
      };
      ds.users.push(profile);
      saveLocalDataset(ds);
      localStorage.setItem(SESSION_UID_KEY, uid);
      return;
    }

    const cred = await createUserWithEmailAndPassword(conn.auth, email.trim(), password);
    const profile: UserProfile = {
      uid: cred.user.uid,
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      platformRole: 'user',
      activeBusinessId: null,
      createdAt: now,
    };
    await setDoc(doc(conn.db, 'users', cred.user.uid), profile);
  },

  async signInGoogle(): Promise<void> {
    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.auth || !conn.db) {
      throw new Error('Google Sign-In requires Firebase project credentials in .env (see .env.example).');
    }
    const provider = new GoogleAuthProvider();
    const res = await signInWithPopup(conn.auth, provider);
    const userRef = doc(conn.db, 'users', res.user.uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: res.user.uid,
        fullName: res.user.displayName || 'Ghana Trader',
        email: res.user.email || '',
        platformRole: 'user',
        activeBusinessId: null,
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
    localStorage.setItem(SESSION_UID_KEY, 'signed_out');
  },

  async loadSnapshot(uid: string | null): Promise<CreditBookSnapshot> {
    const fetchedAt = nowISO();
    const conn = getFirebaseConnection();

    if (!uid) {
      return {
        mode: conn.configured ? 'firebase' : 'demo-local',
        currentUser: null,
        business: null,
        membership: null,
        members: [],
        customers: [],
        creditTransactions: [],
        payments: [],
        reminders: [],
        settings: null,
        supportTickets: [],
        auditLogs: [],
        fetchedAt,
      };
    }

    if (!conn.configured || !conn.db) {
      const ds = loadLocalDataset();
      const currentUser = ds.users.find((u) => u.uid === uid) ?? null;
      if (!currentUser) {
        return {
          mode: 'demo-local',
          currentUser: null,
          business: null,
          membership: null,
          members: [],
          customers: [],
          creditTransactions: [],
          payments: [],
          reminders: [],
          settings: null,
          supportTickets: [],
          auditLogs: [],
          fetchedAt,
        };
      }

      // Platform admin sees ONLY platform support tickets & platform audit logs — strict business isolation!
      if (currentUser.platformRole === 'admin') {
        return {
          mode: 'demo-local',
          currentUser,
          business: null,
          membership: null,
          members: [],
          customers: [],
          creditTransactions: [],
          payments: [],
          reminders: [],
          settings: null,
          supportTickets: ds.supportTickets,
          auditLogs: ds.auditLogs,
          fetchedAt,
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
        customers: bizId ? ds.customers.filter((c) => c.businessId === bizId) : [],
        creditTransactions: bizId ? ds.creditTransactions.filter((t) => t.businessId === bizId) : [],
        payments: bizId ? ds.payments.filter((p) => p.businessId === bizId) : [],
        reminders: bizId ? ds.reminders.filter((r) => r.businessId === bizId) : [],
        settings: bizId ? ds.settings.find((s) => s.businessId === bizId) ?? null : null,
        supportTickets: ds.supportTickets.filter((t) => t.createdByUid === uid),
        auditLogs:
          bizId && membership?.role === 'owner'
            ? ds.auditLogs.filter((a) => a.businessId === bizId)
            : [],
        fetchedAt,
      };
    }

    // Real Firestore Spark Read Path (paginated/bounded queries to stay low on Spark quota)
    const db = conn.db;
    const userSnap = await getDoc(doc(db, 'users', uid));
    const currentUser = userSnap.exists() ? (userSnap.data() as UserProfile) : null;
    if (!currentUser) {
      return {
        mode: 'firebase',
        currentUser: null,
        business: null,
        membership: null,
        members: [],
        customers: [],
        creditTransactions: [],
        payments: [],
        reminders: [],
        settings: null,
        supportTickets: [],
        auditLogs: [],
        fetchedAt,
      };
    }

    if (currentUser.platformRole === 'admin') {
      const [ticketsSnap, logsSnap] = await Promise.all([
        getDocs(query(collection(db, 'support_tickets'), limit(100))),
        getDocs(query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(100))),
      ]);
      return {
        mode: 'firebase',
        currentUser,
        business: null,
        membership: null,
        members: [],
        customers: [],
        creditTransactions: [],
        payments: [],
        reminders: [],
        settings: null,
        supportTickets: ticketsSnap.docs.map((d) => d.data() as SupportTicket),
        auditLogs: logsSnap.docs.map((d) => d.data() as AuditLogEntry),
        fetchedAt,
      };
    }

    let bizId = currentUser.activeBusinessId;
    let membership: BusinessMember | null = null;

    if (bizId) {
      const memSnap = await getDoc(doc(db, 'business_members', `${bizId}_${uid}`));
      if (memSnap.exists() && (memSnap.data() as BusinessMember).active) {
        membership = memSnap.data() as BusinessMember;
      }
    }

    if (!membership) {
      const memQuery = await getDocs(
        query(collection(db, 'business_members'), where('uid', '==', uid), limit(5))
      );
      const activeMem = memQuery.docs
        .map((d) => d.data() as BusinessMember)
        .find((m) => m.active);
      if (activeMem) {
        membership = activeMem;
        bizId = activeMem.businessId;
      }
    }

    if (!bizId || !membership) {
      const ownTickets = await getDocs(
        query(collection(db, 'support_tickets'), where('createdByUid', '==', uid), limit(25))
      );
      return {
        mode: 'firebase',
        currentUser,
        business: null,
        membership: null,
        members: [],
        customers: [],
        creditTransactions: [],
        payments: [],
        reminders: [],
        settings: null,
        supportTickets: ownTickets.docs.map((d) => d.data() as SupportTicket),
        auditLogs: [],
        fetchedAt,
      };
    }

    const [
      bizSnap,
      settingsSnap,
      membersSnap,
      customersSnap,
      creditsSnap,
      paymentsSnap,
      remindersSnap,
      ticketsSnap,
    ] = await Promise.all([
      getDoc(doc(db, 'businesses', bizId)),
      getDoc(doc(db, 'settings', bizId)),
      getDocs(query(collection(db, 'business_members'), where('businessId', '==', bizId), limit(50))),
      getDocs(query(collection(db, 'customers'), where('businessId', '==', bizId), limit(200))),
      getDocs(query(collection(db, 'credit_transactions'), where('businessId', '==', bizId), limit(500))),
      getDocs(query(collection(db, 'payments'), where('businessId', '==', bizId), limit(500))),
      getDocs(query(collection(db, 'reminders'), where('businessId', '==', bizId), limit(100))),
      getDocs(query(collection(db, 'support_tickets'), where('createdByUid', '==', uid), limit(25))),
    ]);

    let auditLogs: AuditLogEntry[] = [];
    if (membership.role === 'owner') {
      const audSnap = await getDocs(
        query(collection(db, 'audit_logs'), where('businessId', '==', bizId), limit(100))
      );
      auditLogs = audSnap.docs.map((d) => d.data() as AuditLogEntry);
    }

    return {
      mode: 'firebase',
      currentUser,
      business: bizSnap.exists() ? (bizSnap.data() as Business) : null,
      membership,
      members: membersSnap.docs.map((d) => d.data() as BusinessMember),
      customers: customersSnap.docs.map((d) => d.data() as Customer),
      creditTransactions: creditsSnap.docs.map((d) => d.data() as CreditTransaction),
      payments: paymentsSnap.docs.map((d) => d.data() as PaymentEntry),
      reminders: remindersSnap.docs.map((d) => d.data() as ReminderRecord),
      settings: settingsSnap.exists() ? (settingsSnap.data() as BusinessSettings) : null,
      supportTickets: ticketsSnap.docs.map((d) => d.data() as SupportTicket),
      auditLogs,
      fetchedAt,
    };
  },

  async saveBusinessSetup(params: {
    actor: UserProfile;
    existingBusiness: Business | null;
    name: string;
    category: string;
    location: string;
    phone: string;
    defaultDueDays: number;
  }): Promise<void> {
    const name = params.name.trim();
    const category = params.category.trim();
    const location = params.location.trim();
    const phone = params.phone.trim();
    if (name.length < 2 || name.length > 120) {
      throw new Error('Business name must be between 2 and 120 characters.');
    }
    if (!location) {
      throw new Error('Enter your shop market or town location in Ghana.');
    }
    if (!isValidGhanaPhone(phone)) {
      throw new Error('Enter a valid Ghana phone number (e.g. 0244123456 or +233244123456).');
    }
    if (!Number.isInteger(params.defaultDueDays) || params.defaultDueDays < 1 || params.defaultDueDays > 365) {
      throw new Error('Default credit due days must be between 1 and 365 days.');
    }

    const now = nowISO();
    const conn = getFirebaseConnection();

    if (!conn.configured || !conn.db) {
      const ds = loadLocalDataset();
      if (params.existingBusiness) {
        const idx = ds.businesses.findIndex((b) => b.id === params.existingBusiness!.id);
        if (idx >= 0) {
          ds.businesses[idx] = {
            ...ds.businesses[idx],
            name,
            category,
            location,
            phone,
            defaultDueDays: params.defaultDueDays,
            updatedAt: now,
          };
        }
      } else {
        const id = generateRandomId('biz');
        const biz: Business = {
          id,
          ownerUid: params.actor.uid,
          name,
          category,
          location,
          phone,
          defaultDueDays: params.defaultDueDays,
          status: 'active',
          createdAt: now,
          updatedAt: now,
        };
        const member: BusinessMember = {
          id: `${id}_${params.actor.uid}`,
          businessId: id,
          uid: params.actor.uid,
          memberName: params.actor.fullName,
          memberEmail: params.actor.email,
          role: 'owner',
          active: true,
          addedByUid: params.actor.uid,
          createdAt: now,
        };
        const settings: BusinessSettings = {
          businessId: id,
          politeReminderTone: 'FRIENDLY_GHANA',
          overdueGraceDays: 0,
          aiWordingEnabled: false,
          updatedByUid: params.actor.uid,
          updatedAt: now,
        };
        ds.businesses.push(biz);
        ds.businessMembers.push(member);
        ds.settings.push(settings);
        const uIdx = ds.users.findIndex((u) => u.uid === params.actor.uid);
        if (uIdx >= 0) ds.users[uIdx].activeBusinessId = id;
      }
      saveLocalDataset(ds);
      return;
    }

    const db = conn.db;
    if (params.existingBusiness) {
      await updateDoc(doc(db, 'businesses', params.existingBusiness.id), {
        name,
        category,
        location,
        phone,
        defaultDueDays: params.defaultDueDays,
        updatedAt: now,
      });
    } else {
      const id = generateRandomId('biz');
      const batch = writeBatch(db);
      batch.set(doc(db, 'businesses', id), {
        id,
        ownerUid: params.actor.uid,
        name,
        category,
        location,
        phone,
        defaultDueDays: params.defaultDueDays,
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
        politeReminderTone: 'FRIENDLY_GHANA',
        overdueGraceDays: 0,
        aiWordingEnabled: false,
        updatedByUid: params.actor.uid,
        updatedAt: now,
      } satisfies BusinessSettings);
      batch.update(doc(db, 'users', params.actor.uid), { activeBusinessId: id });
      await batch.commit();
    }
  },

  async addCustomer(params: {
    actor: UserProfile;
    businessId: string;
    fullName: string;
    phone: string;
    landmarkOrArea: string;
    creditLimitPesewas: number;
  }): Promise<Customer> {
    const fullName = params.fullName.trim();
    const phone = params.phone.trim();
    const landmarkOrArea = params.landmarkOrArea.trim();
    if (fullName.length < 2 || fullName.length > 120) {
      throw new Error('Customer name must be between 2 and 120 characters.');
    }
    if (phone && !isValidGhanaPhone(phone)) {
      throw new Error('Enter a valid Ghana phone number (e.g. 0244123456).');
    }
    assertNonNegativePesewas(params.creditLimitPesewas, 'Credit limit');

    const now = nowISO();
    const id = deterministicSubmissionId('cust', [params.businessId, fullName, phone]);
    const customer: Customer = {
      id,
      businessId: params.businessId,
      fullName,
      phone,
      landmarkOrArea,
      creditLimitPesewas: params.creditLimitPesewas,
      status: 'active',
      createdByUid: params.actor.uid,
      createdAt: now,
      updatedAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocalDataset();
      if (ds.customers.some((c) => c.id === id)) {
        throw new Error('A customer with this exact name and phone already exists in your Credit Book.');
      }
      ds.customers.push(customer);
      saveLocalDataset(ds);
      return customer;
    }

    const existing = await getDoc(doc(conn.db, 'customers', id));
    if (existing.exists()) {
      throw new Error('A customer with this exact name and phone already exists in your Credit Book.');
    }
    await setDoc(doc(conn.db, 'customers', id), customer);
    return customer;
  },

  async setCustomerArchived(params: {
    actor: UserProfile;
    businessId: string;
    customerId: string;
    archived: boolean;
  }): Promise<void> {
    const now = nowISO();
    const status = params.archived ? 'archived' : 'active';
    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocalDataset();
      const c = ds.customers.find((x) => x.id === params.customerId && x.businessId === params.businessId);
      if (c) {
        c.status = status;
        c.updatedAt = now;
        ds.auditLogs.push({
          id: generateRandomId('aud'),
          actorUid: params.actor.uid,
          actorName: params.actor.fullName,
          businessId: params.businessId,
          action: params.archived ? 'CUSTOMER_ARCHIVED' : 'CUSTOMER_RESTORED',
          targetId: params.customerId,
          details: `${c.fullName} marked ${status}`,
          createdAt: now,
        });
        saveLocalDataset(ds);
      }
      return;
    }

    const batch = writeBatch(conn.db);
    batch.update(doc(conn.db, 'customers', params.customerId), { status, updatedAt: now });
    const logId = generateRandomId('aud');
    batch.set(doc(conn.db, 'audit_logs', logId), {
      id: logId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      businessId: params.businessId,
      action: params.archived ? 'CUSTOMER_ARCHIVED' : 'CUSTOMER_RESTORED',
      targetId: params.customerId,
      details: `Customer ${params.customerId} marked ${status}`,
      createdAt: now,
    } satisfies AuditLogEntry);
    await batch.commit();
  },

  /**
   * Appends an immutable credit transaction or credit reversal to the ledger.
   */
  async appendCreditEntry(params: {
    actor: UserProfile;
    businessId: string;
    customerId: string;
    entryType: 'CREDIT' | 'CREDIT_REVERSAL';
    amountPesewas: number;
    itemsSummary: string;
    dueDate: string;
    reversesEntryId?: string | null;
    reversalReason?: string | null;
    clientSubmissionKey: string;
  }): Promise<CreditTransaction> {
    assertPositivePesewas(params.amountPesewas, 'Credit amount');
    if (params.amountPesewas > 1_000_000_000) {
      throw new Error('Credit amount exceeds single-entry safety cap.');
    }
    const itemsSummary = params.itemsSummary.trim();
    if (!itemsSummary || itemsSummary.length > 500) {
      throw new Error('Describe the items or service given on credit (1–500 characters).');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(params.dueDate)) {
      throw new Error('Select a valid agreed due date.');
    }
    if (params.entryType === 'CREDIT_REVERSAL') {
      if (!params.reversesEntryId || !params.reversalReason || params.reversalReason.trim().length < 3) {
        throw new Error('Reversing entries require the original entry ID and a clear reason.');
      }
    }

    const now = nowISO();
    const id = deterministicSubmissionId('ctx', [
      params.businessId,
      params.customerId,
      params.entryType,
      String(params.amountPesewas),
      params.clientSubmissionKey,
    ]);

    const tx: CreditTransaction = {
      id,
      businessId: params.businessId,
      customerId: params.customerId,
      entryType: params.entryType,
      amountPesewas: params.amountPesewas,
      itemsSummary,
      dueDate: params.dueDate,
      reversesEntryId: params.reversesEntryId ?? null,
      reversalReason: params.reversalReason?.trim() ?? null,
      recordedByUid: params.actor.uid,
      recordedByName: params.actor.fullName,
      businessDate: todayAccraDate(),
      createdAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocalDataset();
      if (ds.creditTransactions.some((t) => t.id === id)) {
        throw new Error('Duplicate submission blocked — this credit entry was already recorded.');
      }
      if (
        params.entryType === 'CREDIT_REVERSAL' &&
        ds.creditTransactions.some((t) => t.reversesEntryId === params.reversesEntryId)
      ) {
        throw new Error('This credit entry has already been reversed.');
      }
      ds.creditTransactions.push(tx);
      if (params.entryType === 'CREDIT_REVERSAL') {
        ds.auditLogs.push({
          id: generateRandomId('aud'),
          actorUid: params.actor.uid,
          actorName: params.actor.fullName,
          businessId: params.businessId,
          action: 'CREDIT_ENTRY_REVERSED',
          targetId: params.reversesEntryId!,
          details: `Reversed credit ${params.reversesEntryId}: ${tx.reversalReason}`,
          createdAt: now,
        });
      }
      saveLocalDataset(ds);
      return tx;
    }

    const ref = doc(conn.db, 'credit_transactions', id);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      throw new Error('Duplicate submission blocked — this credit entry was already recorded.');
    }
    const batch = writeBatch(conn.db);
    batch.set(ref, tx);
    if (params.entryType === 'CREDIT_REVERSAL') {
      const audId = generateRandomId('aud');
      batch.set(doc(conn.db, 'audit_logs', audId), {
        id: audId,
        actorUid: params.actor.uid,
        actorName: params.actor.fullName,
        businessId: params.businessId,
        action: 'CREDIT_ENTRY_REVERSED',
        targetId: params.reversesEntryId!,
        details: `Reversed credit ${params.reversesEntryId}: ${tx.reversalReason}`,
        createdAt: now,
      } satisfies AuditLogEntry);
    }
    await batch.commit();
    return tx;
  },

  /**
   * Appends an immutable payment or payment reversal to the ledger.
   */
  async appendPaymentEntry(params: {
    actor: UserProfile;
    businessId: string;
    customerId: string;
    entryType: 'PAYMENT' | 'PAYMENT_REVERSAL';
    amountPesewas: number;
    method: PaymentMethod;
    referenceNote: string;
    reversesEntryId?: string | null;
    reversalReason?: string | null;
    clientSubmissionKey: string;
  }): Promise<PaymentEntry> {
    assertPositivePesewas(params.amountPesewas, 'Payment amount');
    if (params.amountPesewas > 1_000_000_000) {
      throw new Error('Payment amount exceeds single-entry safety cap.');
    }
    if (params.entryType === 'PAYMENT_REVERSAL') {
      if (!params.reversesEntryId || !params.reversalReason || params.reversalReason.trim().length < 3) {
        throw new Error('Reversing entries require the original payment ID and a clear reason.');
      }
    }

    const now = nowISO();
    const id = deterministicSubmissionId('pay', [
      params.businessId,
      params.customerId,
      params.entryType,
      String(params.amountPesewas),
      params.clientSubmissionKey,
    ]);

    const payment: PaymentEntry = {
      id,
      businessId: params.businessId,
      customerId: params.customerId,
      entryType: params.entryType,
      amountPesewas: params.amountPesewas,
      method: params.method,
      referenceNote: params.referenceNote.trim().slice(0, 200),
      reversesEntryId: params.reversesEntryId ?? null,
      reversalReason: params.reversalReason?.trim() ?? null,
      recordedByUid: params.actor.uid,
      recordedByName: params.actor.fullName,
      businessDate: todayAccraDate(),
      createdAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocalDataset();
      if (ds.payments.some((p) => p.id === id)) {
        throw new Error('Duplicate submission blocked — this payment was already recorded.');
      }
      if (
        params.entryType === 'PAYMENT_REVERSAL' &&
        ds.payments.some((p) => p.reversesEntryId === params.reversesEntryId)
      ) {
        throw new Error('This payment entry has already been reversed.');
      }
      ds.payments.push(payment);
      if (params.entryType === 'PAYMENT_REVERSAL') {
        ds.auditLogs.push({
          id: generateRandomId('aud'),
          actorUid: params.actor.uid,
          actorName: params.actor.fullName,
          businessId: params.businessId,
          action: 'PAYMENT_ENTRY_REVERSED',
          targetId: params.reversesEntryId!,
          details: `Reversed payment ${params.reversesEntryId}: ${payment.reversalReason}`,
          createdAt: now,
        });
      }
      saveLocalDataset(ds);
      return payment;
    }

    const ref = doc(conn.db, 'payments', id);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      throw new Error('Duplicate submission blocked — this payment was already recorded.');
    }
    const batch = writeBatch(conn.db);
    batch.set(ref, payment);
    if (params.entryType === 'PAYMENT_REVERSAL') {
      const audId = generateRandomId('aud');
      batch.set(doc(conn.db, 'audit_logs', audId), {
        id: audId,
        actorUid: params.actor.uid,
        actorName: params.actor.fullName,
        businessId: params.businessId,
        action: 'PAYMENT_ENTRY_REVERSED',
        targetId: params.reversesEntryId!,
        details: `Reversed payment ${params.reversesEntryId}: ${payment.reversalReason}`,
        createdAt: now,
      } satisfies AuditLogEntry);
    }
    await batch.commit();
    return payment;
  },

  async logReminder(params: {
    actor: UserProfile;
    businessId: string;
    customerId: string;
    channel: ReminderChannel;
    messageText: string;
    snapshotBalancePesewas: number;
  }): Promise<ReminderRecord> {
    assertNonNegativePesewas(params.snapshotBalancePesewas, 'Snapshot balance');
    const messageText = params.messageText.trim();
    if (!messageText || messageText.length > 1000) {
      throw new Error('Reminder message must be between 1 and 1,000 characters.');
    }
    const rec: ReminderRecord = {
      id: generateRandomId('rem'),
      businessId: params.businessId,
      customerId: params.customerId,
      channel: params.channel,
      messageText,
      snapshotBalancePesewas: params.snapshotBalancePesewas,
      createdByUid: params.actor.uid,
      createdAt: nowISO(),
    };
    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocalDataset();
      ds.reminders.unshift(rec);
      saveLocalDataset(ds);
      return rec;
    }
    await setDoc(doc(conn.db, 'reminders', rec.id), rec);
    return rec;
  },

  async updateBusinessSettings(params: {
    actor: UserProfile;
    businessId: string;
    politeReminderTone: 'FORMAL' | 'FRIENDLY_GHANA';
    overdueGraceDays: number;
    aiWordingEnabled: boolean;
  }): Promise<void> {
    if (!Number.isInteger(params.overdueGraceDays) || params.overdueGraceDays < 0 || params.overdueGraceDays > 30) {
      throw new Error('Overdue grace days must be an integer between 0 and 30.');
    }
    const updated: BusinessSettings = {
      businessId: params.businessId,
      politeReminderTone: params.politeReminderTone,
      overdueGraceDays: params.overdueGraceDays,
      aiWordingEnabled: params.aiWordingEnabled,
      updatedByUid: params.actor.uid,
      updatedAt: nowISO(),
    };
    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocalDataset();
      const idx = ds.settings.findIndex((s) => s.businessId === params.businessId);
      if (idx >= 0) ds.settings[idx] = updated;
      else ds.settings.push(updated);
      saveLocalDataset(ds);
      return;
    }
    await setDoc(doc(conn.db, 'settings', params.businessId), updated);
  },

  async manageStaffMember(params: {
    actor: UserProfile;
    businessId: string;
    staffUid: string;
    memberName: string;
    memberEmail: string;
    role: BusinessRole;
    active: boolean;
  }): Promise<void> {
    const memberId = `${params.businessId}_${params.staffUid.trim()}`;
    const now = nowISO();
    const record: BusinessMember = {
      id: memberId,
      businessId: params.businessId,
      uid: params.staffUid.trim(),
      memberName: params.memberName.trim(),
      memberEmail: params.memberEmail.trim().toLowerCase(),
      role: params.role,
      active: params.active,
      addedByUid: params.actor.uid,
      createdAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocalDataset();
      const idx = ds.businessMembers.findIndex((m) => m.id === memberId);
      if (idx >= 0) {
        ds.businessMembers[idx] = { ...ds.businessMembers[idx], role: params.role, active: params.active };
      } else {
        ds.businessMembers.push(record);
      }
      ds.auditLogs.unshift({
        id: generateRandomId('aud'),
        actorUid: params.actor.uid,
        actorName: params.actor.fullName,
        businessId: params.businessId,
        action: params.active ? 'STAFF_MEMBER_UPDATED' : 'STAFF_MEMBER_DEACTIVATED',
        targetId: params.staffUid,
        details: `${params.memberName} (${params.role}) active=${params.active}`,
        createdAt: now,
      });
      saveLocalDataset(ds);
      return;
    }

    const batch = writeBatch(conn.db);
    batch.set(doc(conn.db, 'business_members', memberId), record, { merge: true });
    const audId = generateRandomId('aud');
    batch.set(doc(conn.db, 'audit_logs', audId), {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      businessId: params.businessId,
      action: params.active ? 'STAFF_MEMBER_UPDATED' : 'STAFF_MEMBER_DEACTIVATED',
      targetId: params.staffUid,
      details: `${params.memberName} (${params.role}) active=${params.active}`,
      createdAt: now,
    } satisfies AuditLogEntry);
    await batch.commit();
  },

  async createSupportTicket(params: {
    actor: UserProfile;
    businessName: string;
    subject: string;
    message: string;
  }): Promise<void> {
    const subject = params.subject.trim();
    const message = params.message.trim();
    if (subject.length < 3 || subject.length > 200) {
      throw new Error('Support subject must be between 3 and 200 characters.');
    }
    if (message.length < 5) {
      throw new Error('Describe how platform support can assist you.');
    }
    const now = nowISO();
    const ticket: SupportTicket = {
      id: generateRandomId('tkt'),
      createdByUid: params.actor.uid,
      businessName: params.businessName,
      subject,
      message,
      status: 'open',
      resolutionNote: '',
      createdAt: now,
      updatedAt: now,
    };
    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocalDataset();
      ds.supportTickets.unshift(ticket);
      saveLocalDataset(ds);
      return;
    }
    await setDoc(doc(conn.db, 'support_tickets', ticket.id), ticket);
  },

  async updateSupportTicketStatus(params: {
    actor: UserProfile;
    ticketId: string;
    status: 'open' | 'in_review' | 'resolved';
    resolutionNote: string;
  }): Promise<void> {
    if (params.actor.platformRole !== 'admin') {
      throw new Error('Only platform administrators can moderate support tickets.');
    }
    const now = nowISO();
    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocalDataset();
      const t = ds.supportTickets.find((x) => x.id === params.ticketId);
      if (t) {
        t.status = params.status;
        t.resolutionNote = params.resolutionNote.trim();
        t.updatedAt = now;
      }
      ds.auditLogs.unshift({
        id: generateRandomId('aud'),
        actorUid: params.actor.uid,
        actorName: params.actor.fullName,
        businessId: null,
        action: 'SUPPORT_TICKET_UPDATED',
        targetId: params.ticketId,
        details: `Ticket ${params.ticketId} marked ${params.status}`,
        createdAt: now,
      });
      saveLocalDataset(ds);
      return;
    }

    const batch = writeBatch(conn.db);
    batch.update(doc(conn.db, 'support_tickets', params.ticketId), {
      status: params.status,
      resolutionNote: params.resolutionNote.trim(),
      updatedAt: now,
    });
    const audId = generateRandomId('aud');
    batch.set(doc(conn.db, 'audit_logs', audId), {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      businessId: null,
      action: 'SUPPORT_TICKET_UPDATED',
      targetId: params.ticketId,
      details: `Ticket ${params.ticketId} marked ${params.status}`,
      createdAt: now,
    } satisfies AuditLogEntry);
    await batch.commit();
  },
};
