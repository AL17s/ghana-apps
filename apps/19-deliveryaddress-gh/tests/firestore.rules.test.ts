import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { RulesTestEnvironment, assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, setDoc, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'demo-deliveryaddress-gh';
let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { host: '127.0.0.1', port: 8100, rules: readFileSync(resolve(__dirname, '../firestore.rules'), 'utf8') }
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'addresses', 'addr-home'), {
      id: 'addr-home',
      ownerUid: 'owner-1',
      label: 'Home East Legon',
      ghanaPostGps: 'GA-183-8164',
      area: 'East Legon',
      city: 'Accra',
      region: 'Greater Accra',
      lat: 5.6428,
      lng: -0.1456,
      landmark: 'Melcom',
      buildingDescription: 'Green gate',
      deliveryInstructions: 'Press bell',
      updatedAt: '2026-12-01T08:00:00.000Z'
    });
    await setDoc(doc(db, 'addresses', 'addr-other'), {
      id: 'addr-other',
      ownerUid: 'owner-1',
      label: 'Mum House',
      ghanaPostGps: 'GA-222-1111',
      area: 'Osu',
      city: 'Accra',
      region: 'Greater Accra',
      lat: 5.55,
      lng: -0.18,
      landmark: 'Oxford St',
      buildingDescription: 'White gate',
      deliveryInstructions: 'Call first',
      updatedAt: '2026-12-01T08:00:00.000Z'
    });
    await setDoc(doc(db, 'shared_addresses', 'tok-unguesable-9f4a8c2e1b7d6034'), {
      token: 'tok-unguesable-9f4a8c2e1b7d6034',
      label: 'Home East Legon',
      area: 'East Legon',
      city: 'Accra',
      ghanaPostGps: 'GA-183-8164',
      expiresAt: '2026-12-31T23:59:59.000Z',
      revoked: false,
      createdAt: '2026-12-05T10:00:00.000Z'
    });
    await setDoc(doc(db, 'share_tokens', 'tok-unguesable-9f4a8c2e1b7d6034'), {
      token: 'tok-unguesable-9f4a8c2e1b7d6034',
      ownerUid: 'owner-1',
      addressId: 'addr-home',
      addressLabel: 'Home East Legon',
      expiresAt: '2026-12-31T23:59:59.000Z',
      revoked: false,
      createdAt: '2026-12-05T10:00:00.000Z'
    });
  });
});

afterAll(async () => {
  await testEnv?.cleanup();
});

describe('DeliveryAddress GH — Firestore Security Rules', () => {
  it('allows single-doc get of shared_addresses/{token} by courier while blocking collection list and blocking reads of private addresses', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();

    // Courier with unguessable token can read ONLY that single snapshot doc
    await assertSucceeds(getDoc(doc(anonDb, 'shared_addresses', 'tok-unguesable-9f4a8c2e1b7d6034')));
    // Listing shared_addresses is strictly blocked
    await assertFails(getDocs(collection(anonDb, 'shared_addresses')));
    // Reading private saved addresses is blocked
    await assertFails(getDoc(doc(anonDb, 'addresses', 'addr-home')));
    await assertFails(getDoc(doc(anonDb, 'addresses', 'addr-other')));
  });

  it('blocks privilege escalation on users/{uid} and cross-user address edits or revokes', async () => {
    const attackerDb = testEnv.authenticatedContext('user-2').firestore();
    await assertFails(
      setDoc(doc(attackerDb, 'users', 'user-2'), {
        uid: 'user-2',
        email: 'bad@example.com.gh',
        displayName: 'Fake Admin',
        role: 'administrator',
        createdAt: '2026-12-05T10:00:00.000Z',
        updatedAt: '2026-12-05T10:00:00.000Z'
      })
    );
    await assertFails(
      updateDoc(doc(attackerDb, 'addresses', 'addr-home'), { landmark: 'Hijacked' })
    );
    await assertFails(
      updateDoc(doc(attackerDb, 'share_tokens', 'tok-unguesable-9f4a8c2e1b7d6034'), { revoked: true })
    );
  });
});
