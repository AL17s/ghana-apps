import {
  assertPositivePesewas,
  daysOverdue,
  todayAccraDate,
} from '@ghana-apps/core';
import type {
  CreditTransaction,
  Customer,
  DerivedCustomerSummary,
  LedgerTimelineItem,
  PaymentEntry,
} from '../types';

/**
 * Pure deterministic ledger engine for CreditBook GH.
 * Rule: The ledger is append-only. Balances are ALWAYS derived from credit_transactions and payments.
 */

export function buildCustomerTimeline(
  credits: readonly CreditTransaction[],
  payments: readonly PaymentEntry[]
): LedgerTimelineItem[] {
  const reversedCreditIds = new Set(
    credits
      .filter((c) => c.entryType === 'CREDIT_REVERSAL' && c.reversesEntryId)
      .map((c) => c.reversesEntryId as string)
  );
  const reversedPaymentIds = new Set(
    payments
      .filter((p) => p.entryType === 'PAYMENT_REVERSAL' && p.reversesEntryId)
      .map((p) => p.reversesEntryId as string)
  );

  type RawEvent = Omit<LedgerTimelineItem, 'runningBalancePesewas'>;
  const raw: RawEvent[] = [];

  for (const c of credits) {
    assertPositivePesewas(c.amountPesewas, `Credit entry ${c.id}`);
    const signedDeltaPesewas = c.entryType === 'CREDIT' ? c.amountPesewas : -c.amountPesewas;
    raw.push({
      id: c.id,
      kind: c.entryType,
      amountPesewas: c.amountPesewas,
      signedDeltaPesewas,
      description:
        c.entryType === 'CREDIT'
          ? c.itemsSummary
          : `Reversal of credit (${c.reversalReason ?? 'Adjustment'}): ${c.itemsSummary}`,
      dueDate: c.dueDate,
      reversesEntryId: c.reversesEntryId,
      reversalReason: c.reversalReason,
      recordedByName: c.recordedByName,
      businessDate: c.businessDate,
      createdAt: c.createdAt,
      alreadyReversed: c.entryType === 'CREDIT' ? reversedCreditIds.has(c.id) : true,
    });
  }

  for (const p of payments) {
    assertPositivePesewas(p.amountPesewas, `Payment entry ${p.id}`);
    const signedDeltaPesewas = p.entryType === 'PAYMENT' ? -p.amountPesewas : p.amountPesewas;
    raw.push({
      id: p.id,
      kind: p.entryType,
      amountPesewas: p.amountPesewas,
      signedDeltaPesewas,
      description:
        p.entryType === 'PAYMENT'
          ? `Payment via ${p.method}${p.referenceNote ? ` (${p.referenceNote})` : ''}`
          : `Reversal of payment (${p.reversalReason ?? 'Adjustment'})`,
      method: p.method,
      reversesEntryId: p.reversesEntryId,
      reversalReason: p.reversalReason,
      recordedByName: p.recordedByName,
      businessDate: p.businessDate,
      createdAt: p.createdAt,
      alreadyReversed: p.entryType === 'PAYMENT' ? reversedPaymentIds.has(p.id) : true,
    });
  }

  raw.sort((a, b) => {
    const timeCmp = a.createdAt.localeCompare(b.createdAt);
    return timeCmp !== 0 ? timeCmp : a.id.localeCompare(b.id);
  });

  let running = 0;
  return raw.map((item) => {
    running += item.signedDeltaPesewas;
    return {
      ...item,
      runningBalancePesewas: running,
    };
  });
}

/**
 * Derives a single customer's net credit, net payments, remaining balance, and FIFO unpaid due date.
 */
