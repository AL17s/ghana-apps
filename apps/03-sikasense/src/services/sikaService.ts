import {
  assertNonNegativePesewas,
  assertPositivePesewas,
  deterministicSubmissionId,
  generateRandomId,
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
import { createSikaSenseSeed, type SikaSenseDataset } from '../data/seedData';
import type {
  AuditLogEntry,
  BillRecord,
  BudgetRecord,
  CategoryKind,
  ExpenseRecord,
  FinanceCategory,
  IncomeRecord,
  MoneyChannel,
  PlatformSettingsRecord,
  RecurringItemRecord,
  SavingsGoalRecord,
  UserProfile,
  UserSettingsRecord,
} from '../types';
import { getFirebaseConnection } from './firebaseClient';

const STORAGE_KEY = 'sikasense_gh_v1_dataset';
const ACTIVE_UID_KEY = 'sikasense_gh_v1_active_uid';

function loadLocal(): SikaSenseDataset {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as SikaSenseDataset;
  } catch {
    // ignore
  }
  const seed = createSikaSenseSeed();
  saveLocal(seed);
  return seed;
}

function saveLocal(ds: SikaSenseDataset): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ds));
  } catch {
    // ignore
  }
}

export interface SikaSnapshot {
  mode: 'firebase' | 'demo-local';
  currentUser: UserProfile | null;
  categories: FinanceCategory[];
  incomes: IncomeRecord[];
  expenses: ExpenseRecord[];
  budgets: BudgetRecord[];
  savingsGoals: SavingsGoalRecord[];
  bills: BillRecord[];
  recurringItems: RecurringItemRecord[];
  settings: UserSettingsRecord | null;
  platformSettings: PlatformSettingsRecord;
  auditLogs: AuditLogEntry[];
  fetchedAt: string;
}

