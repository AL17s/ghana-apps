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

const PROJECT_ID = 'demo-rentright-gh';
let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  const rules = readFileSync(
    resolve(__dirname, '../firestore.rules'),
    'utf8',
  );
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: '127.0.0.1',
      port: 8084,
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users', 'uid-landlord'), {
      uid: 'uid-landlord',
      displayName: 'Ekow Mensah',
      email: 'ekow@rentright.gh',
      role: 'landlord',
      city: 'Accra',
      createdAt: '2026-01-01T08:00:00Z',
    });
    await setDoc(doc(db, 'users', 'uid-tenant'), {
      uid: 'uid-tenant',
      displayName: 'Akosua Boateng',
      email: 'akosua@rentright.gh',
      role: 'tenant',
      city: 'Accra',
      createdAt: '2026-01-01T08:00:00Z',
    });
    await setDoc(doc(db, 'users', 'uid-manager'), {
      uid: 'uid-manager',
      displayName: 'Alhaji Sulemana Issah',
      email: 'sulemana@rentright.gh',
      role: 'property_manager',
      city: 'Tema',
      createdAt: '2026-01-01T08:00:00Z',
    });
    await setDoc(doc(db, 'users', 'uid-stranger'), {
      uid: 'uid-stranger',
      displayName: 'Efua Koomson',
      email: 'efua@rentright.gh',
      role: 'tenant',
      city: 'Kumasi',
      createdAt: '2026-01-01T08:00:00Z',
    });
    await setDoc(doc(db, 'users', 'uid-admin'), {
      uid: 'uid-admin',
      displayName: 'Kofi Admin',
      email: 'admin@rentright.gh',
      role: 'admin',
      city: 'Accra',
      createdAt: '2026-01-01T08:00:00Z',
    });

    await setDoc(doc(db, 'tenancies', 'ten-private-1'), {
      id: 'ten-private-1',
      propertyId: 'prop-1',
      propertyTitle: 'Cedar Court Flat B2',
      unitLabel: 'Flat B2',
      landlordUid: 'uid-landlord',
      landlordName: 'Ekow Mensah',
      tenantUid: 'uid-tenant',
      tenantName: 'Akosua Boateng',
      managerUid: 'uid-manager',
      managerName: 'Alhaji Sulemana Issah',
      startDate: '2026-06-01',
      agreedMonthlyRentPesewas: 280_000,
      advanceMonthsAgreed: 6,
      securityDepositPesewas: 280_000,
      keyTermsSummary: 'Separate ECG prepaid meter',
      status: 'ACTIVE',
      createdAt: '2026-05-25T10:00:00Z',
    });

    await setDoc(doc(db, 'rent_payments', 'pay-private-1'), {
      id: 'pay-private-1',
      tenancyId: 'ten-private-1',
      landlordUid: 'uid-landlord',
      tenantUid: 'uid-tenant',
      managerUid: 'uid-manager',
      amountPesewas: 1_680_000,
      paymentDate: '2026-05-28',
      channel: 'BANK_TRANSFER',
      receiptReference: 'GCB-8841',
      recordedByUid: 'uid-landlord',
      verifiedByCounterparty: false,
      note: 'Initial 6-month advance',
      createdAt: '2026-05-28T10:00:00Z',
    });
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe('RentRight GH — Firestore Security Rules', () => {
  it('blocks unauthenticated reads and writes on private tenancies and payments', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anonDb, 'tenancies', 'ten-private-1')));
    await assertFails(getDoc(doc(anonDb, 'rent_payments', 'pay-private-1')));
  });

  it('blocks self-privilege escalation to admin on users/{uid}', async () => {
    const attackerDb = testEnv.authenticatedContext('uid-new-attacker').firestore();
    await assertFails(
      setDoc(doc(attackerDb, 'users', 'uid-new-attacker'), {
        uid: 'uid-new-attacker',
        displayName: 'Attacker',
        email: 'attacker@rentright.gh',
        role: 'admin',
        city: 'Accra',
        createdAt: '2026-10-01T10:00:00Z',
      }),
    );
  });

  it('blocks BOTH unrelated users AND platform admins from reading private tenancies and payments', async () => {
    const strangerDb = testEnv.authenticatedContext('uid-stranger').firestore();
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();

    await assertFails(getDoc(doc(strangerDb, 'tenancies', 'ten-private-1')));
    await assertFails(getDoc(doc(strangerDb, 'rent_payments', 'pay-private-1')));

    await assertFails(getDoc(doc(adminDb, 'tenancies', 'ten-private-1')));
    await assertFails(getDoc(doc(adminDb, 'rent_payments', 'pay-private-1')));
  });

  it('allows landlord, tenant, and assigned property manager to read tenancy and append valid integer-pesewa payment', async () => {
    const landlordDb = testEnv.authenticatedContext('uid-landlord').firestore();
    const tenantDb = testEnv.authenticatedContext('uid-tenant').firestore();
    const managerDb = testEnv.authenticatedContext('uid-manager').firestore();

    await assertSucceeds(getDoc(doc(landlordDb, 'tenancies', 'ten-private-1')));
    await assertSucceeds(getDoc(doc(tenantDb, 'tenancies', 'ten-private-1')));
    await assertSucceeds(getDoc(doc(managerDb, 'tenancies', 'ten-private-1')));

    await assertSucceeds(
      setDoc(doc(tenantDb, 'rent_payments', 'pay-private-2'), {
        id: 'pay-private-2',
        tenancyId: 'ten-private-1',
        landlordUid: 'uid-landlord',
        tenantUid: 'uid-tenant',
        managerUid: 'uid-manager',
        amountPesewas: 280_000,
        paymentDate: '2026-10-15',
        channel: 'MOMO',
        receiptReference: 'MTN-MOMO-9991',
        recordedByUid: 'uid-tenant',
        verifiedByCounterparty: false,
        note: '1 month renewal',
        createdAt: '2026-10-15T12:00:00Z',
      }),
    );
  });

  it('allows counterparty verification update on rent_payments while blocking amountPesewas tampering', async () => {
    const tenantDb = testEnv.authenticatedContext('uid-tenant').firestore();
    await assertSucceeds(
      updateDoc(doc(tenantDb, 'rent_payments', 'pay-private-1'), {
        verifiedByCounterparty: true,
      }),
    );

    await assertFails(
      updateDoc(doc(tenantDb, 'rent_payments', 'pay-private-1'), {
        amountPesewas: 100,
      }),
    );
  });
});
