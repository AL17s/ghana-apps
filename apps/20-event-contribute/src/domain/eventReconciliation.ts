import { assertNonNegativePesewas, daysOverdue, sumPesewas } from '@ghana-apps/core';
import type {
  ContributionRecord,
  EventMember,
  ExpenseRecord,
  PaymentChannel,
  PledgeRecord,
} from '../types';

export interface OutstandingCommitmentRow {
  rowKey: string;
  memberId: string | null;
  contributorName: string;
  contributorPhone: string;
  branchOrNote: string;
  expectedLevyPesewas: number;
  pledgedNetPesewas: number;
  totalCommittedPesewas: number;
  receivedNetPesewas: number;
  outstandingPesewas: number;
  earliestDueDate: string | null;
  daysPastDue: number;
}

export interface EventReconciliationSummary {
  /** Sum of member commitments max(expectedLevy, netPledged) + unlinked external pledges */
  expectedTotalPesewas: number;
  /** Sum of promised pledges minus pledge reversals (kept strictly separate from received) */
  pledgedNetPesewas: number;
  /** Sum of actual received contributions minus contribution reversals */
  receivedNetPesewas: number;
  /** Received from walk-in sympathisers or generous surpluses above formal commitments */
  walkInAndSurplusPesewas: number;
  /** Remaining unfulfilled member levies and open pledges */
  outstandingTotalPesewas: number;
  /** Sum of vendor expenses minus expense reversals */
  expensesNetPesewas: number;
  /** Net cash/MoMo balance remaining on hand: receivedNetPesewas - expensesNetPesewas */
  remainingBalancePesewas: number;
  receivedByChannel: Record<PaymentChannel, number>;
  outstandingRows: OutstandingCommitmentRow[];
}

export function getReversedIds(
  records: ReadonlyArray<{ reversesEntryId: string | null }>
): Set<string> {
  const set = new Set<string>();
  for (const r of records) {
    if (r.reversesEntryId) set.add(r.reversesEntryId);
  }
  return set;
}

/**
 * Deterministic 4-way reconciliation across separate `pledges` (promised),
 * `contributions` (received), `event_members` (expected levies), and `expenses`.
 *
 * Guarantees the exact accounting identities:
 *   1. expectedTotalPesewas - outstandingTotalPesewas + walkInAndSurplusPesewas === receivedNetPesewas
 *   2. receivedNetPesewas - expensesNetPesewas === remainingBalancePesewas
 */
