import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'demo-queuegh';
let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  const rules = readFileSync(resolve(__dirname, '../firestore.rules'), 'utf8');
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: '127.0.0.1',
      port: 8087,
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users', 'uid-ama'), {
      uid: 'uid-ama',
      displayName: 'Ama Serwaa',
      email: 'ama@queuegh.org',
      role: 'community_reporter',
      assignedInstitutionId: '',
      city: 'Accra',
      createdAt: '2026-01-01T08:00:00Z',
    });
    await setDoc(doc(db, 'users', 'uid-korlebu-op'), {
      uid: 'uid-korlebu-op',
      displayName: 'Nurse Kwame',
      email: 'op@kbth.gov.gh',
      role: 'institution_operator',
      assignedInstitutionId: 'inst-kbth',
      city: 'Accra',
      createdAt: '2026-01-01T08:00:00Z',
    });
    await setDoc(doc(db, 'favourites', 'uid-ama_loc-kbth'), {
      id: 'uid-ama_loc-kbth',
      uid: 'uid-ama',
      locationId: 'loc-kbth',
      createdAt: '2026-01-05T08:00:00Z',
    });
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe('QueueGH — Firestore Security Rules', () => {
  it('blocks unauthenticated writes to queue_reports and unauthenticated reads on private favourites', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anonDb, 'favourites', 'uid-ama_loc-kbth')));
    await assertFails(
      setDoc(doc(anonDb, 'queue_reports', 'anon_loc-kbth_999999'), {
        id: 'anon_loc-kbth_999999',
        locationId: 'loc-kbth',
        institutionId: 'inst-kbth',
        reporterUid: 'anon',
        reporterHandle: 'Anon',
        queueLevel: 'BUSY',
        observedWaitMinutes: 45,
        peopleAheadEstimate: 15,
        serviceDesk: 'OPD',
        isUnofficialCommunityReport: true,
        moderationStatus: 'ACTIVE',
        cooldownBucket: 999999,
        createdAt: '2026-11-03T10:00:00Z',
      }),
    );
  });

  it('blocks self-privilege escalation to admin or institution_operator', async () => {
    const attackerDb = testEnv.authenticatedContext('uid-attacker').firestore();
    await assertFails(
      setDoc(doc(attackerDb, 'users', 'uid-attacker'), {
        uid: 'uid-attacker',
        displayName: 'Attacker',
        email: 'att@queuegh.org',
        role: 'admin',
        assignedInstitutionId: '',
        city: 'Accra',
        createdAt: '2026-11-03T10:00:00Z',
      }),
    );
  });

  it('enforces unofficial community flag and 30-min deterministic bucket cooldown against duplicate spam', async () => {
    const amaDb = testEnv.authenticatedContext('uid-ama').firestore();
    const bucketId = 'uid-ama_loc-kbth_995500';

    await assertSucceeds(
      setDoc(doc(amaDb, 'queue_reports', bucketId), {
        id: bucketId,
        locationId: 'loc-kbth',
        institutionId: 'inst-kbth',
        reporterUid: 'uid-ama',
        reporterHandle: 'Ama S.',
        queueLevel: 'MODERATE',
        observedWaitMinutes: 35,
        peopleAheadEstimate: 12,
        serviceDesk: 'OPD',
        isUnofficialCommunityReport: true,
        moderationStatus: 'ACTIVE',
        cooldownBucket: 995500,
        createdAt: '2026-11-03T10:00:00Z',
      }),
    );

    // Second report in same 30-minute bucket (update attempt) is blocked for non-moderators
    await assertFails(
      updateDoc(doc(amaDb, 'queue_reports', bucketId), {
        observedWaitMinutes: 180,
      }),
    );

    // Mismatched reportId bypassing bucket naming is blocked
    await assertFails(
      setDoc(doc(amaDb, 'queue_reports', 'uid-ama_loc-kbth_bypass'), {
        id: 'uid-ama_loc-kbth_bypass',
        locationId: 'loc-kbth',
        institutionId: 'inst-kbth',
        reporterUid: 'uid-ama',
        reporterHandle: 'Ama S.',
        queueLevel: 'BUSY',
        observedWaitMinutes: 90,
        peopleAheadEstimate: 30,
        serviceDesk: 'OPD',
        isUnofficialCommunityReport: true,
        moderationStatus: 'ACTIVE',
        cooldownBucket: 995500,
        createdAt: '2026-11-03T10:05:00Z',
      }),
    );
  });

  it('blocks cross-user favourites access and cross-institution official_updates spoofing', async () => {
    const opDb = testEnv.authenticatedContext('uid-korlebu-op').firestore();
    const amaDb = testEnv.authenticatedContext('uid-ama').firestore();

    // Cross-user favourite read blocked
    await assertFails(getDoc(doc(opDb, 'favourites', 'uid-ama_loc-kbth')));

    // Ordinary reporter cannot publish official institution update
    await assertFails(
      setDoc(doc(amaDb, 'official_updates', 'off-fake'), {
        id: 'off-fake',
        locationId: 'loc-kbth',
        institutionId: 'inst-kbth',
        authorUid: 'uid-ama',
        authorTitle: 'Fake Desk',
        statusBanner: 'CLOSED',
        message: 'Closed',
        isOfficialInstitutionUpdate: true,
        activeUntil: '2026-12-01T18:00:00Z',
        createdAt: '2026-11-03T10:00:00Z',
      }),
    );

    // Verified Korle Bu operator succeeds for inst-kbth, but fails for inst-dvla
    await assertSucceeds(
      setDoc(doc(opDb, 'official_updates', 'off-kbth-valid'), {
        id: 'off-kbth-valid',
        locationId: 'loc-kbth',
        institutionId: 'inst-kbth',
        authorUid: 'uid-korlebu-op',
        authorTitle: 'OPD Supervisor',
        statusBanner: 'HIGH_DEMAND',
        message: 'Extra triage nurse on duty.',
        isOfficialInstitutionUpdate: true,
        activeUntil: '2026-12-01T18:00:00Z',
        createdAt: '2026-11-03T10:00:00Z',
      }),
    );

    await assertFails(
      setDoc(doc(opDb, 'official_updates', 'off-dvla-cross'), {
        id: 'off-dvla-cross',
        locationId: 'loc-dvla-37',
        institutionId: 'inst-dvla',
        authorUid: 'uid-korlebu-op',
        authorTitle: 'OPD Supervisor',
        statusBanner: 'NORMAL_OPERATIONS',
        message: 'Cross-tenant attempt',
        isOfficialInstitutionUpdate: true,
        activeUntil: '2026-12-01T18:00:00Z',
        createdAt: '2026-11-03T10:00:00Z',
      }),
    );
  });
});
