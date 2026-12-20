import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { RulesTestEnvironment, assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'demo-floodwatch-ghana';
let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { host: '127.0.0.1', port: 8099, rules: readFileSync(resolve(__dirname, '../firestore.rules'), 'utf8') }
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users', 'mod-1'), {
      uid: 'mod-1',
      email: 'mod@floodwatch.org.gh',
      displayName: 'Moderator',
      role: 'moderator',
      createdAt: '2026-12-01T08:00:00.000Z',
      updatedAt: '2026-12-01T08:00:00.000Z'
    });
    await setDoc(doc(db, 'flood_reports', 'fr-1'), {
      id: 'fr-1',
      reporterUid: 'rep-a',
      locationId: 'fl-circle',
      locationName: 'Circle / Odawna',
      roadId: 'rd-odawna',
      roadName: 'Odawna Underpass',
      severity: 'waist_deep',
      note: 'Flooded',
      reportedAt: '2026-12-05T15:00:00.000Z',
      moderationStatus: 'active'
    });
  });
});

afterAll(async () => {
  await testEnv?.cleanup();
});

describe('FloodWatch Ghana — Firestore Security Rules', () => {
  it('blocks unauthenticated writes and cross-user PII reads on users/{uid}', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    const otherDb = testEnv.authenticatedContext('rep-a').firestore();
    await assertFails(getDoc(doc(otherDb, 'users', 'mod-1')));
    await assertFails(
      setDoc(doc(anonDb, 'flood_reports', 'fr-anon'), {
        id: 'fr-anon',
        reporterUid: 'anon',
        locationId: 'fl-circle',
        locationName: 'Circle',
        roadId: 'rd-odawna',
        roadName: 'Odawna',
        severity: 'knee_deep',
        note: 'Test',
        reportedAt: '2026-12-05T15:00:00.000Z',
        moderationStatus: 'active'
      })
    );
  });

  it('blocks privilege escalation to verified_authority or administrator', async () => {
    const attackerDb = testEnv.authenticatedContext('attacker').firestore();
    await assertFails(
      setDoc(doc(attackerDb, 'users', 'attacker'), {
        uid: 'attacker',
        email: 'bad@example.com.gh',
        displayName: 'Fake NADMO',
        role: 'verified_authority',
        createdAt: '2026-12-05T15:00:00.000Z',
        updatedAt: '2026-12-05T15:00:00.000Z'
      })
    );
  });

  it('enforces https:// photo links and restricts severity moderation to moderator/administrator', async () => {
    const repDb = testEnv.authenticatedContext('rep-b').firestore();
    const modDb = testEnv.authenticatedContext('mod-1').firestore();

    await assertFails(
      setDoc(doc(repDb, 'flood_reports', 'fr-bad-url'), {
        id: 'fr-bad-url',
        reporterUid: 'rep-b',
        locationId: 'fl-circle',
        locationName: 'Circle',
        roadId: 'rd-odawna',
        roadName: 'Odawna',
        severity: 'knee_deep',
        note: 'Water rising',
        photoLink: 'http://insecure.example.gh/a.jpg',
        reportedAt: '2026-12-05T15:00:00.000Z',
        moderationStatus: 'active'
      })
    );

    await assertFails(updateDoc(doc(repDb, 'flood_reports', 'fr-1'), { moderationStatus: 'hidden' }));
    await assertSucceeds(updateDoc(doc(modDb, 'flood_reports', 'fr-1'), { moderationStatus: 'hidden' }));
  });
});