export const sikaService = {
  isFirebaseConfigured(): boolean {
    return getFirebaseConnection().configured;
  },

  switchDemoRole(uid: string): void {
    localStorage.setItem(ACTIVE_UID_KEY, uid);
  },

  resetDemoData(): void {
    saveLocal(createSikaSenseSeed());
    localStorage.setItem(ACTIVE_UID_KEY, 'usr_aku_owner');
  },

  subscribeAuth(cb: (uid: string | null) => void): () => void {
    const conn = getFirebaseConnection();
    if (conn.configured && conn.auth) {
      return onAuthStateChanged(conn.auth, (u) => cb(u ? u.uid : null));
    }
    const uid = localStorage.getItem(ACTIVE_UID_KEY) ?? 'usr_aku_owner';
    cb(uid === 'signed_out' ? null : uid);
    return () => {};
  },

  async signInEmail(email: string, password: string): Promise<void> {
    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.auth) {
      const ds = loadLocal();
      const found = ds.users.find(
        (u) => u.email.toLowerCase() === email.trim().toLowerCase()
      );
      if (!found) {
        throw new Error('Demo account not found. Choose Aku, Yaw, or System Admin below.');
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
        role: 'user',
        onboardingCompleted: false,
        createdAt: now,
      });
      ds.settings.push({
        uid,
        paydayDayOfMonth: 25,
        defaultChannel: 'MOMO',
        aiInsightsPreview: false,
        updatedAt: now,
      });
      saveLocal(ds);
      localStorage.setItem(ACTIVE_UID_KEY, uid);
      return;
    }

    const cred = await createUserWithEmailAndPassword(conn.auth, email.trim(), password);
    const batch = writeBatch(conn.db);
    batch.set(doc(conn.db, 'users', cred.user.uid), {
      uid: cred.user.uid,
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      role: 'user',
      onboardingCompleted: false,
      createdAt: now,
    } satisfies UserProfile);
    batch.set(doc(conn.db, 'settings', cred.user.uid), {
      uid: cred.user.uid,
      paydayDayOfMonth: 25,
      defaultChannel: 'MOMO',
      aiInsightsPreview: false,
      updatedAt: now,
    } satisfies UserSettingsRecord);
    await batch.commit();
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
      const now = nowISO();
      await setDoc(ref, {
        uid: res.user.uid,
        fullName: res.user.displayName || 'SikaSense User',
        email: res.user.email || '',
        role: 'user',
        onboardingCompleted: true,
        createdAt: now,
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

  async loadSnapshot(uid: string | null): Promise<SikaSnapshot> {
    const fetchedAt = nowISO();
    const conn = getFirebaseConnection();

    const defaultPlatform: PlatformSettingsRecord = {
      id: 'global',
      maintenanceNotice: 'Zero-Admin-Access Privacy Mode enforced.',
      maxCustomCategoriesPerUser: 25,
      updatedByUid: 'system',
      updatedAt: fetchedAt,
    };

    if (!uid) {
      return {
        mode: conn.configured ? 'firebase' : 'demo-local',
        currentUser: null,
        categories: [],
        incomes: [],
        expenses: [],
        budgets: [],
        savingsGoals: [],
        bills: [],
        recurringItems: [],
        settings: null,
        platformSettings: defaultPlatform,
        auditLogs: [],
        fetchedAt,
      };
    }

    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      const currentUser = ds.users.find((u) => u.uid === uid) ?? null;
      if (!currentUser) {
        return {
          mode: 'demo-local',
          currentUser: null,
          categories: [],
          incomes: [],
          expenses: [],
          budgets: [],
          savingsGoals: [],
          bills: [],
          recurringItems: [],
          settings: null,
          platformSettings: ds.platformSettings,
          auditLogs: [],
          fetchedAt,
        };
      }

      // Admin MUST NEVER read personal finance records even in demo-local mode!
      if (currentUser.role === 'admin') {
        return {
          mode: 'demo-local',
          currentUser,
          categories: ds.categories.filter((c) => c.isSystem),
          incomes: [],
          expenses: [],
          budgets: [],
          savingsGoals: [],
          bills: [],
          recurringItems: [],
          settings: null,
          platformSettings: ds.platformSettings,
          auditLogs: ds.auditLogs,
          fetchedAt,
        };
      }

      return {
        mode: 'demo-local',
        currentUser,
        categories: ds.categories.filter((c) => c.isSystem || c.uid === uid),
        incomes: ds.incomes.filter((i) => i.uid === uid),
        expenses: ds.expenses.filter((e) => e.uid === uid),
        budgets: ds.budgets.filter((b) => b.uid === uid),
        savingsGoals: ds.savingsGoals.filter((g) => g.uid === uid),
        bills: ds.bills.filter((b) => b.uid === uid),
        recurringItems: ds.recurringItems.filter((r) => r.uid === uid),
        settings: ds.settings.find((s) => s.uid === uid) ?? null,
        platformSettings: ds.platformSettings,
        auditLogs: [],
        fetchedAt,
      };
    }

    const db = conn.db;
    const [uSnap, platSnap] = await Promise.all([
      getDoc(doc(db, 'users', uid)),
      getDoc(doc(db, 'platform_settings', 'global')),
    ]);
    const currentUser = uSnap.exists() ? (uSnap.data() as UserProfile) : null;
    const platformSettings = platSnap.exists()
      ? (platSnap.data() as PlatformSettingsRecord)
      : defaultPlatform;

    if (!currentUser) {
      return {
        mode: 'firebase',
        currentUser: null,
        categories: [],
        incomes: [],
        expenses: [],
        budgets: [],
        savingsGoals: [],
        bills: [],
        recurringItems: [],
        settings: null,
        platformSettings,
        auditLogs: [],
        fetchedAt,
      };
    }

    if (currentUser.role === 'admin') {
      const [sysCatSnap, audSnap] = await Promise.all([
        getDocs(query(collection(db, 'categories'), where('isSystem', '==', true), limit(100))),
        getDocs(query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(100))),
      ]);
      return {
        mode: 'firebase',
        currentUser,
        categories: sysCatSnap.docs.map((d) => d.data() as FinanceCategory),
        incomes: [],
        expenses: [],
        budgets: [],
        savingsGoals: [],
        bills: [],
        recurringItems: [],
        settings: null,
        platformSettings,
        auditLogs: audSnap.docs.map((d) => d.data() as AuditLogEntry),
        fetchedAt,
      };
    }

    const byOwner = (colName: string, max = 300) =>
      getDocs(query(collection(db, colName), where('uid', '==', uid), limit(max)));

    const [
      sysCatSnap,
      usrCatSnap,
      incSnap,
      expSnap,
      budSnap,
      golSnap,
      bilSnap,
      recSnap,
      setSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, 'categories'), where('isSystem', '==', true), limit(100))),
      byOwner('categories', 50),
      byOwner('incomes', 300),
      byOwner('expenses', 400),
      byOwner('budgets', 100),
      byOwner('savings_goals', 50),
      byOwner('bills', 100),
      byOwner('recurring_items', 100),
      getDoc(doc(db, 'settings', uid)),
    ]);

    return {
      mode: 'firebase',
      currentUser,
      categories: [
        ...sysCatSnap.docs.map((d) => d.data() as FinanceCategory),
        ...usrCatSnap.docs.map((d) => d.data() as FinanceCategory),
      ],
      incomes: incSnap.docs.map((d) => d.data() as IncomeRecord),
      expenses: expSnap.docs.map((d) => d.data() as ExpenseRecord),
      budgets: budSnap.docs.map((d) => d.data() as BudgetRecord),
      savingsGoals: golSnap.docs.map((d) => d.data() as SavingsGoalRecord),
      bills: bilSnap.docs.map((d) => d.data() as BillRecord),
      recurringItems: recSnap.docs.map((d) => d.data() as RecurringItemRecord),
      settings: setSnap.exists() ? (setSnap.data() as UserSettingsRecord) : null,
      platformSettings,
      auditLogs: [],
      fetchedAt,
    };
  },

  async addIncome(params: {
    actor: UserProfile;
    sourceName: string;
    categoryId: string;
    amountPesewas: number;
    channel: MoneyChannel;
    businessDate: string;
    note: string;
    submissionKey: string;
  }): Promise<void> {
    if (params.actor.role === 'admin') {
      throw new Error('Platform admin accounts do not hold personal finance ledgers.');
    }
    assertPositivePesewas(params.amountPesewas, 'Income amount');
    if (params.sourceName.trim().length < 2) throw new Error('Enter income source.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(params.businessDate)) {
      throw new Error('Enter valid date (YYYY-MM-DD).');
    }

    const now = nowISO();
    const monthKey = params.businessDate.slice(0, 7);
    const id = deterministicSubmissionId('inc', [
      params.actor.uid,
      params.sourceName,
      String(params.amountPesewas),
      params.submissionKey,
    ]);

    const record: IncomeRecord = {
      id,
      uid: params.actor.uid,
      sourceName: params.sourceName.trim(),
      categoryId: params.categoryId,
      amountPesewas: params.amountPesewas,
      channel: params.channel,
      monthKey,
      businessDate: params.businessDate,
      note: params.note.trim(),
      archived: false,
      createdAt: now,
      updatedAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      if (ds.incomes.some((i) => i.id === id)) throw new Error('Duplicate income blocked.');
      ds.incomes.unshift(record);
      saveLocal(ds);
      return;
    }

    await setDoc(doc(conn.db, 'incomes', id), record);
  },

  async addExpense(params: {
    actor: UserProfile;
    merchantOrPayee: string;
    categoryId: string;
    amountPesewas: number;
    channel: MoneyChannel;
    businessDate: string;
    note: string;
    submissionKey: string;
  }): Promise<void> {
    if (params.actor.role === 'admin') {
      throw new Error('Platform admin accounts do not hold personal finance ledgers.');
    }
    assertPositivePesewas(params.amountPesewas, 'Expense amount');
    if (params.merchantOrPayee.trim().length < 2) {
      throw new Error('Enter payee, market item, or utility description.');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(params.businessDate)) {
      throw new Error('Enter valid date (YYYY-MM-DD).');
    }

    const now = nowISO();
    const monthKey = params.businessDate.slice(0, 7);
    const id = deterministicSubmissionId('exp', [
      params.actor.uid,
      params.merchantOrPayee,
      String(params.amountPesewas),
      params.submissionKey,
    ]);

    const record: ExpenseRecord = {
      id,
      uid: params.actor.uid,
      merchantOrPayee: params.merchantOrPayee.trim(),
      categoryId: params.categoryId,
      amountPesewas: params.amountPesewas,
      channel: params.channel,
      monthKey,
      businessDate: params.businessDate,
      note: params.note.trim(),
      archived: false,
      createdAt: now,
      updatedAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      if (ds.expenses.some((e) => e.id === id)) throw new Error('Duplicate expense blocked.');
      ds.expenses.unshift(record);
      saveLocal(ds);
      return;
    }

    await setDoc(doc(conn.db, 'expenses', id), record);
  },

  async archiveTransaction(params: {
    actor: UserProfile;
    kind: 'INCOME' | 'EXPENSE';
    id: string;
  }): Promise<void> {
    const now = nowISO();
    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      if (params.kind === 'INCOME') {
        const item = ds.incomes.find((x) => x.id === params.id && x.uid === params.actor.uid);
        if (item) {
          item.archived = true;
          item.updatedAt = now;
        }
      } else {
        const item = ds.expenses.find((x) => x.id === params.id && x.uid === params.actor.uid);
        if (item) {
          item.archived = true;
          item.updatedAt = now;
        }
      }
      saveLocal(ds);
      return;
    }

    const colName = params.kind === 'INCOME' ? 'incomes' : 'expenses';
    await updateDoc(doc(conn.db, colName, params.id), {
      archived: true,
      updatedAt: now,
    });
  },

  async upsertBudget(params: {
    actor: UserProfile;
    monthKey: string;
    categoryId: string;
    limitPesewas: number;
  }): Promise<void> {
    assertPositivePesewas(params.limitPesewas, 'Budget limit');
    const now = nowISO();
    const id = `${params.actor.uid}_${params.monthKey}_${params.categoryId}`;
    const record: BudgetRecord = {
      id,
      uid: params.actor.uid,
      monthKey: params.monthKey,
      categoryId: params.categoryId,
      limitPesewas: params.limitPesewas,
      createdAt: now,
      updatedAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      const idx = ds.budgets.findIndex((b) => b.id === id);
      if (idx >= 0) ds.budgets[idx] = { ...ds.budgets[idx], limitPesewas: params.limitPesewas, updatedAt: now };
      else ds.budgets.push(record);
      saveLocal(ds);
      return;
    }

    await setDoc(doc(conn.db, 'budgets', id), record);
  },

  async createSavingsGoal(params: {
    actor: UserProfile;
    title: string;
    targetPesewas: number;
    initialSavedPesewas: number;
    targetDate: string;
    note: string;
  }): Promise<void> {
    assertPositivePesewas(params.targetPesewas, 'Goal target');
    assertNonNegativePesewas(params.initialSavedPesewas, 'Initial saved amount');
    if (params.title.trim().length < 2) throw new Error('Enter goal title.');

    const now = nowISO();
    const id = generateRandomId('gol');
    const goal: SavingsGoalRecord = {
      id,
      uid: params.actor.uid,
      title: params.title.trim(),
      targetPesewas: params.targetPesewas,
      savedPesewas: params.initialSavedPesewas,
      targetDate: params.targetDate,
      note: params.note.trim(),
      active: true,
      createdAt: now,
      updatedAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      ds.savingsGoals.unshift(goal);
      saveLocal(ds);
      return;
    }

    await setDoc(doc(conn.db, 'savings_goals', id), goal);
  },

  async depositToSavingsGoal(params: {
    actor: UserProfile;
    goal: SavingsGoalRecord;
    addPesewas: number;
  }): Promise<void> {
    assertPositivePesewas(params.addPesewas, 'Deposit amount');
    const now = nowISO();
    const nextSaved = params.goal.savedPesewas + params.addPesewas;

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      const g = ds.savingsGoals.find((x) => x.id === params.goal.id && x.uid === params.actor.uid);
      if (g) {
        g.savedPesewas = nextSaved;
        g.updatedAt = now;
      }
      saveLocal(ds);
      return;
    }

    await updateDoc(doc(conn.db, 'savings_goals', params.goal.id), {
      savedPesewas: nextSaved,
      updatedAt: now,
    });
  },

  async addBill(params: {
    actor: UserProfile;
    title: string;
    categoryId: string;
    amountPesewas: number;
    dueDate: string;
  }): Promise<void> {
    assertPositivePesewas(params.amountPesewas, 'Bill amount');
    if (params.title.trim().length < 2) throw new Error('Enter bill title.');
    const now = nowISO();
    const id = generateRandomId('bil');
    const bill: BillRecord = {
      id,
      uid: params.actor.uid,
      title: params.title.trim(),
      categoryId: params.categoryId,
      amountPesewas: params.amountPesewas,
      dueDate: params.dueDate,
      status: 'upcoming',
      paidAt: null,
      createdAt: now,
      updatedAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      ds.bills.unshift(bill);
      saveLocal(ds);
      return;
    }

    await setDoc(doc(conn.db, 'bills', id), bill);
  },

  async markBillPaidAndLogExpense(params: {
    actor: UserProfile;
    bill: BillRecord;
    channel: MoneyChannel;
  }): Promise<void> {
    const now = nowISO();
    const today = todayAccraDate();
    const expId = `exp_bill_${params.bill.id}`;
    const exp: ExpenseRecord = {
      id: expId,
      uid: params.actor.uid,
      merchantOrPayee: params.bill.title,
      categoryId: params.bill.categoryId,
      amountPesewas: params.bill.amountPesewas,
      channel: params.channel,
      monthKey: today.slice(0, 7),
      businessDate: today,
      note: `Settled bill due ${params.bill.dueDate}`,
      archived: false,
      createdAt: now,
      updatedAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      const b = ds.bills.find((x) => x.id === params.bill.id && x.uid === params.actor.uid);
      if (b) {
        b.status = 'paid';
        b.paidAt = now;
        b.updatedAt = now;
      }
      if (!ds.expenses.some((e) => e.id === expId)) {
        ds.expenses.unshift(exp);
      }
      saveLocal(ds);
      return;
    }

    const batch = writeBatch(conn.db);
    batch.update(doc(conn.db, 'bills', params.bill.id), {
      status: 'paid',
      paidAt: now,
      updatedAt: now,
    });
    batch.set(doc(conn.db, 'expenses', expId), exp);
    await batch.commit();
  },

  async addRecurringItem(params: {
    actor: UserProfile;
    title: string;
    kind: CategoryKind;
    categoryId: string;
    amountPesewas: number;
    frequency: 'WEEKLY' | 'MONTHLY';
    nextRunDate: string;
  }): Promise<void> {
    assertPositivePesewas(params.amountPesewas, 'Recurring amount');
    const now = nowISO();
    const id = generateRandomId('rec');
    const item: RecurringItemRecord = {
      id,
      uid: params.actor.uid,
      title: params.title.trim(),
      kind: params.kind,
      categoryId: params.categoryId,
      amountPesewas: params.amountPesewas,
      frequency: params.frequency,
      nextRunDate: params.nextRunDate,
      active: true,
      createdAt: now,
      updatedAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      ds.recurringItems.unshift(item);
      saveLocal(ds);
      return;
    }

    await setDoc(doc(conn.db, 'recurring_items', id), item);
  },

  async addCategory(params: {
    actor: UserProfile;
    name: string;
    kind: CategoryKind;
    asSystemAdmin: boolean;
  }): Promise<void> {
    if (params.name.trim().length < 2) throw new Error('Enter category name.');
    if (params.asSystemAdmin && params.actor.role !== 'admin') {
      throw new Error('Only Platform Administrators can publish system categories.');
    }

    const now = nowISO();
    const id = generateRandomId('cat');
    const cat: FinanceCategory = {
      id,
      uid: params.asSystemAdmin ? null : params.actor.uid,
      name: params.name.trim(),
      kind: params.kind,
      isSystem: params.asSystemAdmin,
      active: true,
      createdAt: now,
      updatedAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      ds.categories.push(cat);
      if (params.asSystemAdmin) {
        ds.auditLogs.unshift({
          id: generateRandomId('aud'),
          actorUid: params.actor.uid,
          actorName: params.actor.fullName,
          action: 'SYSTEM_CATEGORY_ADDED',
          targetId: id,
          details: `Added system ${cat.kind} category "${cat.name}"`,
          createdAt: now,
        });
      }
      saveLocal(ds);
      return;
    }

    if (params.asSystemAdmin) {
      const audId = generateRandomId('aud');
      const batch = writeBatch(conn.db);
      batch.set(doc(conn.db, 'categories', id), cat);
      batch.set(doc(conn.db, 'audit_logs', audId), {
        id: audId,
        actorUid: params.actor.uid,
        actorName: params.actor.fullName,
        action: 'SYSTEM_CATEGORY_ADDED',
        targetId: id,
        details: `Added system ${cat.kind} category "${cat.name}"`,
        createdAt: now,
      } satisfies AuditLogEntry);
      await batch.commit();
      return;
    }

    await setDoc(doc(conn.db, 'categories', id), cat);
  },

  async saveUserSettings(params: {
    actor: UserProfile;
    paydayDayOfMonth: number;
    defaultChannel: MoneyChannel;
    aiInsightsPreview: boolean;
    markOnboarded?: boolean;
  }): Promise<void> {
    const day = Math.min(28, Math.max(1, Math.round(params.paydayDayOfMonth)));
    const now = nowISO();
    const rec: UserSettingsRecord = {
      uid: params.actor.uid,
      paydayDayOfMonth: day,
      defaultChannel: params.defaultChannel,
      aiInsightsPreview: params.aiInsightsPreview,
      updatedAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      const idx = ds.settings.findIndex((s) => s.uid === params.actor.uid);
      if (idx >= 0) ds.settings[idx] = rec;
      else ds.settings.push(rec);
      if (params.markOnboarded) {
        const u = ds.users.find((x) => x.uid === params.actor.uid);
        if (u) u.onboardingCompleted = true;
      }
      saveLocal(ds);
      return;
    }

    const batch = writeBatch(conn.db);
    batch.set(doc(conn.db, 'settings', params.actor.uid), rec);
    if (params.markOnboarded) {
      batch.update(doc(conn.db, 'users', params.actor.uid), {
        onboardingCompleted: true,
        updatedAt: now,
      });
    }
    await batch.commit();
  },
};
