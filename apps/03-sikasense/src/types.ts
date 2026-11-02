export type UserRole = 'user' | 'admin';

export type MoneyChannel = 'MOMO' | 'BANK' | 'CASH';

export type CategoryKind = 'INCOME' | 'EXPENSE';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  role: UserRole;
  onboardingCompleted: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface FinanceCategory {
  id: string;
  uid: string | null;
  name: string;
  kind: CategoryKind;
  isSystem: boolean;
  active: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface IncomeRecord {
  id: string;
  uid: string;
  sourceName: string;
  categoryId: string;
  amountPesewas: number;
  channel: MoneyChannel;
  monthKey: string;
  businessDate: string;
  note: string;
  archived: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface ExpenseRecord {
  id: string;
  uid: string;
  merchantOrPayee: string;
  categoryId: string;
  amountPesewas: number;
  channel: MoneyChannel;
  monthKey: string;
  businessDate: string;
  note: string;
  archived: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface BudgetRecord {
  id: string;
  uid: string;
  monthKey: string;
  categoryId: string;
  limitPesewas: number;
  createdAt: string;
  updatedAt: string;
}

export interface SavingsGoalRecord {
  id: string;
  uid: string;
  title: string;
  targetPesewas: number;
  savedPesewas: number;
  targetDate: string;
  note: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BillRecord {
  id: string;
  uid: string;
  title: string;
  categoryId: string;
  amountPesewas: number;
  dueDate: string;
  status: 'upcoming' | 'paid';
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RecurringItemRecord {
  id: string;
  uid: string;
  title: string;
  kind: CategoryKind;
  categoryId: string;
  amountPesewas: number;
  frequency: 'WEEKLY' | 'MONTHLY';
  nextRunDate: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserSettingsRecord {
  uid: string;
  paydayDayOfMonth: number;
  defaultChannel: MoneyChannel;
  aiInsightsPreview: boolean;
  updatedAt: string;
}

export interface PlatformSettingsRecord {
  id: string;
  maintenanceNotice: string;
  maxCustomCategoriesPerUser: number;
  updatedByUid: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorName: string;
  action: string;
  targetId: string;
  details: string;
  createdAt: string;
}
