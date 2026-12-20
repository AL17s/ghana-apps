import { formatGHS, sumPesewas } from '@ghana-apps/core';
import {
  ExpenseCategoryId,
  FamilyIncomeRecord,
  HouseholdExpenseRecord,
  MarketListItem,
  SavingsGoalRecord,
  WeeklyBudgetRecord
} from '../types';

export interface WeeklyBudgetSummary {
  weeklyLimitPesewas: number;
  spentPesewas: number;
  remainingPesewas: number;
  isOverBudget: boolean;
  averageDailySpendPesewas: number;
  foodSpentPesewas: number;
  foodCapPesewas: number;
  categoryTotalsPesewas: Record<ExpenseCategoryId, number>;
}

export function computeWeeklyBudgetSummary(
  budget: WeeklyBudgetRecord,
  expenses: HouseholdExpenseRecord[],
  elapsedDaysInWeek = 7
): WeeklyBudgetSummary {
  const days = Math.max(1, Math.min(7, Math.trunc(elapsedDaysInWeek)));
  const weekExpenses = expenses.filter(
    (e) => e.householdId === budget.householdId && e.spentDate >= budget.weekStartDate
  );

  const spentPesewas = sumPesewas(weekExpenses.map((e) => e.amountPesewas));
  const remainingPesewas = budget.weeklyLimitPesewas - spentPesewas;
  const averageDailySpendPesewas = Math.round(spentPesewas / days);

  const categoryTotalsPesewas: Record<ExpenseCategoryId, number> = {
    food: 0,
    transport: 0,
    bills: 0,
    health_school: 0,
    household: 0
  };
  for (const e of weekExpenses) {
    categoryTotalsPesewas[e.categoryId] += e.amountPesewas;
  }

  return {
    weeklyLimitPesewas: budget.weeklyLimitPesewas,
    spentPesewas,
    remainingPesewas,
    isOverBudget: remainingPesewas < 0,
    averageDailySpendPesewas,
    foodSpentPesewas: categoryTotalsPesewas.food,
    foodCapPesewas: budget.foodCapPesewas,
    categoryTotalsPesewas
  };
}

export function computeMonthlySummary(
  monthPrefix: string, // YYYY-MM
  incomes: FamilyIncomeRecord[],
  expenses: HouseholdExpenseRecord[],
  savings: SavingsGoalRecord[]
): {
  totalIncomePesewas: number;
  totalExpensePesewas: number;
  netCashflowPesewas: number;
  totalSavingsPesewas: number;
  categoryBreakdown: Array<{ categoryId: ExpenseCategoryId; totalPesewas: number; sharePercent: number }>;
} {
  const mInc = incomes.filter((i) => i.receivedDate.startsWith(monthPrefix));
  const mExp = expenses.filter((e) => e.spentDate.startsWith(monthPrefix));

  const totalIncomePesewas = sumPesewas(mInc.map((i) => i.amountPesewas));
  const totalExpensePesewas = sumPesewas(mExp.map((e) => e.amountPesewas));
  const netCashflowPesewas = totalIncomePesewas - totalExpensePesewas;
  const totalSavingsPesewas = sumPesewas(savings.map((s) => s.savedPesewas));

  const cats: ExpenseCategoryId[] = ['food', 'transport', 'bills', 'health_school', 'household'];
  const categoryBreakdown = cats.map((categoryId) => {
    const sub = sumPesewas(mExp.filter((e) => e.categoryId === categoryId).map((e) => e.amountPesewas));
    const sharePercent = totalExpensePesewas > 0 ? Math.round((sub / totalExpensePesewas) * 100) : 0;
    return { categoryId, totalPesewas: sub, sharePercent };
  });

  return {
    totalIncomePesewas,
    totalExpensePesewas,
    netCashflowPesewas,
    totalSavingsPesewas,
    categoryBreakdown
  };
}

export function computeMarketListTotals(items: MarketListItem[]): {
  estimatedRemainingPesewas: number;
  estimatedAllPesewas: number;
} {
  return {
    estimatedRemainingPesewas: sumPesewas(items.filter((i) => !i.purchased).map((i) => i.estimatedPesewas)),
    estimatedAllPesewas: sumPesewas(items.map((i) => i.estimatedPesewas))
  };
}

export function formatBudgetVariance(summary: WeeklyBudgetSummary): string {
  return summary.isOverBudget
    ? `Over budget by ${formatGHS(Math.abs(summary.remainingPesewas))}`
    : `${formatGHS(summary.remainingPesewas)} remaining this week`;
}
