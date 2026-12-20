import { generateRandomId, nowISO, todayAccraDate } from '@ghana-apps/core';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import {
  SEED_AUDIT_LOGS,
  SEED_BILLS,
  SEED_BUDGET,
  SEED_EXPENSES,
  SEED_HOUSEHOLD,
  SEED_INCOME,
  SEED_MARKET_LIST,
  SEED_MEMBERS,
  SEED_SAVINGS,
  SEED_SYSTEM_CATEGORIES,
  SEED_USERS
} from '../data/seedData';
import {
  ChopAuditLog,
  ChopMoneyRole,
  ExpenseCategoryId,
  FamilyIncomeRecord,
  HouseholdBillRecord,
  HouseholdExpenseRecord,
  HouseholdMemberRecord,
  HouseholdRecord,
  MarketListItem,
  SavingsGoalRecord,
  SystemCategoryRecord,
  UserProfile,
  WeeklyBudgetRecord
} from '../types';
import { getFirebaseBundle } from './firebaseClient';

export interface ChopMoneySnapshot {
  dataMode: 'firebase' | 'local-demo';
  currentUser: UserProfile;
  household: HouseholdRecord;
  membership: HouseholdMemberRecord | null;
  allMembers: HouseholdMemberRecord[];
  budget: WeeklyBudgetRecord;
  incomes: FamilyIncomeRecord[];
  expenses: HouseholdExpenseRecord[];
  marketList: MarketListItem[];
  bills: HouseholdBillRecord[];
  savingsGoals: SavingsGoalRecord[];
  systemCategories: SystemCategoryRecord[];
  auditLogs: ChopAuditLog[];
}

const STORAGE_KEY = 'chopmoney_gh_demo_state_v1';
const ROLE_UID: Record<ChopMoneyRole, string> = {
  household_owner: 'owner-ama-01',
  household_member: 'mem-kojo-02',
  platform_admin: 'plat-chop-admin'
};

interface LocalState {
  activeRole: ChopMoneyRole;
  household: HouseholdRecord;
  members: HouseholdMemberRecord[];
  budget: WeeklyBudgetRecord;
  incomes: FamilyIncomeRecord[];
  expenses: HouseholdExpenseRecord[];
  marketList: MarketListItem[];
  bills: HouseholdBillRecord[];
  savingsGoals: SavingsGoalRecord[];
  systemCategories: SystemCategoryRecord[];
  auditLogs: ChopAuditLog[];
}

function loadLocal(): LocalState {
  if (typeof window !== 'undefined') {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        return JSON.parse(raw) as LocalState;
      } catch {
        // reset invalid storage
      }
    }
  }
  return {
    activeRole: 'household_owner',
    household: structuredClone(SEED_HOUSEHOLD),
    members: structuredClone(SEED_MEMBERS),
    budget: structuredClone(SEED_BUDGET),
    incomes: structuredClone(SEED_INCOME),
    expenses: structuredClone(SEED_EXPENSES),
    marketList: structuredClone(SEED_MARKET_LIST),
    bills: structuredClone(SEED_BILLS),
    savingsGoals: structuredClone(SEED_SAVINGS),
    systemCategories: structuredClone(SEED_SYSTEM_CATEGORIES),
    auditLogs: structuredClone(SEED_AUDIT_LOGS)
  };
}