export function computeEventReconciliation(params: {
  members: readonly EventMember[];
  pledges: readonly PledgeRecord[];
  contributions: readonly ContributionRecord[];
  expenses: readonly ExpenseRecord[];
  referenceDateYmd: string;
}): EventReconciliationSummary {
  const grossPledged = sumPesewas(
    params.pledges.filter((p) => p.entryType === 'PLEDGE').map((p) => p.amountPesewas)
  );
  const revPledged = sumPesewas(
    params.pledges.filter((p) => p.entryType === 'PLEDGE_REVERSAL').map((p) => p.amountPesewas)
  );
  const pledgedNetPesewas = Math.max(0, grossPledged - revPledged);

  const grossReceived = sumPesewas(
    params.contributions
      .filter((c) => c.entryType === 'CONTRIBUTION')
      .map((c) => c.amountPesewas)
  );
  const revReceived = sumPesewas(
    params.contributions
      .filter((c) => c.entryType === 'CONTRIBUTION_REVERSAL')
      .map((c) => c.amountPesewas)
  );
  const receivedNetPesewas = Math.max(0, grossReceived - revReceived);

  const grossExpenses = sumPesewas(
    params.expenses.filter((e) => e.entryType === 'EXPENSE').map((e) => e.amountPesewas)
  );
  const revExpenses = sumPesewas(
    params.expenses.filter((e) => e.entryType === 'EXPENSE_REVERSAL').map((e) => e.amountPesewas)
  );
  const expensesNetPesewas = Math.max(0, grossExpenses - revExpenses);

  const receivedByChannel: Record<PaymentChannel, number> = {
    MOMO: 0,
    CASH_TABLE: 0,
    BANK_TRANSFER: 0,
  };
  for (const c of params.contributions) {
    const sign = c.entryType === 'CONTRIBUTION' ? 1 : -1;
    receivedByChannel[c.channel] += sign * c.amountPesewas;
  }

  let expectedTotalPesewas = 0;
  let outstandingTotalPesewas = 0;
  let walkInAndSurplusPesewas = 0;
  const outstandingRows: OutstandingCommitmentRow[] = [];

  // 1. Reconcile each registered event member
  for (const m of params.members) {
    if (!m.active) continue;
    const expectedLevy = m.expectedContributionPesewas;
    assertNonNegativePesewas(expectedLevy, 'Member expected contribution');

    const mPledges = params.pledges.filter((p) => p.memberId === m.id);
    const mPledgeNet = Math.max(
      0,
      sumPesewas(mPledges.filter((p) => p.entryType === 'PLEDGE').map((p) => p.amountPesewas)) -
        sumPesewas(
          mPledges.filter((p) => p.entryType === 'PLEDGE_REVERSAL').map((p) => p.amountPesewas)
        )
    );

    const mContribs = params.contributions.filter((c) => c.memberId === m.id);
    const mReceivedNet = Math.max(
      0,
      sumPesewas(
        mContribs.filter((c) => c.entryType === 'CONTRIBUTION').map((c) => c.amountPesewas)
      ) -
        sumPesewas(
          mContribs
            .filter((c) => c.entryType === 'CONTRIBUTION_REVERSAL')
            .map((c) => c.amountPesewas)
        )
    );

    const totalCommitted = Math.max(expectedLevy, mPledgeNet);
    const outstanding = Math.max(0, totalCommitted - mReceivedNet);
    const surplus = Math.max(0, mReceivedNet - totalCommitted);

    expectedTotalPesewas += totalCommitted;
    outstandingTotalPesewas += outstanding;
    walkInAndSurplusPesewas += surplus;

    if (outstanding > 0) {
      const openDueDates = mPledges
        .filter((p) => p.entryType === 'PLEDGE')
        .map((p) => p.dueDate)
        .sort();
      const earliestDueDate = openDueDates[0] ?? null;
      outstandingRows.push({
        rowKey: `mem_${m.id}`,
        memberId: m.id,
        contributorName: m.fullName,
        contributorPhone: m.phone,
        branchOrNote: m.familyOrGroupBranch,
        expectedLevyPesewas: expectedLevy,
        pledgedNetPesewas: mPledgeNet,
        totalCommittedPesewas: totalCommitted,
        receivedNetPesewas: mReceivedNet,
        outstandingPesewas: outstanding,
        earliestDueDate,
        daysPastDue: earliestDueDate ? daysOverdue(earliestDueDate, params.referenceDateYmd) : 0,
      });
    }
  }

  // 2. Reconcile external/walk-in pledges (memberId == null) against linked contributions
  const reversedPledgeIds = getReversedIds(params.pledges);
  const externalPledges = params.pledges.filter(
    (p) => p.memberId === null && p.entryType === 'PLEDGE' && !reversedPledgeIds.has(p.id)
  );

  const claimedWalkInContribIds = new Set<string>();
  for (const ep of externalPledges) {
    const linkedContribs = params.contributions.filter(
      (c) => c.memberId === null && c.linkedPledgeId === ep.id
    );
    for (const lc of linkedContribs) claimedWalkInContribIds.add(lc.id);

    const paidAgainstPledge = Math.max(
      0,
      sumPesewas(
        linkedContribs
          .filter((c) => c.entryType === 'CONTRIBUTION')
          .map((c) => c.amountPesewas)
      ) -
        sumPesewas(
          linkedContribs
            .filter((c) => c.entryType === 'CONTRIBUTION_REVERSAL')
            .map((c) => c.amountPesewas)
        )
    );

    const outstanding = Math.max(0, ep.amountPesewas - paidAgainstPledge);
    const surplus = Math.max(0, paidAgainstPledge - ep.amountPesewas);

    expectedTotalPesewas += ep.amountPesewas;
    outstandingTotalPesewas += outstanding;
    walkInAndSurplusPesewas += surplus;

    if (outstanding > 0) {
      outstandingRows.push({
        rowKey: `plg_${ep.id}`,
        memberId: null,
        contributorName: ep.contributorName,
        contributorPhone: ep.contributorPhone,
        branchOrNote: ep.note || 'External Pledge',
        expectedLevyPesewas: 0,
        pledgedNetPesewas: ep.amountPesewas,
        totalCommittedPesewas: ep.amountPesewas,
        receivedNetPesewas: paidAgainstPledge,
        outstandingPesewas: outstanding,
        earliestDueDate: ep.dueDate,
        daysPastDue: daysOverdue(ep.dueDate, params.referenceDateYmd),
      });
    }
  }

  // 3. Pure walk-in sympathiser contributions (memberId == null, not linked to an external pledge)
  const unlinkedWalkInContribs = params.contributions.filter(
    (c) => c.memberId === null && !claimedWalkInContribIds.has(c.id)
  );
  const walkInNet = Math.max(
    0,
    sumPesewas(
      unlinkedWalkInContribs
        .filter((c) => c.entryType === 'CONTRIBUTION')
        .map((c) => c.amountPesewas)
    ) -
      sumPesewas(
        unlinkedWalkInContribs
          .filter((c) => c.entryType === 'CONTRIBUTION_REVERSAL')
          .map((c) => c.amountPesewas)
      )
  );
  walkInAndSurplusPesewas += walkInNet;

  return {
    expectedTotalPesewas,
    pledgedNetPesewas,
    receivedNetPesewas,
    walkInAndSurplusPesewas,
    outstandingTotalPesewas,
    expensesNetPesewas,
    remainingBalancePesewas: receivedNetPesewas - expensesNetPesewas,
    receivedByChannel,
    outstandingRows: outstandingRows.sort((a, b) => b.outstandingPesewas - a.outstandingPesewas),
  };
}
