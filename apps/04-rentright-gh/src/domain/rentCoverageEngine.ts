import type {
  ComputedRentCoverage,
  CoverageStatus,
  MaintenanceStatus,
  RentPaymentRecord,
  TenancyRecord,
} from '../types';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseUtcDate(dateStr: string): Date {
  if (!ISO_DATE_RE.test(dateStr)) {
    throw new Error(`Invalid YYYY-MM-DD date: ${dateStr}`);
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatUtcDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Adds exact calendar months in UTC, clamping end-of-month safely (e.g. Jan 31 + 1 month -> Feb 28/29).
 */
export function addCalendarMonthsUtc(startDateStr: string, monthsToAdd: number): string {
  const base = parseUtcDate(startDateStr);
  const startYear = base.getUTCFullYear();
  const startMonth = base.getUTCMonth();
  const startDay = base.getUTCDate();

  const targetMonthIndex = startMonth + monthsToAdd;
  const targetYear = startYear + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;

  const daysInTargetMonth = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(startDay, daysInTargetMonth);
  return formatUtcDate(new Date(Date.UTC(targetYear, normalizedMonth, clampedDay)));
}

export function addUtcDays(dateStr: string, daysToAdd: number): string {
  const d = parseUtcDate(dateStr);
  d.setUTCDate(d.getUTCDate() + daysToAdd);
  return formatUtcDate(d);
}

export function diffUtcDays(fromDateStr: string, toDateStr: string): number {
  const a = parseUtcDate(fromDateStr).getTime();
  const b = parseUtcDate(toDateStr).getTime();
  return Math.round((b - a) / 86_400_000);
}

/**
 * Computes deterministic rent coverage strictly from tenancy startDate, agreedMonthlyRentPesewas,
 * and dated payment records in integer pesewas.
 */
export function computeRentCoverage(
  tenancy: Pick<
    TenancyRecord,
    'id' | 'startDate' | 'agreedMonthlyRentPesewas' | 'advanceMonthsAgreed'
  >,
  payments: RentPaymentRecord[],
  referenceDateStr: string,
): ComputedRentCoverage {
  if (
    !Number.isInteger(tenancy.agreedMonthlyRentPesewas) ||
    tenancy.agreedMonthlyRentPesewas <= 0
  ) {
    throw new Error('agreedMonthlyRentPesewas must be a positive integer');
  }
  parseUtcDate(tenancy.startDate);
  parseUtcDate(referenceDateStr);

  const matchingPayments = payments.filter((p) => {
    if (p.tenancyId !== tenancy.id) return false;
    if (!Number.isInteger(p.amountPesewas) || p.amountPesewas <= 0) {
      throw new Error('Payment amountPesewas must be a positive integer');
    }
    parseUtcDate(p.paymentDate);
    return true;
  });

  const totalPaidPesewas = matchingPayments.reduce((sum, p) => sum + p.amountPesewas, 0);
  const verifiedPaidPesewas = matchingPayments
    .filter((p) => p.verifiedByCounterparty)
    .reduce((sum, p) => sum + p.amountPesewas, 0);

  const informationalAct220Notice =
    tenancy.advanceMonthsAgreed > 6
      ? `Informational civic note (not legal advice): Agreed advance is ${tenancy.advanceMonthsAgreed} months. Section 25 of Ghana's Rent Act, 1963 (Act 220) discusses 6-month residential rent advance limits; consult the Rent Control Department or a qualified lawyer for specific guidance.`
      : null;

  if (totalPaidPesewas === 0) {
    const elapsedDays = Math.max(0, diffUtcDays(tenancy.startDate, referenceDateStr) + 1);
    const arrearsMonths = Math.max(1, Math.ceil(elapsedDays / 30));
    const isStarted = diffUtcDays(referenceDateStr, tenancy.startDate) <= 0;
    return {
      tenancyId: tenancy.id,
      totalPaidPesewas: 0,
      verifiedPaidPesewas: 0,
      paymentCount: 0,
      fullMonthsCovered: 0,
      proRataDaysCovered: 0,
      coverageEndDate: null,
      nextRentDueDate: tenancy.startDate,
      daysRemaining: diffUtcDays(referenceDateStr, tenancy.startDate) - 1,
      arrearsPesewas: isStarted ? arrearsMonths * tenancy.agreedMonthlyRentPesewas : 0,
      coverageStatus: isStarted ? 'ARREARS' : 'NO_PAYMENTS',
      informationalAct220Notice,
    };
  }

  const fullMonthsCovered = Math.floor(totalPaidPesewas / tenancy.agreedMonthlyRentPesewas);
  const remainderPesewas = totalPaidPesewas % tenancy.agreedMonthlyRentPesewas;
  const proRataDaysCovered = Math.floor(
    (remainderPesewas * 30) / tenancy.agreedMonthlyRentPesewas,
  );

  // Next rent due date is startDate + fullMonthsCovered + proRataDaysCovered.
  // Inclusive coverageEndDate is 1 day prior (unless total coverage < 1 day, clamp to startDate).
  const afterMonthsDate = addCalendarMonthsUtc(tenancy.startDate, fullMonthsCovered);
  const nextRentDueDate = addUtcDays(afterMonthsDate, proRataDaysCovered);
  const coverageEndDate =
    fullMonthsCovered === 0 && proRataDaysCovered === 0
      ? tenancy.startDate
      : addUtcDays(nextRentDueDate, -1);

  const daysRemaining = diffUtcDays(referenceDateStr, coverageEndDate);

  let arrearsPesewas = 0;
  let coverageStatus: CoverageStatus = 'COVERED';

  if (daysRemaining < 0) {
    const overdueDays = Math.abs(daysRemaining);
    const overdueWholeMonths = Math.floor(overdueDays / 30);
    const overdueRemDays = overdueDays % 30;
    arrearsPesewas =
      overdueWholeMonths * tenancy.agreedMonthlyRentPesewas +
      Math.round((overdueRemDays * tenancy.agreedMonthlyRentPesewas) / 30);
    coverageStatus = 'ARREARS';
  } else if (daysRemaining <= 30) {
    coverageStatus = 'EXPIRING_WITHIN_30_DAYS';
  } else if (daysRemaining <= 60) {
    coverageStatus = 'EXPIRING_WITHIN_60_DAYS';
  }

  return {
    tenancyId: tenancy.id,
    totalPaidPesewas,
    verifiedPaidPesewas,
    paymentCount: matchingPayments.length,
    fullMonthsCovered,
    proRataDaysCovered,
    coverageEndDate,
    nextRentDueDate,
    daysRemaining,
    arrearsPesewas,
    coverageStatus,
    informationalAct220Notice,
  };
}

const ALLOWED_MAINTENANCE_TRANSITIONS: Record<MaintenanceStatus, MaintenanceStatus[]> = {
  OPEN: ['ACKNOWLEDGED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'],
  ACKNOWLEDGED: ['IN_PROGRESS', 'RESOLVED', 'CLOSED'],
  IN_PROGRESS: ['RESOLVED', 'CLOSED'],
  RESOLVED: ['CLOSED', 'IN_PROGRESS'],
  CLOSED: [],
};

export function canTransitionMaintenanceStatus(
  current: MaintenanceStatus,
  next: MaintenanceStatus,
): boolean {
  return ALLOWED_MAINTENANCE_TRANSITIONS[current].includes(next);
}

export function canUserAccessTenancy(
  uid: string | null | undefined,
  tenancy: Pick<TenancyRecord, 'landlordUid' | 'tenantUid' | 'managerUid'>,
): boolean {
  if (!uid) return false;
  if (uid === tenancy.landlordUid || uid === tenancy.tenantUid) return true;
  if (tenancy.managerUid && uid === tenancy.managerUid) return true;
  return false;
}
