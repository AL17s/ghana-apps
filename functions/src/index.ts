/**
 * Firebase Cloud Functions v2 entrypoints (deploy with `firebase deploy --only functions` on Blaze).
 * All business calculations live in ./triggers.ts and are unit tested locally.
 */
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { onDocumentUpdated, onDocumentWritten } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import {
  assertPrivilegedRoleChangeAllowed,
  collectExpiredRecordIds,
  computeEmployerJobSyncPatch,
  computeServerLedgerRollup,
  PesewaLedgerEntry
} from './triggers.js';

initializeApp();
const db = getFirestore();

function todayAccra(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Accra',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/** Daily midnight+1h Accra expiry sweep for jobs, listings, and share tokens. */
export const expireDatedRecordsDaily = onSchedule(
  { schedule: '0 1 * * *', timeZone: 'Africa/Accra', region: 'europe-west1' },
  async () => {
    const today = todayAccra();
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    for (const colName of ['jobs', 'produce_listings', 'share_tokens']) {
      const snap = await db.collection(colName).limit(500).get();
      const rows = snap.docs.map((d) => ({
        id: d.id,
        status: String(d.data().status ?? (d.data().revoked ? 'revoked' : 'active')),
        expiresAtDate: d.data().expiresAtDate as string | undefined,
        expiresAtIso: d.data().expiresAt as string | undefined,
      }));
      const toExpire = collectExpiredRecordIds(rows, today, nowMs);
      if (toExpire.length === 0) continue;

      const batch = db.batch();
      for (const docId of toExpire) {
        batch.update(db.collection(colName).doc(docId), {
          status: 'expired',
          expiredByServerAt: nowIso,
        });
      }
      await batch.commit();
    }
  }
);

/** Synchronizes verified/suspended employer state onto child job documents (#09 JobBridge GH). */
export const syncEmployerVerificationToJobs = onDocumentUpdated(
  { document: 'employers/{employerId}', region: 'europe-west1' },
  async (event) => {
    const after = event.data?.after.data();
    const before = event.data?.before.data();
    if (!after || after.verificationStatus === before?.verificationStatus) return;

    const jobsSnap = await db
      .collection('jobs')
      .where('employerId', '==', event.params.employerId)
      .limit(200)
      .get();

    const batch = db.batch();
    for (const jobDoc of jobsSnap.docs) {
      const patch = computeEmployerJobSyncPatch(
        after.verificationStatus,
        String(jobDoc.data().status ?? 'draft')
      );
      batch.update(jobDoc.ref, {
        employerVerified: patch.employerVerified,
        ...(patch.nextJobStatus ? { status: patch.nextJobStatus } : {}),
        updatedAt: new Date().toISOString(),
      });
    }
    await batch.commit();
  }
);

/** Recomputes authoritative server ledger balance on append-only integer pesewa transactions. */
export const rollupLedgerBalance = onDocumentWritten(
  { document: 'ledgers/{ledgerId}/entries/{entryId}', region: 'europe-west1' },
  async (event) => {
    const entriesSnap = await db
      .collection('ledgers')
      .doc(event.params.ledgerId)
      .collection('entries')
      .limit(1000)
      .get();

    const entries = entriesSnap.docs.map((d) => d.data() as PesewaLedgerEntry);
    const rollup = computeServerLedgerRollup(entries);
    await db.collection('ledgers').doc(event.params.ledgerId).set(
      {
        ...rollup,
        reconciledAt: new Date().toISOString(),
      },
      { merge: true }
    );
  }
);

/** Privileged role assignment gated strictly to existing admins, writing immutable audit log. */
export const assignPrivilegedRole = onCall({ region: 'europe-west1' }, async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Sign-in required.');
  }
  const callerSnap = await db.collection('users').doc(request.auth.uid).get();
  const callerRole = callerSnap.data()?.role as string | undefined;

  const { targetUid, targetRole, reason } = (request.data ?? {}) as {
    targetUid?: string;
    targetRole?: string;
    reason?: string;
  };
  if (!targetUid || !targetRole) {
    throw new HttpsError('invalid-argument', 'targetUid and targetRole are required.');
  }

  try {
    assertPrivilegedRoleChangeAllowed({ callerRole, targetRole });
  } catch (err) {
    throw new HttpsError('permission-denied', err instanceof Error ? err.message : 'Forbidden');
  }

  const now = new Date().toISOString();
  await getAuth().setCustomUserClaims(targetUid, { role: targetRole });
  await db.collection('users').doc(targetUid).set({ role: targetRole, updatedAt: now }, { merge: true });
  await db.collection('audit_logs').add({
    actorUid: request.auth.uid,
    action: 'ASSIGN_PRIVILEGED_ROLE',
    targetId: targetUid,
    summary: `Assigned ${targetRole}: ${(reason ?? 'Admin grant').slice(0, 180)}`,
    createdAt: now,
  });
  return { ok: true, targetUid, targetRole };
});
