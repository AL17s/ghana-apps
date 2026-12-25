import { describe, expect, it } from 'vitest';
import {
  assertPrivilegedRoleChangeAllowed,
  collectExpiredRecordIds,
  computeEmployerJobSyncPatch,
  computeServerLedgerRollup
} from '../src/triggers';

describe('Firebase Cloud Functions v2 — Deterministic Server Triggers', () => {
  it('detects expired dated jobs, produce listings, and temporary share tokens in Africa/Accra time', () => {
    const nowMs = Date.parse('2026-12-25T10:00:00.000Z');
    const expired = collectExpiredRecordIds(
      [
        { id: 'job-expired', status: 'published', expiresAtDate: '2026-12-20' },
        { id: 'job-active', status: 'published', expiresAtDate: '2027-01-15' },
        { id: 'tok-expired', status: 'active', expiresAtIso: '2026-12-24T23:59:59.000Z' },
        { id: 'already-archived', status: 'archived', expiresAtDate: '2026-12-01' }
      ],
      '2026-12-25',
      nowMs
    );
    expect(expired).toEqual(['job-expired', 'tok-expired']);
  });

  it('reconciles integer-pesewa server ledger balances while ignoring voided entries', () => {
    const rollup = computeServerLedgerRollup([
      { kind: 'credit_charge', amountPesewas: 50_000 },
      { kind: 'credit_charge', amountPesewas: 25_000, voided: true },
      { kind: 'payment', amountPesewas: 18_500 }
    ]);
    expect(rollup.grossChargesPesewas).toBe(50_000);
    expect(rollup.grossPaymentsPesewas).toBe(18_500);
    expect(rollup.netBalancePesewas).toBe(31_500);
  });

  it('propagates employer verification & suspension cleanly and blocks non-admin role grants', () => {
    expect(computeEmployerJobSyncPatch('verified', 'published')).toEqual({ employerVerified: true });
    expect(computeEmployerJobSyncPatch('suspended', 'published')).toEqual({
      employerVerified: false,
      nextJobStatus: 'archived'
    });
    expect(() =>
      assertPrivilegedRoleChangeAllowed({ callerRole: 'candidate', targetRole: 'administrator' })
    ).toThrow(/PERMISSION_DENIED/);
    expect(() =>
      assertPrivilegedRoleChangeAllowed({ callerRole: 'administrator', targetRole: 'moderator' })
    ).not.toThrow();
  });
});
