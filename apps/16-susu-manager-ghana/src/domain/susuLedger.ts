import { assertNonNegativePesewas, daysOverdue, sumPesewas } from '@ghana-apps/core';
import type {
  ContributionRecord,
  PayoutRecord,
  RecordChannel,
  SusuGroupMember,
  SusuScheduleItem,
} from '../types';

export interface MissedContributionRow {
  memberId: string;
  memberName: string;
  phone: string;
  scheduleId: string;
  periodCode: string;
  scheduleLabel: string;
  dueDate: string;
  daysOverdueAfterGrace: number;
  expectedPesewas: number;
  paidNetPesewas: number;
  shortfallPesewas: number;
}

export interface MemberStatementSummary {
  memberId: string;
  memberName: string;
  phone: string;
  rotationOrder: number;
  expectedToDatePesewas: number;
  grossContributedPesewas: number;
  reversedContributedPesewas: number;
  netContributedPesewas: number;
  arrearsPesewas: number;
  creditAheadPesewas: number;
  netPayoutsReceivedPesewas: number;
  missedPeriodsCount: number;
}

export interface GroupReconciliationSummary {
  activeMembersCount: number;
  grossContributionsPesewas: number;
  reversedContributionsPesewas: number;
  netContributionsPesewas: number;
  grossPayoutsPesewas: number;
  reversedPayoutsPesewas: number;
  netPayoutsPesewas: number;
  /** External cash/MoMo balance the Treasurer should hold outside the app */
  externalTreasurerBalancePesewas: number;
  totalExpectedToDatePesewas: number;
  totalArrearsPesewas: number;
  byChannelNetContributions: Record<RecordChannel, number>;
}

/**
 * Returns IDs of entries that have already been reversed so an entry cannot be reversed twice.
 */
export function getReversedEntryIds(
  records: ReadonlyArray<{ reversesEntryId: string | null }>
): Set<string> {
  const reversed = new Set<string>();
  for (const r of records) {
    if (r.reversesEntryId) {
      reversed.add(r.reversesEntryId);
    }
  }
  return reversed;
}

/**
 * Net contribution recorded for a specific member and periodCode (or scheduleId).
 */
export function computeMemberPeriodNetPesewas(
  contributions: readonly ContributionRecord[],
  memberId: string,
  periodCode: string,
  scheduleId?: string
): number {
  let net = 0;
  for (const c of contributions) {
    if (c.memberId !== memberId) continue;
    const matchesSchedule = scheduleId && c.scheduleId === scheduleId;
    const matchesPeriod = c.periodCode === periodCode;
    if (!matchesSchedule && !matchesPeriod) continue;
    if (c.entryType === 'CONTRIBUTION') {
      net += c.amountPesewas;
    } else {
      net -= c.amountPesewas;
    }
  }
  return Math.max(0, net);
}

/**
 * Deterministically computes missed / short contributions across all due CONTRIBUTION_PERIOD schedules
 * taking `gracePeriodDays` into account relative to `referenceDateYmd` (Africa/Accra YYYY-MM-DD).
 */
export function computeMissedContributions(params: {
  members: readonly SusuGroupMember[];
  schedules: readonly SusuScheduleItem[];
  contributions: readonly ContributionRecord[];
  gracePeriodDays: number;
  referenceDateYmd: string;
}): MissedContributionRow[] {
  const activeMembers = params.members.filter((m) => m.active);
  const dueSchedules = params.schedules
    .filter((s) => s.scheduleType === 'CONTRIBUTION_PERIOD' && s.status !== 'cancelled')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const rows: MissedContributionRow[] = [];

  for (const sched of dueSchedules) {
    const rawDaysPast = daysOverdue(sched.dueDate, params.referenceDateYmd);
    // Due once referenceDateYmd > dueDate + gracePeriodDays, or if dueDate <= referenceDateYmd and grace == 0:
    // Specifically: if sched.dueDate > referenceDateYmd, not yet due.
    if (sched.dueDate > params.referenceDateYmd) continue;
    // Within grace window if rawDaysPast <= gracePeriodDays AND sched.dueDate < referenceDateYmd?
    // Wait: if gracePeriodDays == 2 and dueDate is 2026-10-20:
    // on 2026-10-22 rawDaysPast == 2 (still within 2-day grace); on 2026-10-23 rawDaysPast == 3 (overdue!).
    // If gracePeriodDays == 0 and referenceDateYmd >= dueDate, rawDaysPast >= 0: let's treat strictly past due + grace:
    // On due date itself with grace 0, if referenceDateYmd > dueDate (rawDaysPast >= 1) or if status == 'completed':
    const isPastGrace =
      sched.status === 'completed' || rawDaysPast > params.gracePeriodDays;
    if (!isPastGrace) continue;

    for (const member of activeMembers) {
      const paidNet = computeMemberPeriodNetPesewas(
        params.contributions,
        member.id,
        sched.periodCode,
        sched.id
      );
      if (paidNet < sched.expectedAmountPesewas) {
        rows.push({
          memberId: member.id,
          memberName: member.memberName,
          phone: member.phone,
          scheduleId: sched.id,
          periodCode: sched.periodCode,
          scheduleLabel: sched.label,
          dueDate: sched.dueDate,
          daysOverdueAfterGrace: Math.max(0, rawDaysPast - params.gracePeriodDays),
          expectedPesewas: sched.expectedAmountPesewas,
          paidNetPesewas: paidNet,
          shortfallPesewas: sched.expectedAmountPesewas - paidNet,
        });
      }
    }
  }

  return rows;
}

