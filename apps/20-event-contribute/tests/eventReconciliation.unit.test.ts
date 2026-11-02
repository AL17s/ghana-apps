import { describe, expect, it } from 'vitest';
import { createEventContributeSeed } from '../src/data/seedData';
import { computeEventReconciliation, getReversedIds } from '../src/domain/eventReconciliation';
import { buildRespectfulReminder } from '../src/services/eventWordingAiService';
import type { ContributionRecord, PledgeRecord } from '../src/types';

describe('EventContribute — Separate Pledges vs Received Contributions & 4-Way Reconciliation', () => {
  it('keeps promised pledges separate from received contributions and reconciles expected, received, outstanding, and remaining balance', () => {
    const seed = createEventContributeSeed();
    const recon = computeEventReconciliation({
      members: seed.eventMembers,
      pledges: seed.pledges,
      contributions: seed.contributions,
      expenses: seed.expenses,
      referenceDateYmd: '2026-11-01',
    });

    // Promised pledges = 50,000p (Yaw) + 60,000p (Old Boys) = 110,000p (never added to received!)
    expect(recon.pledgedNetPesewas).toBe(110000);

    // Expected = Osei (100,000p) + Adwoa (50,000p) + Yaw max(30,000p, 50,000p)=50,000p + Akua (30,000p) + Old Boys (60,000p) = 290,000p
    expect(recon.expectedTotalPesewas).toBe(290000);

    // Received = Osei (100,000p) + Adwoa (50,000p) + Yaw partial (20,000p) + Walk-in Kwadwo (25,000p) = 195,000p
    expect(recon.receivedNetPesewas).toBe(195000);

    // Outstanding = Yaw (30,000p) + Akua (30,000p) + Old Boys (60,000p) = 120,000p
    expect(recon.outstandingTotalPesewas).toBe(120000);
    expect(recon.walkInAndSurplusPesewas).toBe(25000);

    // Exact accounting identity: Expected - Outstanding + WalkIn/Surplus === Received
    expect(
      recon.expectedTotalPesewas - recon.outstandingTotalPesewas + recon.walkInAndSurplusPesewas
    ).toBe(recon.receivedNetPesewas);

    // Expenses = 65,000p + 40,000p = 105,000p => Remaining = 195,000p - 105,000p = 90,000p (GHS 900.00)
    expect(recon.expensesNetPesewas).toBe(105000);
    expect(recon.remainingBalancePesewas).toBe(90000);
  });

  it('offsets reversals cleanly on pledges and contributions without mutating history', () => {
    const seed = createEventContributeSeed();
    const pledgeReversal: PledgeRecord = {
      id: 'rev_plg_old_boys_1',
      eventId: 'evt_aburi_boateng',
      memberId: null,
      contributorName: 'Aburi Presby Old Students (1998 Batch)',
      contributorPhone: '0244558899',
      entryType: 'PLEDGE_REVERSAL',
      amountPesewas: 60000,
      dueDate: '2026-11-05',
      note: 'Corrected duplicate entry',
      reversesEntryId: 'plg_old_boys_1',
      reversalReason: 'Batch secretary re-entered under individual names',
      recordedByUid: 'usr_adwoa_treasurer',
      recordedByName: 'Adwoa Nyarko',
      businessDate: '2026-10-28',
      createdAt: '2026-10-28T10:00:00.000Z',
    };
    const contribReversal: ContributionRecord = {
      id: 'rev_cnt_walkin_kwadwo',
      eventId: 'evt_aburi_boateng',
      memberId: null,
      contributorName: 'Elder Kwadwo Mensah (Aburi Presby Session)',
      contributorPhone: '0244771234',
      linkedPledgeId: null,
      entryType: 'CONTRIBUTION_REVERSAL',
      amountPesewas: 25000,
      paymentId: 'pay_rev_kwadwo',
      channel: 'CASH_TABLE',
      receiptNumber: 'EC-2026-004-REV',
      acknowledgementNote: '',
      reversesEntryId: 'cnt_walkin_kwadwo',
      reversalReason: 'Re-booked to church harvest register',
      recordedByUid: 'usr_adwoa_treasurer',
      recordedByName: 'Adwoa Nyarko',
      businessDate: '2026-10-28',
      createdAt: '2026-10-28T11:00:00.000Z',
    };

    const pledges = [pledgeReversal, ...seed.pledges];
    const contribs = [contribReversal, ...seed.contributions];
    expect(getReversedIds(pledges).has('plg_old_boys_1')).toBe(true);

    const recon = computeEventReconciliation({
      members: seed.eventMembers,
      pledges,
      contributions: contribs,
      expenses: seed.expenses,
      referenceDateYmd: '2026-11-01',
    });

    expect(recon.pledgedNetPesewas).toBe(50000);
    expect(recon.receivedNetPesewas).toBe(170000);
    expect(recon.outstandingTotalPesewas).toBe(60000);
    expect(recon.remainingBalancePesewas).toBe(65000);
  });

  it('produces respectful Ghanaian reminder wording with AI off by default', async () => {
    const res = await buildRespectfulReminder({
      contributorName: 'Akua Mansa',
      eventTitle: 'Celebration of Life — Late Opanyin Kwame Boateng',
      outstandingPesewas: 30000,
      eventDate: '2026-11-14',
      aiWordingEnabled: false,
    });
    expect(res.providerLabel).toContain('AI Off');
    expect(res.text).toContain('Akua Mansa');
    expect(res.text).toContain('GHS 300.00');
  });
});
