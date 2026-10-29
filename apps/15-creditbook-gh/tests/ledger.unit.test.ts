import { describe, expect, it } from 'vitest';
import {
  buildCustomerTimeline,
  computePeriodReport,
  deriveCustomerSummary,
} from '../src/domain/ledger';
import { generatePoliteReminder } from '../src/services/reminderAiService';
import type { CreditTransaction, Customer, PaymentEntry } from '../src/types';

const sampleCustomer: Customer = {
  id: 'cust_1',
  businessId: 'biz_1',
  fullName: 'Auntie Ama Serwaa',
  phone: '0244112233',
  landmarkOrArea: 'Kejetia Market, Kumasi',
  creditLimitPesewas: 200000,
  status: 'active',
  createdByUid: 'usr_owner',
  createdAt: '2026-10-01T08:00:00.000Z',
  updatedAt: '2026-10-01T08:00:00.000Z',
};

describe('CreditBook GH — Append-Only Ledger & Derived Balances', () => {
  it('derives accurate remaining balance from credit, partial payment, and full settlement', () => {
    const credits: CreditTransaction[] = [
      {
        id: 'c1',
        businessId: 'biz_1',
        customerId: 'cust_1',
        entryType: 'CREDIT',
        amountPesewas: 75000, // GHS 750.00
        itemsSummary: '3 crates eggs + 1 bag sugar',
        dueDate: '2026-10-15',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: 'usr_owner',
        recordedByName: 'Abena',
        businessDate: '2026-10-01',
        createdAt: '2026-10-01T09:00:00.000Z',
      },
    ];

    const partialPayments: PaymentEntry[] = [
      {
        id: 'p1',
        businessId: 'biz_1',
        customerId: 'cust_1',
        entryType: 'PAYMENT',
        amountPesewas: 30000, // GHS 300.00
        method: 'MOMO',
        referenceNote: 'MTN MoMo',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: 'usr_owner',
        recordedByName: 'Abena',
        businessDate: '2026-10-10',
        createdAt: '2026-10-10T10:00:00.000Z',
      },
    ];

    const summaryAfterPartial = deriveCustomerSummary(
      sampleCustomer,
      credits,
      partialPayments,
      '2026-10-29',
      0
    );
    expect(summaryAfterPartial.balancePesewas).toBe(45000); // GHS 450.00 left
    expect(summaryAfterPartial.isOverdue).toBe(true);
    expect(summaryAfterPartial.maxDaysOverdue).toBe(14);

    // Full settlement
    const fullPayments: PaymentEntry[] = [
      ...partialPayments,
      {
        id: 'p2',
        businessId: 'biz_1',
        customerId: 'cust_1',
        entryType: 'PAYMENT',
        amountPesewas: 45000,
        method: 'CASH',
        referenceNote: 'Cash settled',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: 'usr_owner',
        recordedByName: 'Abena',
        businessDate: '2026-10-20',
        createdAt: '2026-10-20T12:00:00.000Z',
      },
    ];

    const settled = deriveCustomerSummary(sampleCustomer, credits, fullPayments, '2026-10-29', 0);
    expect(settled.balancePesewas).toBe(0);
    expect(settled.isOverdue).toBe(false);
    expect(settled.earliestUnpaidDueDate).toBeNull();
  });

  it('reconciles reversing entries without mutating or losing audit history', () => {
    const credits: CreditTransaction[] = [
      {
        id: 'c_wrong',
        businessId: 'biz_1',
        customerId: 'cust_1',
        entryType: 'CREDIT',
        amountPesewas: 50000,
        itemsSummary: 'Entered wrong amount GHS 500 instead of GHS 50',
        dueDate: '2026-10-10',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: 'usr_owner',
        recordedByName: 'Abena',
        businessDate: '2026-10-02',
        createdAt: '2026-10-02T09:00:00.000Z',
      },
      {
        id: 'c_rev',
        businessId: 'biz_1',
        customerId: 'cust_1',
        entryType: 'CREDIT_REVERSAL',
        amountPesewas: 50000,
        itemsSummary: 'Entered wrong amount GHS 500 instead of GHS 50',
        dueDate: '2026-10-10',
        reversesEntryId: 'c_wrong',
        reversalReason: 'Clerk typed extra zero',
        recordedByUid: 'usr_owner',
        recordedByName: 'Abena',
        businessDate: '2026-10-02',
        createdAt: '2026-10-02T09:05:00.000Z',
      },
      {
        id: 'c_right',
        businessId: 'biz_1',
        customerId: 'cust_1',
        entryType: 'CREDIT',
        amountPesewas: 5000,
        itemsSummary: 'Corrected: 1 tin Milo',
        dueDate: '2026-11-05',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: 'usr_owner',
        recordedByName: 'Abena',
        businessDate: '2026-10-02',
        createdAt: '2026-10-02T09:06:00.000Z',
      },
    ];

    const timeline = buildCustomerTimeline(credits, []);
    expect(timeline).toHaveLength(3);
    expect(timeline[0].alreadyReversed).toBe(true);
    expect(timeline[2].runningBalancePesewas).toBe(5000);

    const summary = deriveCustomerSummary(sampleCustomer, credits, [], '2026-10-29', 0);
    expect(summary.balancePesewas).toBe(5000);
    expect(summary.isOverdue).toBe(false); // c_wrong was reversed, c_right due 2026-11-05!
  });

  it('computes monthly period reports, recovery rates, and ageing buckets deterministically', () => {
    const credits: CreditTransaction[] = [
      {
        id: 'c1',
        businessId: 'biz_1',
        customerId: 'cust_1',
        entryType: 'CREDIT',
        amountPesewas: 100000,
        itemsSummary: 'Rice & Oil',
        dueDate: '2026-10-05',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: 'usr_owner',
        recordedByName: 'Abena',
        businessDate: '2026-10-01',
        createdAt: '2026-10-01T08:00:00.000Z',
      },
    ];
    const payments: PaymentEntry[] = [
      {
        id: 'p1',
        businessId: 'biz_1',
        customerId: 'cust_1',
        entryType: 'PAYMENT',
        amountPesewas: 60000,
        method: 'CASH',
        referenceNote: '',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: 'usr_owner',
        recordedByName: 'Abena',
        businessDate: '2026-10-12',
        createdAt: '2026-10-12T08:00:00.000Z',
      },
    ];

    const summary = deriveCustomerSummary(sampleCustomer, credits, payments, '2026-10-29', 0);
    const report = computePeriodReport('2026-10', 'October 2026', credits, payments, [summary]);
    expect(report.creditIssuedPesewas).toBe(100000);
    expect(report.paymentsCollectedPesewas).toBe(60000);
    expect(report.recoveryRatePercent).toBe(60);
    expect(report.ageingBuckets.days15To30Pesewas).toBe(40000); // 24 days overdue
  });

  it('generates polite reminders using pre-formatted deterministic GHS balances', () => {
    const draft = generatePoliteReminder({
      customerName: 'Auntie Ama Serwaa',
      businessName: 'Abena Provision Store',
      balancePesewas: 45050,
      dueDate: '2026-10-15',
      tone: 'FRIENDLY_GHANA',
    });
    expect(draft.provider).toBe('deterministic-template');
    expect(draft.message).toContain('GHS 450.50');
    expect(draft.message).toContain('Auntie Ama Serwaa');
  });
});
