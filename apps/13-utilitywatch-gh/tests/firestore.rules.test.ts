import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { RulesTestEnvironment, assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'demo-utilitywatch-gh';
let testEnv: RulesTestEnvironment;

const T = '2026-11-16T10:00:00.000Z';
const user = (uid: string, role: string) => ({
  uid,
  email: `${uid}@example.com.gh`,
  displayName: uid,
  role,
  createdAt: T,
  updatedAt: T
});
const report = (id: string, reporterUid: string) => ({
  id,
  reporterUid,
  utilityType: 'electricity',
  kind: 'outage',
  locationId: 'loc-madina',
  areaName: 'Madina Zongo Junction',
  cellId: '567:-17',
  note: 'Lights off on our street.',
  reportedAt: T,
  status: 'active'
});
const update = (id: string, submittedByUid: string, verificationStatus: string) => ({
  id,
  providerId: 'prov-ecg',
  providerName: 'Electricity Company of Ghana (ECG)',
  utilityType: 'electricity',
  kind: 'fault_acknowledged',
  areaName: 'Madina',
  cellIds: ['567:-17'],
  message: 'Feeder fault acknowledged, crew dispatched.',
  submittedByUid,
  verificationStatus,
  publishedAt: T,
  updatedAt: T
});

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { host: '127.0.0.1', port: 8096, rules: readFileSync(resolve(__dirname, '../firestore.rules'), 'utf8') }
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users', 'rep-a'), user('rep-a', 'community_reporter'));
    await setDoc(doc(db, 'users', 'rep-b'), user('rep-b', 'community_reporter'));
    await setDoc(doc(db, 'users', 'prov-1'), user('prov-1', 'provider'));
    await setDoc(doc(db, 'users', 'mod-1'), user('mod-1', 'moderator'));
    await setDoc(doc(db, 'utility_reports', 'rep-b_electricity_567:-17_100'), report('rep-b_electricity_567:-17_100', 'rep-b'));
    await setDoc(doc(db, 'official_updates', 'upd-pending'), update('upd-pending', 'prov-1', 'pending'));
  });
});

afterAll(async () => {
  await testEnv?.cleanup();
});

describe('UtilityWatch GH — Firestore Security Rules', () => {
  it('blocks unauthenticated report writes but allows public reads of active reports', async () => {
    const anon = testEnv.unauthenticatedContext().firestore();
    await assertFails(setDoc(doc(anon, 'utility_reports', 'anon_electricity_567:-17_1'), report('anon_electricity_567:-17_1', 'anon')));
    await assertSucceeds(getDoc(doc(anon, 'utility_reports', 'rep-b_electricity_567:-17_100')));
  });

  it('lets a signed-in reporter create their own report with the deterministic id, not someone else’s', async () => {
    const db = testEnv.authenticatedContext('rep-a').firestore();
    await assertSucceeds(setDoc(doc(db, 'utility_reports', 'rep-a_electricity_567:-17_101'), report('rep-a_electricity_567:-17_101', 'rep-a')));
    await assertFails(setDoc(doc(db, 'utility_reports', 'rep-b_electricity_567:-17_102'), report('rep-b_electricity_567:-17_102', 'rep-b')));
  });

  it('blocks reading another user profile (unauthorised read)', async () => {
    const db = testEnv.authenticatedContext('rep-a').firestore();
    await assertFails(getDoc(doc(db, 'users', 'rep-b')));
    await assertSucceeds(getDoc(doc(db, 'users', 'rep-a')));
  });

  it('blocks self-assigning moderator at sign-up (privilege escalation)', async () => {
    const db = testEnv.authenticatedContext('new-user').firestore();
    await assertFails(setDoc(doc(db, 'users', 'new-user'), user('new-user', 'moderator')));
    await assertSucceeds(setDoc(doc(db, 'users', 'new-user'), user('new-user', 'community_reporter')));
  });

  it('stops a provider publishing as verified and stops non-staff verifying updates', async () => {
    const prov = testEnv.authenticatedContext('prov-1').firestore();
    await assertFails(setDoc(doc(prov, 'official_updates', 'upd-self-verified'), update('upd-self-verified', 'prov-1', 'verified')));
    await assertSucceeds(setDoc(doc(prov, 'official_updates', 'upd-new'), update('upd-new', 'prov-1', 'pending')));
    await assertFails(updateDoc(doc(prov, 'official_updates', 'upd-pending'), { verificationStatus: 'verified', updatedAt: T }));
    const reporter = testEnv.authenticatedContext('rep-a').firestore();
    await assertFails(setDoc(doc(reporter, 'official_updates', 'upd-fake'), update('upd-fake', 'rep-a', 'pending')));
    const mod = testEnv.authenticatedContext('mod-1').firestore();
    await assertSucceeds(updateDoc(doc(mod, 'official_updates', 'upd-pending'), { verificationStatus: 'verified', verifiedByUid: 'mod-1', updatedAt: T }));
  });

  it('stops reporters editing others’ reports; staff can hide them', async () => {
    const other = testEnv.authenticatedContext('rep-a').firestore();
    await assertFails(updateDoc(doc(other, 'utility_reports', 'rep-b_electricity_567:-17_100'), { status: 'hidden' }));
    const mod = testEnv.authenticatedContext('mod-1').firestore();
    await assertSucceeds(updateDoc(doc(mod, 'utility_reports', 'rep-b_electricity_567:-17_100'), { status: 'hidden' }));
  });
});
