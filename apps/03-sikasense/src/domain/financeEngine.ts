import { formatGHS, sumPesewas } from '@ghana-apps/core';
import type {
  BillRecord,
  BudgetRecord,
  ExpenseRecord,
  FinanceCategory,
  IncomeRecord,
  SavingsGoalRecord,
} from '../types';

export interface CategorySummaryRow {
  categoryId: string;
  categoryName: string;
  totalPesewas: number;
  sharePercent: number;
  budgetLimitPesewas: number | null;
  remainingBudgetPesewas: number | null;
}

export interface SavingsProgressRow {
  goal: SavingsGoalRecord;
  remainingPesewas: number;
  progressPercent: number;
}

export interface MonthlyFinanceReport {
  monthKey: string;
  totalIncomePesewas: number;
  totalExpensePesewas: number;
  netCashflowPesewas: number;
  overallBudgetLimitPesewas: number | null;
  overallRemainingBudgetPesewas: number | null;
  overallBudgetUsedPercent: number | null;
  expenseByCategory: CategorySummaryRow[];
  incomeByCategory: CategorySummaryRow[];
  savingsGoals: SavingsProgressRow[];
  totalSavedAcrossGoalsPesewas: number;
  upcomingBillsPesewas: number;
  descriptivePatterns: string[];
}

