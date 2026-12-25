/**
 * Pure deterministic Cloud Functions v2 business logic (100% unit-testable without Blaze billing).
 */

export interface DatedRecordLike {
  id: string;
  status: string;
  expiresAtDate?: string; // YYYY-MM-DD in Africa/Accra
  expiresAtIso?: string;  // ISO-8601 UTC timestamp
}

export function collectExpiredRecordIds(
  records: readonly DatedRecordLike[],
  todayAccraDateStr: string,
  nowMs: number
): string[] {
  const expired: string[] = [];
  for (const r of records) {
    if (r.status === 'expired' || r.status === 'archived' || r.status === 'revoked') continue;
    if (r.expiresAtDate && /^\d{4}-\d{2}-\d{2}$/.test(r.expiresAtDate)) {
      if (r.expiresAtDate < todayAccraDateStr) {
        expired.push(r.id);
        continue;
      }
    }
    if (r.expiresAtIso) {
      const ms = Date.parse(r.expiresAtIso);
      if (!Number.isNaN(ms) && ms <= nowMs) {
        expired.push(r.id);
      }
    }
  }
  return expired;
}

export interface PesewaLedgerEntry {
  kind: 'credit_charge' | 'payment' | 'contribution' | 'expense' | 'adjustment';
  amountPesewas: number;
  voided?: boolean;
}

export interface ServerLedgerRollup {
  grossChargesPesewas: number;
  grossPaymentsPesewas: number;
  netBalancePesewas: number;
}

export function computeServerLedgerRollup(entries: readonly PesewaLedgerEntry[]): ServerLedgerRollup {
  let grossChargesPesewas = 0;
  let grossPaymentsPesewas = 0;

  for (const entry of entries) {
    if (entry.voided) continue;
    if (!Number.isInteger(entry.amountPesewas) || entry.amountPesewas < 0) {
      throw new Error('Ledger entry amountPesewas must be a non-negative integer.');
    }
    if (entry.kind === 'credit_charge' || entry.kind === 'expense') {
      grossChargesPesewas += entry.amountPesewas;
    } else if (entry.kind === 'payment' || entry.kind === 'contribution') {
      grossPaymentsPesewas += entry.amountPesewas;
    } else {
      grossChargesPesewas += entry.amountPesewas;
    }
  }

  return {
    grossChargesPesewas,
    grossPaymentsPesewas,
    netBalancePesewas: grossChargesPesewas - grossPaymentsPesewas,
  };
}

export const PRIVILEGED_ASSIGNABLE_ROLES = new Set([
  'moderator',
  'administrator',
  'platform_admin',
  'school_admin',
  'teacher',
  'municipal_officer',
  'verified_authority',
  'content_reviewer',
]);

export function assertPrivilegedRoleChangeAllowed(params: {
  callerRole: string | undefined;
  targetRole: string;
}): void {
  if (params.callerRole !== 'administrator' && params.callerRole !== 'platform_admin') {
    throw new Error('PERMISSION_DENIED: Only an existing administrator can assign roles.');
  }
  if (!PRIVILEGED_ASSIGNABLE_ROLES.has(params.targetRole)) {
    throw new Error(`INVALID_ARGUMENT: Role "${params.targetRole}" is not a managed privileged role.`);
  }
}

export function computeEmployerJobSyncPatch(
  newVerificationStatus: 'pending' | 'verified' | 'suspended',
  currentJobStatus: string
): { employerVerified: boolean; nextJobStatus?: 'archived' } {
  if (newVerificationStatus === 'verified') {
    return { employerVerified: true };
  }
  if (newVerificationStatus === 'suspended' && currentJobStatus === 'published') {
    return { employerVerified: false, nextJobStatus: 'archived' };
  }
  return { employerVerified: false };
}
