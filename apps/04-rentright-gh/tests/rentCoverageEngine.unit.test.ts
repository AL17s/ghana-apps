import { describe, expect, it } from 'vitest';
import {
  canTransitionMaintenanceStatus,
  canUserAccessTenancy,
  computeRentCoverage,
} from '../src/domain/rentCoverageEngine';
import type { RentPaymentRecord } from '../src/types';

describe('RentRight GH — deterministic rentCoverageEngine', () => {
  const baseTenancy = {
    id: 'ten-01',
    startDate: '2026-06-01',
    agreedMonthlyRentPesewas: 280_000, // GHS 2,800.00
    advanceMonthsAgreed: 6,
    landlordUid: 'uid-landlord',
    tenantUid: 'uid-tenant',
    managerUid: 'uid-manager',
  };

  it('computes exact inclusive coverage end date and countdown from multiple dated payments', () => {
    const payments: RentPaymentRecord[] = [
      {
        id: 'p1',
        tenancyId: 'ten-01',
        landlordUid: 'uid-landlord',
        tenantUid: 'uid-tenant',
        managerUid: 'uid-manager',
        amountPesewas: 1_680_000, // 6 months
        paymentDate: '2026-05-28',
        channel: 'BANK_TRANSFER',
        receiptReference: 'GCB-1',
        recordedByUid: 'uid-landlord',
        verifiedByCounterparty: true,
        note: '6-month advance',
        createdAt: '2026-05-28T10:00:00Z',
      },
      {
        id: 'p2',
        tenancyId: 'ten-01',
        landlordUid: 'uid-landlord',
        tenantUid: 'uid-tenant',
        managerUid: 'uid-manager',
        amountPesewas: 280_000, // +1 month (7 months total: Jun–Dec 2026)
        paymentDate: '2026-10-15',
        channel: 'MOMO',
        receiptReference: 'MOMO-2',
        recordedByUid: 'uid-tenant',
        verifiedByCounterparty: false,
        note: 'Dec top-up',
        createdAt: '2026-10-15T10:00:00Z',
      },
    ];

    const cov = computeRentCoverage(baseTenancy, payments, '2026-11-02');
    expect(cov.totalPaidPesewas).toBe(1_960_000);
    expect(cov.verifiedPaidPesewas).toBe(1_680_000);
    expect(cov.fullMonthsCovered).toBe(7);
    expect(cov.proRataDaysCovered).toBe(0);
    expect(cov.coverageEndDate).toBe('2026-12-31');
    expect(cov.nextRentDueDate).toBe('2027-01-01');
    expect(cov.daysRemaining).toBe(59);
    expect(cov.coverageStatus).toBe('EXPIRING_WITHIN_60_DAYS');
    expect(cov.informationalAct220Notice).toBeNull();
  });

  it('handles pro-rata remainder days, arrears calculation, and Act 220 informational notice', () => {
    const tenancy12m = {
      ...baseTenancy,
      startDate: '2026-01-01',
      agreedMonthlyRentPesewas: 150_000, // GHS 1,500.00
      advanceMonthsAgreed: 12,
    };
    const payments: RentPaymentRecord[] = [
      {
        id: 'p-half',
        tenancyId: 'ten-01',
        landlordUid: 'uid-landlord',
        tenantUid: 'uid-tenant',
        managerUid: 'uid-manager',
        amountPesewas: 225_000, // 1.5 months -> 1 month + 15 pro-rata days
        paymentDate: '2026-01-01',
        channel: 'MOMO',
        receiptReference: 'REF-HALF',
        recordedByUid: 'uid-tenant',
        verifiedByCounterparty: true,
        note: '1.5 months',
        createdAt: '2026-01-01T09:00:00Z',
      },
    ];

    const cov = computeRentCoverage(tenancy12m, payments, '2026-03-17');
    expect(cov.fullMonthsCovered).toBe(1);
    expect(cov.proRataDaysCovered).toBe(15);
    expect(cov.coverageEndDate).toBe('2026-02-15');
    expect(cov.coverageStatus).toBe('ARREARS');
    expect(cov.daysRemaining).toBe(-30);
    expect(cov.arrearsPesewas).toBe(150_000);
    expect(cov.informationalAct220Notice).toContain('not legal advice');
  });

  it('enforces tri-party tenancy access helper and valid maintenance status transitions', () => {
    expect(canUserAccessTenancy('uid-landlord', baseTenancy)).toBe(true);
    expect(canUserAccessTenancy('uid-tenant', baseTenancy)).toBe(true);
    expect(canUserAccessTenancy('uid-manager', baseTenancy)).toBe(true);
    expect(canUserAccessTenancy('uid-admin', baseTenancy)).toBe(false);
    expect(canUserAccessTenancy('uid-stranger', baseTenancy)).toBe(false);

    expect(canTransitionMaintenanceStatus('OPEN', 'IN_PROGRESS')).toBe(true);
    expect(canTransitionMaintenanceStatus('CLOSED', 'OPEN')).toBe(false);
  });
});
