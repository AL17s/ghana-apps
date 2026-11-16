import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  RulesTestEnvironment,
  assertFails,
  assertSucceeds,
  initializeTestEnvironment
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'demo-pricecheck-gh';
let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  const rulesPath = resolve(__dirname, '../firestore.rules');
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      host: '127.0.0.1',
      port: 8093,
      rules: readFileSync(rulesPath, 'utf8')
    }
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

afterAll(async () => {
  await testEnv?.cleanup();
});

describe('PriceCheck GH — Firestore Security Rules', () => {
  it('blocks unauthenticated price submissions and protects user profile PII from cross-user reads', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', 'user-1'), {
        uid: 'user-1',
        email: 'abena@example.com.gh',
        displayName: 'Abena',
        role: 'contributor',
        city: 'Accra',
        createdAt: '2026-11-01T10:00:00.000Z',
        updatedAt: '2026-11-01T10:00:00.000Z'
      });
    });

    const anonDb = testEnv.unauthenticatedContext().firestore();
    const otherDb = testEnv.authenticatedContext('user-2').firestore();

    await assertFails(getDoc(doc(otherDb, 'users', 'user-1')));
    await assertFails(
      setDoc(doc(anonDb, 'prices', 'pr-anon'), {
        id: 'pr-anon',
        productId: 'prod-1',
        variantId: 'var-1',
        locationId: 'loc-1',
        locationName: 'Makola',
        submitterUid: 'anon',
        submitterRole: 'contributor',
        sourceType: 'community',
        pricePesewas: 5_000,
        observedDate: '2026-11-03',
        observedAt: '2026-11-03T10:00:00.000Z',
        status: 'active'
      })
    );
  });

  it('blocks privilege escalation to moderator or administrator on users/{uid}', async () => {
    const attackerDb = testEnv.authenticatedContext('u-escalate').firestore();
    await assertFails(
      setDoc(doc(attackerDb, 'users', 'u-escalate'), {
        uid: 'u-escalate',
        email: 'bad@example.com.gh',
        displayName: 'Bad Actor',
        role: 'administrator',
        city: 'Accra',
        createdAt: '2026-11-01T10:00:00.000Z',
        updatedAt: '2026-11-01T10:00:00.000Z'
      })
    );
  });

  it('blocks contributors and unverified merchants from spoofing verified_merchant sourceType on prices', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'merchants', 'merch-pending'), {
        id: 'merch-pending',
        ownerUid: 'u-merch-pending',
        businessName: 'Pending Store',
        city: 'Accra',
        phone: '0244112233',
        verificationStatus: 'pending',
        updatedAt: '2026-11-01T10:00:00.000Z'
      });
      await setDoc(doc(db, 'merchants', 'merch-verified'), {
        id: 'merch-verified',
        ownerUid: 'u-merch-ver',
        businessName: 'Verified Adum Store',
        city: 'Kumasi',
        phone: '0244998877',
        verificationStatus: 'verified',
        updatedAt: '2026-11-01T10:00:00.000Z'
      });
    });

    const pendingMerchDb = testEnv.authenticatedContext('u-merch-pending').firestore();
    const verifiedMerchDb = testEnv.authenticatedContext('u-merch-ver').firestore();

    await assertFails(
      setDoc(doc(pendingMerchDb, 'prices', 'pr-spoof'), {
        id: 'pr-spoof',
        productId: 'prod-1',
        variantId: 'var-1',
        locationId: 'loc-1',
        locationName: 'Makola',
        merchantId: 'merch-pending',
        submitterUid: 'u-merch-pending',
        submitterRole: 'merchant',
        sourceType: 'verified_merchant',
        pricePesewas: 12_500,
        observedDate: '2026-11-03',
        observedAt: '2026-11-03T10:00:00.000Z',
        status: 'active'
      })
    );

    await assertSucceeds(
      setDoc(doc(verifiedMerchDb, 'prices', 'pr-real-ver'), {
        id: 'pr-real-ver',
        productId: 'prod-1',
        variantId: 'var-1',
        locationId: 'loc-kejetia',
        locationName: 'Kejetia',
        merchantId: 'merch-verified',
        submitterUid: 'u-merch-ver',
        submitterRole: 'merchant',
        sourceType: 'verified_merchant',
        pricePesewas: 12_500,
        observedDate: '2026-11-03',
        observedAt: '2026-11-03T10:00:00.000Z',
        status: 'active'
      })
    );
  });

  it('enforces cross-merchant shop isolation on shops/{shopId}', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'merchants', 'merch-a'), {
        id: 'merch-a',
        ownerUid: 'owner-a',
        businessName: 'Shop A',
        city: 'Accra',
        phone: '0244000001',
        verificationStatus: 'verified',
        updatedAt: '2026-11-01T10:00:00.000Z'
      });
      await setDoc(doc(db, 'shops', 'shop-a1'), {
        id: 'shop-a1',
        merchantId: 'merch-a',
        shopName: 'Makola Stall #12',
        locationId: 'loc-makola',
        landmark: 'Near Rawlings Park',
        updatedAt: '2026-11-01T10:00:00.000Z'
      });
    });

    const ownerBDb = testEnv.authenticatedContext('owner-b').firestore();
    await assertFails(
      updateDoc(doc(ownerBDb, 'shops', 'shop-a1'), {
        landmark: 'Hijacked landmark',
        updatedAt: '2026-11-03T10:00:00.000Z'
      })
    );
  });
});
