import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'demo-medfind-ghana';
let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  const rules = readFileSync(resolve(__dirname, '../firestore.rules'), 'utf8');
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: '127.0.0.1',
      port: 8089,
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users', 'uid-adwoa'), {
      uid: 'uid-adwoa',
      displayName: 'Adwoa Mensima',
      email: 'adwoa@medfind.gh',
      role: 'public_user',
      city: 'Accra',
      createdAt: '2026-01-01T08:00:00Z',
    });
    await setDoc(doc(db, 'users', 'uid-ernest-op'), {
      uid: 'uid-ernest-op',
      displayName: 'Pharm Kojo',
      email: 'kojo@ernest.gh',
      role: 'pharmacy_operator',
      city: 'Accra',
      createdAt: '2026-01-01T08:00:00Z',
    });
    await setDoc(doc(db, 'pharmacy_users', 'uid-ernest-op_pharm-ernest'), {
      id: 'uid-ernest-op_pharm-ernest',
      uid: 'uid-ernest-op',
      pharmacyId: 'pharm-ernest',
      staffTitle: 'Superintendent Pharmacist',
      isActive: true,
      assignedAt: '2026-01-01T08:00:00Z',
    });
    await setDoc(doc(db, 'saved_medicines', 'uid-adwoa_med-amlodipine'), {
      id: 'uid-adwoa_med-amlodipine',
      uid: 'uid-adwoa',
      medicineId: 'med-amlodipine',
      createdAt: '2026-10-01T08:00:00Z',
    });
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe('MedFind Ghana — Firestore Security Rules', () => {
  it('blocks unauthenticated reads on private saved_medicines and unauthenticated writes on inventory', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anonDb, 'saved_medicines', 'uid-adwoa_med-amlodipine')));
    await assertFails(
      setDoc(doc(anonDb, 'inventory', 'pharm-ernest_med-amlodipine'), {
        id: 'pharm-ernest_med-amlodipine',
        pharmacyId: 'pharm-ernest',
        medicineId: 'med-amlodipine',
        reportedStatus: 'IN_STOCK',
        packUnitLabel: '28-tab pack',
        updatedByUid: 'anon',
        lastReportedAt: '2026-11-03T10:00:00Z',
      }),
    );
  });

  it('blocks self-privilege escalation to pharmacy_operator or admin', async () => {
    const attackerDb = testEnv.authenticatedContext('uid-attacker').firestore();
    await assertFails(
      setDoc(doc(attackerDb, 'users', 'uid-attacker'), {
        uid: 'uid-attacker',
        displayName: 'Attacker',
        email: 'att@medfind.gh',
        role: 'pharmacy_operator',
        city: 'Accra',
        createdAt: '2026-11-03T10:00:00Z',
      }),
    );
  });

  it('blocks pharmacy operator from reading patient saved_medicines or updating rival pharmacy stock', async () => {
    const opDb = testEnv.authenticatedContext('uid-ernest-op').firestore();

    // Health privacy: operator cannot read Adwoa's saved medicine
    await assertFails(getDoc(doc(opDb, 'saved_medicines', 'uid-adwoa_med-amlodipine')));

    // Cross-pharmacy write onto pharm-kama blocked
    await assertFails(
      setDoc(doc(opDb, 'inventory', 'pharm-kama_med-amlodipine'), {
        id: 'pharm-kama_med-amlodipine',
        pharmacyId: 'pharm-kama',
        medicineId: 'med-amlodipine',
        reportedStatus: 'OUT_OF_STOCK',
        packUnitLabel: '28-tab pack',
        updatedByUid: 'uid-ernest-op',
        lastReportedAt: '2026-11-03T10:00:00Z',
      }),
    );
  });

  it('allows authorized pharmacy operator to update own inventory and dated integer-pesewa price', async () => {
    const opDb = testEnv.authenticatedContext('uid-ernest-op').firestore();

    await assertSucceeds(
      setDoc(doc(opDb, 'inventory', 'pharm-ernest_med-amlodipine'), {
        id: 'pharm-ernest_med-amlodipine',
        pharmacyId: 'pharm-ernest',
        medicineId: 'med-amlodipine',
        reportedStatus: 'IN_STOCK',
        packUnitLabel: '28-tab pack',
        updatedByUid: 'uid-ernest-op',
        lastReportedAt: '2026-11-03T10:00:00Z',
      }),
    );

    await assertSucceeds(
      setDoc(doc(opDb, 'prices', 'pharm-ernest_med-amlodipine'), {
        id: 'pharm-ernest_med-amlodipine',
        pharmacyId: 'pharm-ernest',
        medicineId: 'med-amlodipine',
        indicativePricePesewas: 3_200,
        priceDate: '2026-11-03',
        packUnitLabel: '28-tab pack',
        updatedByUid: 'uid-ernest-op',
        updatedAt: '2026-11-03T10:00:00Z',
      }),
    );
  });
});
