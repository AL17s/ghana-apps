import { describe, expect, it } from 'vitest';
import {
  computeMarketListTotals,
  computeMonthlySummary,
  computeWeeklyBudgetSummary
} from '../src/domain/householdLedger';
import { SEED_BUDGET, SEED_EXPENSES, SEED_INCOME, SEED_MARKET_LIST, SEED_SAVINGS } from '../src/data/seedData';

describe('ChopMoney — Deterministic Household Budget & Ledger Engine', () => {
  it('reconciles weekly budget remaining, food cap, and average daily spend in integer pesewas', () => {
    const summary = computeWeeklyBudgetSummary(SEED_BUDGET, SEED_EXPENSES, 4);
    // 24500 + 8500 + 15000 + 18000 = 66000 pesewas (GHS 660.00)
    expect(summary.spentPesewas).toBe(66_000);
    expect(summary.remainingPesewas).toBe(54_000);
    expect(summary.isOverBudget).toBe(false);
    expect(summary.foodSpentPesewas).toBe(42_500);
    expect(summary.averageDailySpendPesewas).toBe(16_500);
  });

  it('computes monthly income vs expenses net position and category percentage breakdown', () => {
    const monthly = computeMonthlySummary('2026-12', SEED_INCOME, SEED_EXPENSES, SEED_SAVINGS);
    expect(monthly.totalIncomePesewas).toBe(470_000);
    expect(monthly.totalExpensePesewas).toBe(66_000);
    expect(monthly.netCashflowPesewas).toBe(404_000);
    expect(monthly.totalSavingsPesewas).toBe(140_000);
    const foodShare = monthly.categoryBreakdown.find((c) => c.categoryId === 'food')?.sharePercent;
    expect(foodShare).toBe(64);
  });

  it('sums market list remaining estimated pesewas accurately', () => {
    const totals = computeMarketListTotals(SEED_MARKET_LIST);
    expect(totals.estimatedRemainingPesewas).toBe(19_500);
  });
});
