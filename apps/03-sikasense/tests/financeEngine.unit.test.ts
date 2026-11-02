import { describe, expect, it } from 'vitest';
import { createSikaSenseSeed } from '../src/data/seedData';
import { computeMonthlyFinanceReport } from '../src/domain/financeEngine';

describe('SikaSense — Deterministic Integer-Pesewa Finance Engine', () => {
  it('computes monthly income, spending, remaining budget, and category shares accurately', () => {
    const seed = createSikaSenseSeed();
    const monthKey = seed.incomes[0].monthKey;
    const report = computeMonthlyFinanceReport({
      monthKey,
      incomes: seed.incomes,
      expenses: seed.expenses,
      categories: seed.categories,
      budgets: seed.budgets,
      savingsGoals: seed.savingsGoals,
      bills: seed.bills,
    });

    // 480000p + 95000p = 575000p (GHS 5,750.00)
    expect(report.totalIncomePesewas).toBe(575000);
    // 115000p + 42000p + 38000p + 40000p = 235000p (GHS 2,350.00)
    expect(report.totalExpensePesewas).toBe(235000);
    expect(report.netCashflowPesewas).toBe(340000);
    // Overall budget 380000p - 235000p = 145000p (GHS 1,450.00 remaining)
    expect(report.overallRemainingBudgetPesewas).toBe(145000);
    expect(report.expenseByCategory[0].categoryId).toBe('cat_exp_chop');
  });

  it('excludes archived transactions and computes savings goal progress deterministically', () => {
    const seed = createSikaSenseSeed();
    const monthKey = seed.incomes[0].monthKey;
    const withArchived = seed.expenses.map((e, i) =>
      i === 0 ? { ...e, archived: true } : e
    );

    const report = computeMonthlyFinanceReport({
      monthKey,
      incomes: seed.incomes,
      expenses: withArchived,
      categories: seed.categories,
      budgets: seed.budgets,
      savingsGoals: seed.savingsGoals,
      bills: seed.bills,
    });

    // Without 115000p chop expense: 235000p - 115000p = 120000p
    expect(report.totalExpensePesewas).toBe(120000);
    // Rent Advance goal: 540000 / 1200000 = 45%
    const rentGoal = report.savingsGoals.find((g) => g.goal.id === 'gol_rent_advance');
    expect(rentGoal?.progressPercent).toBe(45);
    expect(rentGoal?.remainingPesewas).toBe(660000);
  });

  it('emits strictly descriptive pattern observations with zero financial advice', () => {
    const seed = createSikaSenseSeed();
    const monthKey = seed.incomes[0].monthKey;
    const report = computeMonthlyFinanceReport({
      monthKey,
      incomes: seed.incomes,
      expenses: seed.expenses,
      categories: seed.categories,
      budgets: seed.budgets,
      savingsGoals: seed.savingsGoals,
      bills: seed.bills,
    });

    expect(report.descriptivePatterns.length).toBeGreaterThan(0);
    const joined = report.descriptivePatterns.join(' ').toLowerCase();
    expect(joined).not.toContain('invest in');
    expect(joined).not.toContain('guaranteed return');
  });
});