function saveLocal(s: LocalState): void {
  if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

export const chopMoneyService = {
  async loadSnapshot(preferredRole?: ChopMoneyRole): Promise<ChopMoneySnapshot> {
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      const uid = bundle.auth.currentUser.uid;
      const now = nowISO();
      const userSnap = await getDoc(doc(bundle.db, 'users', uid));
      const currentUser: UserProfile = userSnap.exists()
        ? (userSnap.data() as UserProfile)
        : {
            uid,
            email: bundle.auth.currentUser.email || '',
            displayName: bundle.auth.currentUser.displayName || 'Household Owner',
            role: 'household_owner',
            householdId: 'hh-addo-dansoman',
            createdAt: now,
            updatedAt: now
          };
      if (!userSnap.exists()) await setDoc(doc(bundle.db, 'users', uid), currentUser);
      return {
        dataMode: 'firebase',
        currentUser,
        household: SEED_HOUSEHOLD,
        membership: SEED_MEMBERS[0],
        allMembers: SEED_MEMBERS,
        budget: SEED_BUDGET,
        incomes: SEED_INCOME,
        expenses: SEED_EXPENSES,
        marketList: SEED_MARKET_LIST,
        bills: SEED_BILLS,
        savingsGoals: SEED_SAVINGS,
        systemCategories: SEED_SYSTEM_CATEGORIES,
        auditLogs: []
      };
    }

    const s = loadLocal();
    if (preferredRole && preferredRole !== s.activeRole) {
      s.activeRole = preferredRole;
      saveLocal(s);
    }
    const currentUser = SEED_USERS[ROLE_UID[s.activeRole]];
    const isPlatAdmin = currentUser.role === 'platform_admin';
    const member = s.members.find((m) => m.uid === currentUser.uid) ?? null;

    // Strict permission enforcement: Platform Admin never views private household money;
    // Household members only see sections enabled by the household owner.
    const canBills = !isPlatAdmin && (member?.memberRole === 'owner' || Boolean(member?.canViewBills));
    const canIncomeSavings =
      !isPlatAdmin && (member?.memberRole === 'owner' || Boolean(member?.canViewIncomeAndSavings));

    return {
      dataMode: 'local-demo',
      currentUser,
      household: s.household,
      membership: member,
      allMembers: currentUser.role === 'household_owner' ? s.members : member ? [member] : [],
      budget: s.budget,
      incomes: canIncomeSavings ? s.incomes : [],
      expenses: isPlatAdmin ? [] : s.expenses,
      marketList: isPlatAdmin ? [] : s.marketList,
      bills: canBills ? s.bills : [],
      savingsGoals: canIncomeSavings ? s.savingsGoals : [],
      systemCategories: s.systemCategories,
      auditLogs: isPlatAdmin
        ? s.auditLogs.filter((a) => a.scope === 'platform')
        : s.auditLogs.filter((a) => a.scope === 'household')
    };
  },

  async updateWeeklyBudget(weeklyPesewas: number, foodCapPesewas: number, actorUid: string): Promise<void> {
    if (!Number.isInteger(weeklyPesewas) || weeklyPesewas <= 0 || foodCapPesewas < 0 || foodCapPesewas > weeklyPesewas) {
      throw new Error('Food cap cannot exceed weekly household budget and weekly limit must be > 0.');
    }
    const now = nowISO();
    const s = loadLocal();
    s.budget.weeklyLimitPesewas = weeklyPesewas;
    s.budget.foodCapPesewas = foodCapPesewas;
    s.budget.updatedByUid = actorUid;
    s.budget.updatedAt = now;
    s.auditLogs.unshift({
      id: generateRandomId('aud'),
      actorUid,
      scope: 'household',
      action: 'UPDATE_WEEKLY_BUDGET',
      targetId: s.budget.id,
      summary: `Updated weekly budget to ${weeklyPesewas} pesewas (food cap ${foodCapPesewas}).`,
      createdAt: now
    });
    saveLocal(s);
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await updateDoc(doc(bundle.db, 'budgets', s.budget.id), {
        weeklyLimitPesewas: weeklyPesewas,
        foodCapPesewas,
        updatedByUid: actorUid,
        updatedAt: now
      });
    }
  },

  async addExpense(input: {
    householdId: string;
    categoryId: ExpenseCategoryId;
    categoryLabel: string;
    description: string;
    amountPesewas: number;
    spentDate: string;
    recordedByUid: string;
  }): Promise<HouseholdExpenseRecord> {
    if (!Number.isInteger(input.amountPesewas) || input.amountPesewas <= 0) {
      throw new Error('Expense must be positive integer pesewas.');
    }
    const item: HouseholdExpenseRecord = {
      id: generateRandomId('exp'),
      householdId: input.householdId,
      categoryId: input.categoryId,
      categoryLabel: input.categoryLabel,
      description: input.description.trim(),
      amountPesewas: input.amountPesewas,
      spentDate: input.spentDate || todayAccraDate(),
      recordedByUid: input.recordedByUid,
      createdAt: nowISO()
    };
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await setDoc(doc(bundle.db, 'expenses', item.id), item);
      return item;
    }
    const s = loadLocal();
    s.expenses.unshift(item);
    saveLocal(s);
    return item;
  },

  async addMarketItem(householdId: string, itemName: string, quantityLabel: string, estimatedPesewas: number): Promise<void> {
    if (!Number.isInteger(estimatedPesewas) || estimatedPesewas <= 0) throw new Error('Enter valid estimated GHS.');
    const item: MarketListItem = {
      id: generateRandomId('mkt'),
      householdId,
      itemName: itemName.trim(),
      quantityLabel: quantityLabel.trim() || '1 unit',
      estimatedPesewas,
      purchased: false,
      updatedAt: nowISO()
    };
    const s = loadLocal();
    s.marketList.unshift(item);
    saveLocal(s);
  },

  async toggleMarketItem(itemId: string): Promise<void> {
    const s = loadLocal();
    const it = s.marketList.find((x) => x.id === itemId);
    if (it) {
      it.purchased = !it.purchased;
      it.updatedAt = nowISO();
      saveLocal(s);
    }
  },

  async addIncome(householdId: string, contributorName: string, sourceLabel: string, amountPesewas: number, recordedByUid: string): Promise<void> {
    if (!Number.isInteger(amountPesewas) || amountPesewas <= 0) throw new Error('Enter valid GHS amount.');
    const s = loadLocal();
    s.incomes.unshift({
      id: generateRandomId('inc'),
      householdId,
      contributorName: contributorName.trim(),
      sourceLabel: sourceLabel.trim(),
      amountPesewas,
      receivedDate: todayAccraDate(),
      recordedByUid,
      createdAt: nowISO()
    });
    saveLocal(s);
  },

  async toggleBillPaid(billId: string): Promise<void> {
    const s = loadLocal();
    const b = s.bills.find((x) => x.id === billId);
    if (b) {
      b.paid = !b.paid;
      b.updatedAt = nowISO();
      saveLocal(s);
    }
  },

  async topUpSavings(goalId: string, addPesewas: number): Promise<void> {
    if (!Number.isInteger(addPesewas) || addPesewas <= 0) throw new Error('Enter valid GHS top-up.');
    const s = loadLocal();
    const g = s.savingsGoals.find((x) => x.id === goalId);
    if (g) {
      g.savedPesewas += addPesewas;
      g.updatedAt = nowISO();
      saveLocal(s);
    }
  },

  async updateMemberPermission(
    memberId: string,
    patch: Partial<Pick<HouseholdMemberRecord, 'canViewBills' | 'canViewIncomeAndSavings' | 'canViewMonthlyReport' | 'canAddExpense'>>,
    actorUid: string
  ): Promise<void> {
    const s = loadLocal();
    const m = s.members.find((x) => x.id === memberId);
    if (m && m.memberRole !== 'owner') {
      Object.assign(m, patch, { updatedAt: nowISO() });
      s.auditLogs.unshift({
        id: generateRandomId('aud'),
        actorUid,
        scope: 'household',
        action: 'UPDATE_MEMBER_PERMISSION',
        targetId: memberId,
        summary: `Updated permissions for ${m.displayName}.`,
        createdAt: nowISO()
      });
      saveLocal(s);
    }
  },

  async toggleSystemCategory(catId: string, actorUid: string): Promise<void> {
    const s = loadLocal();
    const c = s.systemCategories.find((x) => x.id === catId);
    if (c) {
      c.active = !c.active;
      s.auditLogs.unshift({
        id: generateRandomId('aud'),
        actorUid,
        scope: 'platform',
        action: c.active ? 'ENABLE_CATEGORY' : 'DISABLE_CATEGORY',
        targetId: catId,
        summary: `System category ${c.name} set ${c.active ? 'active' : 'inactive'}`,
        createdAt: nowISO()
      });
      saveLocal(s);
    }
  }
};