export function computeMonthlyFinanceReport(params: {
  monthKey: string;
  previousMonthKey?: string;
  incomes: readonly IncomeRecord[];
  expenses: readonly ExpenseRecord[];
  categories: readonly FinanceCategory[];
  budgets: readonly BudgetRecord[];
  savingsGoals: readonly SavingsGoalRecord[];
  bills: readonly BillRecord[];
}): MonthlyFinanceReport {
  const catMap = new Map(params.categories.map((c) => [c.id, c.name]));
  const activeIncomes = params.incomes.filter(
    (i) => !i.archived && i.monthKey === params.monthKey
  );
  const activeExpenses = params.expenses.filter(
    (e) => !e.archived && e.monthKey === params.monthKey
  );
  const monthBudgets = params.budgets.filter((b) => b.monthKey === params.monthKey);

  const totalIncomePesewas = sumPesewas(activeIncomes.map((i) => i.amountPesewas));
  const totalExpensePesewas = sumPesewas(activeExpenses.map((e) => e.amountPesewas));
  const netCashflowPesewas = totalIncomePesewas - totalExpensePesewas;

  const overallBudget = monthBudgets.find((b) => b.categoryId === 'OVERALL') ?? null;
  const overallBudgetLimitPesewas = overallBudget ? overallBudget.limitPesewas : null;
  const overallRemainingBudgetPesewas =
    overallBudgetLimitPesewas !== null
      ? overallBudgetLimitPesewas - totalExpensePesewas
      : null;
  const overallBudgetUsedPercent =
    overallBudgetLimitPesewas && overallBudgetLimitPesewas > 0
      ? Math.round((totalExpensePesewas * 100) / overallBudgetLimitPesewas)
      : null;

  const expGroup = new Map<string, number[]>();
  for (const e of activeExpenses) {
    const arr = expGroup.get(e.categoryId) ?? [];
    arr.push(e.amountPesewas);
    expGroup.set(e.categoryId, arr);
  }

  const expenseByCategory: CategorySummaryRow[] = Array.from(expGroup.entries())
    .map(([categoryId, amounts]) => {
      const totalPesewas = sumPesewas(amounts);
      const sharePercent =
        totalExpensePesewas > 0
          ? Math.round((totalPesewas * 100) / totalExpensePesewas)
          : 0;
      const catBudget = monthBudgets.find((b) => b.categoryId === categoryId) ?? null;
      return {
        categoryId,
        categoryName: catMap.get(categoryId) ?? categoryId,
        totalPesewas,
        sharePercent,
        budgetLimitPesewas: catBudget ? catBudget.limitPesewas : null,
        remainingBudgetPesewas: catBudget ? catBudget.limitPesewas - totalPesewas : null,
      };
    })
    .sort((a, b) => b.totalPesewas - a.totalPesewas);

  const incGroup = new Map<string, number[]>();
  for (const inc of activeIncomes) {
    const arr = incGroup.get(inc.categoryId) ?? [];
    arr.push(inc.amountPesewas);
    incGroup.set(inc.categoryId, arr);
  }

  const incomeByCategory: CategorySummaryRow[] = Array.from(incGroup.entries())
    .map(([categoryId, amounts]) => {
      const totalPesewas = sumPesewas(amounts);
      const sharePercent =
        totalIncomePesewas > 0
          ? Math.round((totalPesewas * 100) / totalIncomePesewas)
          : 0;
      return {
        categoryId,
        categoryName: catMap.get(categoryId) ?? categoryId,
        totalPesewas,
        sharePercent,
        budgetLimitPesewas: null,
        remainingBudgetPesewas: null,
      };
    })
    .sort((a, b) => b.totalPesewas - a.totalPesewas);

  const activeGoals = params.savingsGoals.filter((g) => g.active);
  const savingsGoals: SavingsProgressRow[] = activeGoals.map((goal) => {
    const remainingPesewas = Math.max(0, goal.targetPesewas - goal.savedPesewas);
    const progressPercent =
      goal.targetPesewas > 0
        ? Math.min(100, Math.round((goal.savedPesewas * 100) / goal.targetPesewas))
        : 0;
    return { goal, remainingPesewas, progressPercent };
  });

  const totalSavedAcrossGoalsPesewas = sumPesewas(activeGoals.map((g) => g.savedPesewas));
  const upcomingBillsPesewas = sumPesewas(
    params.bills.filter((b) => b.status === 'upcoming').map((b) => b.amountPesewas)
  );

  // Strictly pattern-descriptive observations (NEVER financial/investment advice)
  const descriptivePatterns: string[] = [];
  if (expenseByCategory.length > 0) {
    const top = expenseByCategory[0];
    descriptivePatterns.push(
      `Largest recorded spending category in ${params.monthKey} is ${top.categoryName} at ${formatGHS(top.totalPesewas)} (${top.sharePercent}% of monthly expenses).`
    );
  }
  if (overallBudgetLimitPesewas !== null && overallRemainingBudgetPesewas !== null) {
    if (overallRemainingBudgetPesewas >= 0) {
      descriptivePatterns.push(
        `Recorded expenses use ${overallBudgetUsedPercent}% of your ${formatGHS(overallBudgetLimitPesewas)} ${params.monthKey} budget, leaving ${formatGHS(overallRemainingBudgetPesewas)} unspent.`
      );
    } else {
      descriptivePatterns.push(
        `Recorded expenses exceed your ${formatGHS(overallBudgetLimitPesewas)} ${params.monthKey} budget by ${formatGHS(Math.abs(overallRemainingBudgetPesewas))}.`
      );
    }
  }
  if (params.previousMonthKey) {
    const prevExp = sumPesewas(
      params.expenses
        .filter((e) => !e.archived && e.monthKey === params.previousMonthKey)
        .map((e) => e.amountPesewas)
    );
    if (prevExp > 0) {
      const diff = totalExpensePesewas - prevExp;
      const direction = diff >= 0 ? 'higher' : 'lower';
      descriptivePatterns.push(
        `Total spending in ${params.monthKey} (${formatGHS(totalExpensePesewas)}) is ${formatGHS(Math.abs(diff))} ${direction} than ${params.previousMonthKey} (${formatGHS(prevExp)}).`
      );
    }
  }
  if (upcomingBillsPesewas > 0) {
    descriptivePatterns.push(
      `Upcoming unpaid bills total ${formatGHS(upcomingBillsPesewas)}.`
    );
  }

  return {
    monthKey: params.monthKey,
    totalIncomePesewas,
    totalExpensePesewas,
    netCashflowPesewas,
    overallBudgetLimitPesewas,
    overallRemainingBudgetPesewas,
    overallBudgetUsedPercent,
    expenseByCategory,
    incomeByCategory,
    savingsGoals,
    totalSavedAcrossGoalsPesewas,
    upcomingBillsPesewas,
    descriptivePatterns,
  };
}
