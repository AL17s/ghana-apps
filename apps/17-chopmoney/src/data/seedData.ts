import {
  ChopAuditLog,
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

export const SEED_USERS: Record<string, UserProfile> = {
  'owner-ama-01': {
    uid: 'owner-ama-01',
    email: 'ama.addo@example.com.gh',
    displayName: 'Ama Addo (Household Owner)',
    role: 'household_owner',
    householdId: 'hh-addo-dansoman',
    createdAt: '2026-10-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z'
  },
  'mem-kojo-02': {
    uid: 'mem-kojo-02',
    email: 'kojo.addo@example.com.gh',
    displayName: 'Kojo Addo (Household Member)',
    role: 'household_member',
    householdId: 'hh-addo-dansoman',
    createdAt: '2026-10-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z'
  },
  'plat-chop-admin': {
    uid: 'plat-chop-admin',
    email: 'support@chopmoney.org.gh',
    displayName: 'Adwoa Owusu (Platform Admin)',
    role: 'platform_admin',
    householdId: 'system',
    createdAt: '2026-10-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z'
  }
};

export const SEED_HOUSEHOLD: HouseholdRecord = {
  id: 'hh-addo-dansoman',
  name: 'Addo Family Home — Dansoman',
  ownerUid: 'owner-ama-01',
  city: 'Accra',
  currency: 'GHS',
  createdAt: '2026-10-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z'
};

export const SEED_MEMBERS: HouseholdMemberRecord[] = [
  {
    id: 'hh-addo-dansoman_owner-ama-01',
    householdId: 'hh-addo-dansoman',
    uid: 'owner-ama-01',
    displayName: 'Ama Addo',
    memberRole: 'owner',
    canViewBills: true,
    canViewIncomeAndSavings: true,
    canViewMonthlyReport: true,
    canAddExpense: true,
    active: true,
    updatedAt: '2026-12-01T08:00:00.000Z'
  },
  {
    id: 'hh-addo-dansoman_mem-kojo-02',
    householdId: 'hh-addo-dansoman',
    uid: 'mem-kojo-02',
    displayName: 'Kojo Addo',
    memberRole: 'member',
    canViewBills: false,
    canViewIncomeAndSavings: false,
    canViewMonthlyReport: true,
    canAddExpense: true,
    active: true,
    updatedAt: '2026-12-01T08:00:00.000Z'
  }
];

export const SEED_BUDGET: WeeklyBudgetRecord = {
  id: 'bud-hh-addo-w1',
  householdId: 'hh-addo-dansoman',
  weekStartDate: '2026-12-01',
  weeklyLimitPesewas: 120_000, // GHS 1,200.00 weekly chop money
  foodCapPesewas: 75_000, // GHS 750.00 food allowance
  updatedByUid: 'owner-ama-01',
  updatedAt: '2026-12-01T07:30:00.000Z'
};

export const SEED_INCOME: FamilyIncomeRecord[] = [
  {
    id: 'inc-ama-01',
    householdId: 'hh-addo-dansoman',
    contributorName: 'Ama Addo',
    sourceLabel: 'Monthly Chop-Money Transfer',
    amountPesewas: 350_000, // GHS 3,500.00
    receivedDate: '2026-12-01',
    recordedByUid: 'owner-ama-01',
    createdAt: '2026-12-01T08:00:00.000Z'
  },
  {
    id: 'inc-uncle-02',
    householdId: 'hh-addo-dansoman',
    contributorName: 'Kwaku Addo (Partner)',
    sourceLabel: 'ECG & Weekend Soup Top-up',
    amountPesewas: 120_000, // GHS 1,200.00
    receivedDate: '2026-12-02',
    recordedByUid: 'owner-ama-01',
    createdAt: '2026-12-02T11:00:00.000Z'
  }
];

export const SEED_EXPENSES: HouseholdExpenseRecord[] = [
  {
    id: 'exp-01',
    householdId: 'hh-addo-dansoman',
    categoryId: 'food',
    categoryLabel: 'Food & Market',
    description: 'Makola tomatoes, garden eggs, koobi & palm oil',
    amountPesewas: 24_500, // GHS 245.00
    spentDate: '2026-12-01',
    recordedByUid: 'mem-kojo-02',
    createdAt: '2026-12-01T14:20:00.000Z'
  },
  {
    id: 'exp-02',
    householdId: 'hh-addo-dansoman',
    categoryId: 'transport',
    categoryLabel: 'Transport & Trotro',
    description: 'Dansoman–Circle trotro & Bolt school drop-off',
    amountPesewas: 8_500, // GHS 85.00
    spentDate: '2026-12-02',
    recordedByUid: 'mem-kojo-02',
    createdAt: '2026-12-02T09:10:00.000Z'
  },
  {
    id: 'exp-03',
    householdId: 'hh-addo-dansoman',
    categoryId: 'bills',
    categoryLabel: 'ECG / Water / Gas',
    description: 'ECG prepaid top-up',
    amountPesewas: 15_000, // GHS 150.00
    spentDate: '2026-12-03',
    recordedByUid: 'owner-ama-01',
    createdAt: '2026-12-03T16:00:00.000Z'
  },
  {
    id: 'exp-04',
    householdId: 'hh-addo-dansoman',
    categoryId: 'food',
    categoryLabel: 'Food & Market',
    description: 'Pona yam, plantain & grilled tilapia',
    amountPesewas: 18_000, // GHS 180.00
    spentDate: '2026-12-04',
    recordedByUid: 'owner-ama-01',
    createdAt: '2026-12-04T12:30:00.000Z'
  }
];

export const SEED_MARKET_LIST: MarketListItem[] = [
  {
    id: 'mkt-01',
    householdId: 'hh-addo-dansoman',
    itemName: '5kg Ghana Perfumed Rice',
    quantityLabel: '1 bag',
    estimatedPesewas: 13_000,
    purchased: false,
    updatedAt: '2026-12-04T08:00:00.000Z'
  },
  {
    id: 'mkt-02',
    householdId: 'hh-addo-dansoman',
    itemName: 'Fresh Cassava & Kontomire',
    quantityLabel: 'Weekend bundle',
    estimatedPesewas: 6_500,
    purchased: false,
    updatedAt: '2026-12-04T08:05:00.000Z'
  }
];

export const SEED_BILLS: HouseholdBillRecord[] = [
  {
    id: 'bill-ecg',
    householdId: 'hh-addo-dansoman',
    providerLabel: 'ECG Prepaid Electricity',
    amountPesewas: 15_000,
    dueDate: '2026-12-05',
    paid: true,
    updatedAt: '2026-12-03T16:00:00.000Z'
  },
  {
    id: 'bill-lpg',
    householdId: 'hh-addo-dansoman',
    providerLabel: '14.5kg LPG Kitchen Cylinder',
    amountPesewas: 22_000,
    dueDate: '2026-12-12',
    paid: false,
    updatedAt: '2026-12-01T08:00:00.000Z'
  }
];

export const SEED_SAVINGS: SavingsGoalRecord[] = [
  {
    id: 'sav-school',
    householdId: 'hh-addo-dansoman',
    title: 'January Term 2 School Fees Reserve',
    targetPesewas: 250_000,
    savedPesewas: 140_000,
    updatedAt: '2026-12-01T09:00:00.000Z'
  }
];

export const SEED_SYSTEM_CATEGORIES: SystemCategoryRecord[] = [
  { id: 'food', name: 'Food & Market', active: true },
  { id: 'transport', name: 'Transport & Trotro', active: true },
  { id: 'bills', name: 'ECG / Water / Gas', active: true },
  { id: 'health_school', name: 'Health & School', active: true },
  { id: 'household', name: 'Household Supplies', active: true }
];

export const SEED_AUDIT_LOGS: ChopAuditLog[] = [
  {
    id: 'aud-chop-1',
    actorUid: 'owner-ama-01',
    scope: 'household',
    action: 'SET_WEEKLY_BUDGET',
    targetId: 'bud-hh-addo-w1',
    summary: 'Weekly household budget set to GHS 1,200.00 (Food cap GHS 750.00).',
    createdAt: '2026-12-01T07:30:00.000Z'
  }
];
