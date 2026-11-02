import { currentMonthKeyAccra } from '@ghana-apps/core';
import type {
  AuditLogEntry,
  BillRecord,
  BudgetRecord,
  ExpenseRecord,
  FinanceCategory,
  IncomeRecord,
  PlatformSettingsRecord,
  RecurringItemRecord,
  SavingsGoalRecord,
  UserProfile,
  UserSettingsRecord,
} from '../types';

export interface SikaSenseDataset {
  users: UserProfile[];
  categories: FinanceCategory[];
  incomes: IncomeRecord[];
  expenses: ExpenseRecord[];
  budgets: BudgetRecord[];
  savingsGoals: SavingsGoalRecord[];
  bills: BillRecord[];
  recurringItems: RecurringItemRecord[];
  settings: UserSettingsRecord[];
  platformSettings: PlatformSettingsRecord;
  auditLogs: AuditLogEntry[];
}

export function createSikaSenseSeed(): SikaSenseDataset {
  const monthKey = currentMonthKeyAccra();

  const users: UserProfile[] = [
    {
      uid: 'usr_aku_owner',
      fullName: 'Aku Sika Mensah',
      email: 'aku.mensah@sikasense.gh',
      role: 'user',
      onboardingCompleted: true,
      createdAt: '2026-09-01T08:00:00.000Z',
    },
    {
      uid: 'usr_yaw_second',
      fullName: 'Yaw Frimpong',
      email: 'yaw.frimpong@sikasense.gh',
      role: 'user',
      onboardingCompleted: true,
      createdAt: '2026-09-05T09:00:00.000Z',
    },
    {
      uid: 'usr_sika_admin',
      fullName: 'Kobby Ofori (System Admin)',
      email: 'admin@sikasense.gh',
      role: 'admin',
      onboardingCompleted: true,
      createdAt: '2026-09-01T07:00:00.000Z',
    },
  ];

  const categories: FinanceCategory[] = [
    {
      id: 'cat_inc_salary',
      uid: null,
      name: 'Monthly Salary & Allowances',
      kind: 'INCOME',
      isSystem: true,
      active: true,
      createdAt: '2026-09-01T07:00:00.000Z',
    },
    {
      id: 'cat_inc_sidegig',
      uid: null,
      name: 'Side Business & MoMo Commissions',
      kind: 'INCOME',
      isSystem: true,
      active: true,
      createdAt: '2026-09-01T07:00:00.000Z',
    },
    {
      id: 'cat_exp_chop',
      uid: null,
      name: 'Chop Money, Market & Groceries',
      kind: 'EXPENSE',
      isSystem: true,
      active: true,
      createdAt: '2026-09-01T07:00:00.000Z',
    },
    {
      id: 'cat_exp_transport',
      uid: null,
      name: 'Trotro, Pragya & Fuel',
      kind: 'EXPENSE',
      isSystem: true,
      active: true,
      createdAt: '2026-09-01T07:00:00.000Z',
    },
    {
      id: 'cat_exp_utilities',
      uid: null,
      name: 'ECG Prepaid, GWCL Water & Data Bundles',
      kind: 'EXPENSE',
      isSystem: true,
      active: true,
      createdAt: '2026-09-01T07:00:00.000Z',
    },
    {
      id: 'cat_exp_rent',
      uid: null,
      name: 'Rent Advance & Housing Maintenance',
      kind: 'EXPENSE',
      isSystem: true,
      active: true,
      createdAt: '2026-09-01T07:00:00.000Z',
    },
    {
      id: 'cat_exp_social',
      uid: null,
      name: 'Family Remittance, Church & Funeral Nsawa',
      kind: 'EXPENSE',
      isSystem: true,
      active: true,
      createdAt: '2026-09-01T07:00:00.000Z',
    },
  ];

  const incomes: IncomeRecord[] = [
    {
      id: 'inc_aku_1',
      uid: 'usr_aku_owner',
      sourceName: ' Ridge Clinic Payroll (Net)',
      categoryId: 'cat_inc_salary',
      amountPesewas: 480000,
      channel: 'BANK',
      monthKey,
      businessDate: `${monthKey}-01`,
      note: 'Monthly net salary credited via GCB',
      archived: false,
      createdAt: '2026-11-01T09:00:00.000Z',
    },
    {
      id: 'inc_aku_2',
      uid: 'usr_aku_owner',
      sourceName: 'Weekend Baking Orders (East Legon)',
      categoryId: 'cat_inc_sidegig',
      amountPesewas: 95000,
      channel: 'MOMO',
      monthKey,
      businessDate: `${monthKey}-02`,
      note: 'Meat pie & banana bread trays paid via MTN MoMo',
      archived: false,
      createdAt: '2026-11-02T11:30:00.000Z',
    },
  ];

  const expenses: ExpenseRecord[] = [
    {
      id: 'exp_aku_1',
      uid: 'usr_aku_owner',
      merchantOrPayee: 'Madina Market Bulk Foodstuffs',
      categoryId: 'cat_exp_chop',
      amountPesewas: 115000,
      channel: 'CASH',
      monthKey,
      businessDate: `${monthKey}-01`,
      note: 'Tomatoes, kontomire, local rice, palm oil & smoked herrings',
      archived: false,
      createdAt: '2026-11-01T13:15:00.000Z',
    },
    {
      id: 'exp_aku_2',
      uid: 'usr_aku_owner',
      merchantOrPayee: 'Madina -> Ridge Trotro Commute',
      categoryId: 'cat_exp_transport',
      amountPesewas: 42000,
      channel: 'CASH',
      monthKey,
      businessDate: `${monthKey}-02`,
      note: 'Two-week trotro & okada last-mile allocation',
      archived: false,
      createdAt: '2026-11-02T08:10:00.000Z',
    },
    {
      id: 'exp_aku_3',
      uid: 'usr_aku_owner',
      merchantOrPayee: 'ECG PowerApp Prepaid Top-Up',
      categoryId: 'cat_exp_utilities',
      amountPesewas: 38000,
      channel: 'MOMO',
      monthKey,
      businessDate: `${monthKey}-02`,
      note: 'Meter #041928312 top-up + MTN Turbonet bundle',
      archived: false,
      createdAt: '2026-11-02T14:00:00.000Z',
    },
    {
      id: 'exp_aku_4',
      uid: 'usr_aku_owner',
      merchantOrPayee: 'Auntie Abena Mum Upkeep (Kumasi)',
      categoryId: 'cat_exp_social',
      amountPesewas: 40000,
      channel: 'MOMO',
      monthKey,
      businessDate: `${monthKey}-02`,
      note: 'Monthly parents upkeep remittance',
      archived: false,
      createdAt: '2026-11-02T16:00:00.000Z',
    },
  ];

  const budgets: BudgetRecord[] = [
    {
      id: `usr_aku_owner_${monthKey}_OVERALL`,
      uid: 'usr_aku_owner',
      monthKey,
      categoryId: 'OVERALL',
      limitPesewas: 380000,
      createdAt: '2026-11-01T08:00:00.000Z',
      updatedAt: '2026-11-01T08:00:00.000Z',
    },
    {
      id: `usr_aku_owner_${monthKey}_cat_exp_chop`,
      uid: 'usr_aku_owner',
      monthKey,
      categoryId: 'cat_exp_chop',
      limitPesewas: 160000,
      createdAt: '2026-11-01T08:00:00.000Z',
      updatedAt: '2026-11-01T08:00:00.000Z',
    },
    {
      id: `usr_aku_owner_${monthKey}_cat_exp_transport`,
      uid: 'usr_aku_owner',
      monthKey,
      categoryId: 'cat_exp_transport',
      limitPesewas: 75000,
      createdAt: '2026-11-01T08:00:00.000Z',
      updatedAt: '2026-11-01T08:00:00.000Z',
    },
  ];

  const savingsGoals: SavingsGoalRecord[] = [
    {
      id: 'gol_rent_advance',
      uid: 'usr_aku_owner',
      title: '1-Year Adenta Rent Advance Renewal Fund',
      targetPesewas: 1200000,
      savedPesewas: 540000,
      targetDate: '2027-04-30',
      note: 'Setting aside GHS 900 every payday so renewal needs zero loan',
      active: true,
      createdAt: '2026-09-01T08:00:00.000Z',
      updatedAt: '2026-11-01T09:30:00.000Z',
    },
    {
      id: 'gol_emergency_health',
      uid: 'usr_aku_owner',
      title: 'Household Emergency & NHIS Top-Up Buffer',
      targetPesewas: 300000,
      savedPesewas: 185000,
      targetDate: '2027-01-31',
      note: 'Liquid emergency reserve',
      active: true,
      createdAt: '2026-09-10T08:00:00.000Z',
      updatedAt: '2026-11-01T09:30:00.000Z',
    },
  ];

  const bills: BillRecord[] = [
    {
      id: 'bil_gwcl_water',
      uid: 'usr_aku_owner',
      title: 'Ghana Water (GWCL) Postpaid Bill',
      categoryId: 'cat_exp_utilities',
      amountPesewas: 18500,
      dueDate: `${monthKey}-18`,
      status: 'upcoming',
      paidAt: null,
      createdAt: '2026-11-01T08:00:00.000Z',
      updatedAt: '2026-11-01T08:00:00.000Z',
    },
    {
      id: 'bil_waste_zoomlion',
      uid: 'usr_aku_owner',
      title: 'Zoomlion Household Waste Collection',
      categoryId: 'cat_exp_rent',
      amountPesewas: 12000,
      dueDate: `${monthKey}-25`,
      status: 'upcoming',
      paidAt: null,
      createdAt: '2026-11-01T08:00:00.000Z',
      updatedAt: '2026-11-01T08:00:00.000Z',
    },
  ];

  const recurringItems: RecurringItemRecord[] = [
    {
      id: 'rec_parents_momo',
      uid: 'usr_aku_owner',
      title: 'Parents Monthly Upkeep (Kumasi)',
      kind: 'EXPENSE',
      categoryId: 'cat_exp_social',
      amountPesewas: 40000,
      frequency: 'MONTHLY',
      nextRunDate: '2026-12-01',
      active: true,
      createdAt: '2026-09-01T08:00:00.000Z',
      updatedAt: '2026-11-02T16:00:00.000Z',
    },
  ];

  const settings: UserSettingsRecord[] = [
    {
      uid: 'usr_aku_owner',
      paydayDayOfMonth: 26,
      defaultChannel: 'MOMO',
      aiInsightsPreview: false,
      updatedAt: '2026-11-01T08:00:00.000Z',
    },
  ];

  const platformSettings: PlatformSettingsRecord = {
    id: 'global',
    maintenanceNotice: 'Zero-Admin-Access Privacy Mode enforced via Firestore rules.',
    maxCustomCategoriesPerUser: 25,
    updatedByUid: 'usr_sika_admin',
    updatedAt: '2026-10-01T08:00:00.000Z',
  };

  const auditLogs: AuditLogEntry[] = [
    {
      id: 'aud_sika_1',
      actorUid: 'usr_sika_admin',
      actorName: 'Kobby Ofori (System Admin)',
      action: 'SYSTEM_CATEGORIES_SEEDED',
      targetId: 'categories',
      details: 'Published default Ghana household spending categories (zero access to user ledgers)',
      createdAt: '2026-10-01T08:00:00.000Z',
    },
  ];

  return {
    users,
    categories,
    incomes,
    expenses,
    budgets,
    savingsGoals,
    bills,
    recurringItems,
    settings,
    platformSettings,
    auditLogs,
  };
}