export function deriveCustomerSummary(
  customer: Customer,
  allCredits: readonly CreditTransaction[],
  allPayments: readonly PaymentEntry[],
  referenceDateAccra: string = todayAccraDate(),
  graceDays = 0
): DerivedCustomerSummary {
  const credits = allCredits.filter((c) => c.customerId === customer.id);
  const payments = allPayments.filter((p) => p.customerId === customer.id);

  const reversedCreditIds = new Set(
    credits
      .filter((c) => c.entryType === 'CREDIT_REVERSAL' && c.reversesEntryId)
      .map((c) => c.reversesEntryId as string)
  );

  let netCreditIssuedPesewas = 0;
  for (const c of credits) {
    assertPositivePesewas(c.amountPesewas, 'Credit amount');
    netCreditIssuedPesewas += c.entryType === 'CREDIT' ? c.amountPesewas : -c.amountPesewas;
  }

  let netPaymentsReceivedPesewas = 0;
  for (const p of payments) {
    assertPositivePesewas(p.amountPesewas, 'Payment amount');
    netPaymentsReceivedPesewas += p.entryType === 'PAYMENT' ? p.amountPesewas : -p.amountPesewas;
  }

  const balancePesewas = netCreditIssuedPesewas - netPaymentsReceivedPesewas;

  // FIFO allocation of net payments against active non-reversed credit entries to find earliest unpaid due date
  const activeCreditsSorted = credits
    .filter((c) => c.entryType === 'CREDIT' && !reversedCreditIds.has(c.id))
    .slice()
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.createdAt.localeCompare(b.createdAt));

  let remainingPaymentPool = Math.max(0, netPaymentsReceivedPesewas);
  let earliestUnpaidDueDate: string | null = null;

  if (balancePesewas > 0) {
    for (const c of activeCreditsSorted) {
      if (remainingPaymentPool >= c.amountPesewas) {
        remainingPaymentPool -= c.amountPesewas;
      } else {
        earliestUnpaidDueDate = c.dueDate;
        break;
      }
    }
  }

  let maxDaysOverdue = 0;
  let isOverdue = false;
  if (balancePesewas > 0 && earliestUnpaidDueDate) {
    const rawDays = daysOverdue(earliestUnpaidDueDate, referenceDateAccra);
    if (rawDays > graceDays) {
      isOverdue = true;
      maxDaysOverdue = rawDays;
    }
  }

  const timestamps = [
    customer.updatedAt,
    ...credits.map((c) => c.createdAt),
    ...payments.map((p) => p.createdAt),
  ];
  timestamps.sort();
  const lastActivityAt = timestamps[timestamps.length - 1] ?? customer.createdAt;

  return {
    customer,
    netCreditIssuedPesewas,
    netPaymentsReceivedPesewas,
    balancePesewas,
    earliestUnpaidDueDate,
    isOverdue,
    maxDaysOverdue,
    lastActivityAt,
  };
}

export interface PeriodReport {
  periodLabel: string;
  creditIssuedPesewas: number;
  paymentsCollectedPesewas: number;
  netChangePesewas: number;
  recoveryRatePercent: number;
  ageingBuckets: {
    currentPesewas: number;
    days1To14Pesewas: number;
    days15To30Pesewas: number;
    daysOver30Pesewas: number;
  };
}

export function computePeriodReport(
  periodPrefix: string, // YYYY-MM-DD for daily or YYYY-MM for monthly
  periodLabel: string,
  credits: readonly CreditTransaction[],
  payments: readonly PaymentEntry[],
  customerSummaries: readonly DerivedCustomerSummary[]
): PeriodReport {
  let creditIssuedPesewas = 0;
  for (const c of credits) {
    if (c.businessDate.startsWith(periodPrefix)) {
      creditIssuedPesewas += c.entryType === 'CREDIT' ? c.amountPesewas : -c.amountPesewas;
    }
  }

  let paymentsCollectedPesewas = 0;
  for (const p of payments) {
    if (p.businessDate.startsWith(periodPrefix)) {
      paymentsCollectedPesewas += p.entryType === 'PAYMENT' ? p.amountPesewas : -p.amountPesewas;
    }
  }

  const safeIssued = Math.max(0, creditIssuedPesewas);
  const safeCollected = Math.max(0, paymentsCollectedPesewas);
  const recoveryRatePercent =
    safeIssued > 0 ? Math.min(100, Math.round((safeCollected / safeIssued) * 100)) : 0;

  let currentPesewas = 0;
  let days1To14Pesewas = 0;
  let days15To30Pesewas = 0;
  let daysOver30Pesewas = 0;

  for (const s of customerSummaries) {
    if (s.balancePesewas <= 0) continue;
    if (!s.isOverdue || s.maxDaysOverdue === 0) {
      currentPesewas += s.balancePesewas;
    } else if (s.maxDaysOverdue <= 14) {
      days1To14Pesewas += s.balancePesewas;
    } else if (s.maxDaysOverdue <= 30) {
      days15To30Pesewas += s.balancePesewas;
    } else {
      daysOver30Pesewas += s.balancePesewas;
    }
  }

  return {
    periodLabel,
    creditIssuedPesewas,
    paymentsCollectedPesewas,
    netChangePesewas: creditIssuedPesewas - paymentsCollectedPesewas,
    recoveryRatePercent,
    ageingBuckets: {
      currentPesewas,
      days1To14Pesewas,
      days15To30Pesewas,
      daysOver30Pesewas,
    },
  };
}
