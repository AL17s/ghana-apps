export type ChopMoneyRole = 'household_owner' | 'household_member' | 'platform_admin';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: ChopMoneyRole;
  householdId: string;
  createdAt: string;
  updatedAt: string;
}

export interface HouseholdRecord {
  id: string;
  name: string;
  ownerUid: string;
  city: string;
  currency: 'GHS';
  createdAt: string;
  updatedAt: string;
}

export interface HouseholdMemberRecord {
  id: string;
  householdId: string;
  uid: string;
  displayName: string;
  memberRole: 'owner' | 'member';
  canViewBills: boolean;
  canViewIncomeAndSavings: boolean;
  canViewMonthlyReport: boolean;
  canAddExpense: boolean;
  active: boolean;
  updatedAt: string;
}

export interface WeeklyBudgetRecord {
  id: string;
  householdId: string;
  weekStartDate: string; // YYYY-MM-DD
  weeklyLimitPesewas: number;
  foodCapPesewas: number;
  updatedByUid: string;
  updatedAt: string;
}

export interface FamilyIncomeRecord {
  id: string;
  householdId: string;
  contributorName: string;
  sourceLabel: string;
  amountPesewas: number;
  receivedDate: string;
  recordedByUid: string;
  createdAt: string;
}

export type ExpenseCategoryId = 'food' | 'transport' | 'bills' | 'health_school' | 'household';

export interface HouseholdExpenseRecord {
  id: string;
  householdId: string;
  categoryId: ExpenseCategoryId;
  categoryLabel: string;
  description: string;
  amountPesewas: number;
  spentDate: string; // YYYY-MM-DD
  recordedByUid: string;
  createdAt: string;
}

export interface MarketListItem {
  id: string;
  householdId: string;
  itemName: string;
  quantityLabel: string;
  estimatedPesewas: number;
  purchased: boolean;
  updatedAt: string;
}

export interface HouseholdBillRecord {
  id: string;
  householdId: string;
  providerLabel: string;
  amountPesewas: number;
  dueDate: string;
  paid: boolean;
  updatedAt: string;
}

export interface SavingsGoalRecord {
  id: string;
  householdId: string;
  title: string;
  targetPesewas: number;
  savedPesewas: number;
  updatedAt: string;
}

export interface SystemCategoryRecord {
  id: string;
  name: string;
  active: boolean;
}

export interface ChopAuditLog {
  id: string;
  actorUid: string;
  scope: 'platform' | 'household';
  action: string;
  targetId: string;
  summary: string;
  createdAt: string;
}
