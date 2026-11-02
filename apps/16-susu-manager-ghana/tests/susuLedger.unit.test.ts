import { describe, expect, it } from 'vitest';
import { createSusuSeed } from '../src/data/seedData';
import {
  computeGroupReconciliation,
  computeMemberStatements,
  computeMissedContributions,
  getReversedEntryIds,
} from '../src/domain/susuLedger';
import type { ContributionRecord } from '../src/types';

describe('SusuManager Ghana — Deterministic Append-Only Ledger & Reconciliation', () => {
  it('reconciles seed group contributions, payouts, and external treasurer balance in integer pesewas', () => {
    const seed = createSusuSeed();
    const recon = computeGroupReconciliation({
      members: seed.groupMembers,
      schedules: seed.schedules,
      contributions: seed.contributions,
      payouts: seed.payouts,
      gracePeriodDays: 2,
      referenceDateYmd: '2026-10-29',
    });

    // Week 41: 4 * 20,000p = 80,000p; Week 42: 20,000p + 20,000p + 10,000p = 50,000p => 130,000p total
    expect(recon.netContributionsPesewas).toBe(130000);
    // Turn 1 payout: 80,000p
    expect(recon.netPayoutsPesewas).toBe(80000);
    // Treasurer holds externally: 130,000 - 80,000 = 50,000p (GHS 500.00)
    expect(recon.externalTreasurerBalancePesewas).toBe(50000);
    // Arrears on Week 42: Efua short 10,000p + Yaw short 20,000p = 30,000p (Week 44 due 2026-11-07 is not yet due)
    expect(recon.totalArrearsPesewas).toBe(30000);
  });

  it('applies reversing entries without mutating original records and tracks double-reversal guard', () => {
    const seed = createSusuSeed();
    const reversal: ContributionRecord = {
      id: 'rev_cnt_w42_ama',
      groupId: 'grp_makola_susu',
      memberId: 'grp_makola_susu_usr_ama_owner',
      memberName: 'Ama Serwaa',
      scheduleId: 'sch_w42_contrib',
      periodCode: '2026-W42',
      entryType: 'CONTRIBUTION_REVERSAL',
      amountPesewas: 20000,
      paymentId: 'pay_rev_cnt_w42_ama',
      method: 'MOMO_RECORD',
      receiptRef: 'MTN-MOMO-991024',
      reversesEntryId: 'cnt_w42_ama',
      reversalReason: 'Entered under wrong MoMo reference',
      recordedByUid: 'usr_kwabena_treasurer',
      recordedByName: 'Kwabena Mensah',
      businessDate: '2026-10-18',
      createdAt: '2026-10-18T09:00:00.000Z',
    };

    const withReversal = [reversal, ...seed.contributions];
    expect(getReversedEntryIds(withReversal).has('cnt_w42_ama')).toBe(true);

    const statements = computeMemberStatements({
      members: seed.groupMembers,
      schedules: seed.schedules,
      contributions: withReversal,
      payouts: seed.payouts,
      gracePeriodDays: 2,
      referenceDateYmd: '2026-10-29',
    });

    const ama = statements.find((s) => s.memberId === 'grp_makola_susu_usr_ama_owner')!;
    expect(ama.grossContributedPesewas).toBe(40000);
    expect(ama.reversedContributedPesewas).toBe(20000);
    expect(ama.netContributedPesewas).toBe(20000);
    expect(ama.arrearsPesewas).toBe(20000);
  });

  it('respects gracePeriodDays before flagging a scheduled contribution period as missed', () => {
    const seed = createSusuSeed();
    // Week 42 due date is 2026-10-17; on 2026-10-18 (1 day past due) with gracePeriodDays = 2, not yet overdue
    const withinGrace = computeMissedContributions({
      members: seed.groupMembers,
      schedules: seed.schedules,
      contributions: seed.contributions,
      gracePeriodDays: 2,
      referenceDateYmd: '2026-10-18',
    });
    expect(withinGrace).toHaveLength(0);

    // On 2026-10-20 (3 days past due > 2 grace days), Efua (10,000p shortfall) and Yaw (20,000p shortfall) appear
    const afterGrace = computeMissedContributions({
      members: seed.groupMembers,
      schedules: seed.schedules,
      contributions: seed.contributions,
      gracePeriodDays: 2,
      referenceDateYmd: '2026-10-20',
    });
    expect(afterGrace).toHaveLength(2);
    expect(afterGrace.map((m) => m.shortfallPesewas).sort((a, b) => a - b)).toEqual([10000, 20000]);
  });
});