/**
 * Deterministically computes auditable per-member statements.
 */
export function computeMemberStatements(params: {
  members: readonly SusuGroupMember[];
  schedules: readonly SusuScheduleItem[];
  contributions: readonly ContributionRecord[];
  payouts: readonly PayoutRecord[];
  gracePeriodDays: number;
  referenceDateYmd: string;
}): MemberStatementSummary[] {
  const missed = computeMissedContributions(params);
  const dueSchedules = params.schedules.filter(
    (s) =>
      s.scheduleType === 'CONTRIBUTION_PERIOD' &&
      s.status !== 'cancelled' &&
      s.dueDate <= params.referenceDateYmd
  );
  const expectedPerActiveMember = sumPesewas(dueSchedules.map((s) => s.expectedAmountPesewas));

  return [...params.members]
    .sort((a, b) => a.rotationOrder - b.rotationOrder)
    .map((member) => {
      const memberContribs = params.contributions.filter((c) => c.memberId === member.id);
      const gross = sumPesewas(
        memberContribs
          .filter((c) => c.entryType === 'CONTRIBUTION')
          .map((c) => c.amountPesewas)
      );
      const reversed = sumPesewas(
        memberContribs
          .filter((c) => c.entryType === 'CONTRIBUTION_REVERSAL')
          .map((c) => c.amountPesewas)
      );
      const netContributed = Math.max(0, gross - reversed);
      assertNonNegativePesewas(netContributed, 'Net member contribution');

      const memberPayouts = params.payouts.filter((p) => p.beneficiaryMemberId === member.id);
      const grossPay = sumPesewas(
        memberPayouts.filter((p) => p.entryType === 'PAYOUT').map((p) => p.amountPesewas)
      );
      const revPay = sumPesewas(
        memberPayouts.filter((p) => p.entryType === 'PAYOUT_REVERSAL').map((p) => p.amountPesewas)
      );
      const netPayouts = Math.max(0, grossPay - revPay);

      const expected = member.active ? expectedPerActiveMember : 0;
      const memberMissed = missed.filter((m) => m.memberId === member.id);
      const arrears = sumPesewas(memberMissed.map((m) => m.shortfallPesewas));
      const creditAhead = netContributed > expected ? netContributed - expected : 0;

      return {
        memberId: member.id,
        memberName: member.memberName,
        phone: member.phone,
        rotationOrder: member.rotationOrder,
        expectedToDatePesewas: expected,
        grossContributedPesewas: gross,
        reversedContributedPesewas: reversed,
        netContributedPesewas: netContributed,
        arrearsPesewas: arrears,
        creditAheadPesewas: creditAhead,
        netPayoutsReceivedPesewas: netPayouts,
        missedPeriodsCount: memberMissed.length,
      };
    });
}

/**
 * Reconciles the entire Susu group pot from append-only contributions and payouts.
 */
export function computeGroupReconciliation(params: {
  members: readonly SusuGroupMember[];
  schedules: readonly SusuScheduleItem[];
  contributions: readonly ContributionRecord[];
  payouts: readonly PayoutRecord[];
  gracePeriodDays: number;
  referenceDateYmd: string;
}): GroupReconciliationSummary {
  const statements = computeMemberStatements(params);
  const grossContributionsPesewas = sumPesewas(
    params.contributions
      .filter((c) => c.entryType === 'CONTRIBUTION')
      .map((c) => c.amountPesewas)
  );
  const reversedContributionsPesewas = sumPesewas(
    params.contributions
      .filter((c) => c.entryType === 'CONTRIBUTION_REVERSAL')
      .map((c) => c.amountPesewas)
  );
  const netContributionsPesewas = Math.max(
    0,
    grossContributionsPesewas - reversedContributionsPesewas
  );

  const grossPayoutsPesewas = sumPesewas(
    params.payouts.filter((p) => p.entryType === 'PAYOUT').map((p) => p.amountPesewas)
  );
  const reversedPayoutsPesewas = sumPesewas(
    params.payouts.filter((p) => p.entryType === 'PAYOUT_REVERSAL').map((p) => p.amountPesewas)
  );
  const netPayoutsPesewas = Math.max(0, grossPayoutsPesewas - reversedPayoutsPesewas);

  const byChannelNetContributions: Record<RecordChannel, number> = {
    CASH_RECORD: 0,
    MOMO_RECORD: 0,
    BANK_SLIP_RECORD: 0,
  };
  for (const c of params.contributions) {
    const sign = c.entryType === 'CONTRIBUTION' ? 1 : -1;
    byChannelNetContributions[c.method] += sign * c.amountPesewas;
  }

  return {
    activeMembersCount: params.members.filter((m) => m.active).length,
    grossContributionsPesewas,
    reversedContributionsPesewas,
    netContributionsPesewas,
    grossPayoutsPesewas,
    reversedPayoutsPesewas,
    netPayoutsPesewas,
    externalTreasurerBalancePesewas: netContributionsPesewas - netPayoutsPesewas,
    totalExpectedToDatePesewas: sumPesewas(statements.map((s) => s.expectedToDatePesewas)),
    totalArrearsPesewas: sumPesewas(statements.map((s) => s.arrearsPesewas)),
    byChannelNetContributions,
  };
}
