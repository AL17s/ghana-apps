import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  const rulesPath = path.resolve(__dirname, '../firestore.rules');
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-creditbook-gh',
    firestore: {
      rules: readFileSync(rulesPath, 'utf8'),
    },
  });
});

afterAll(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  await testEnv.clearFirestore();

  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    // Business A (Madina)
    await setDoc(doc(db, 'users', 'owner_a'), {
      uid: 'owner_a',
      fullName: 'Abena Boateng',
      email: 'abena@madina.gh',
      platformRole: 'user',
      activeBusinessId: 'biz_a',
      createdAt: '2026-10-01T08:00:00.000Z',
    });
    await setDoc(doc(db, 'businesses', 'biz_a'), {
      id: 'biz_a',
      ownerUid: 'owner_a',
      name: 'Abena Provision Store',
      category: 'Provision Shop',
      location: 'Madina, Accra',
      phone: '0244512890',
      defaultDueDays: 14,
      status: 'active',
      createdAt: '2026-10-01T08:00:00.000Z',
      updatedAt: '2026-10-01T08:00:00.000Z',
    });
    await setDoc(doc(db, 'business_members', 'biz_a_owner_a'), {
      id: 'biz_a_owner_a',
      businessId: 'biz_a',
      uid: 'owner_a',
      memberName: 'Abena Boateng',
      memberEmail: 'abena@madina.gh',
      role: 'owner',
      active: true,
      addedByUid: 'owner_a',
      createdAt: '2026-10-01T08:00:00.000Z',
    });
    await setDoc(doc(db, 'customers', 'cust_a1'), {
      id: 'cust_a1',
      businessId: 'biz_a',
      fullName: 'Kofi Asante',
      phone: '0207991122',
      landmarkOrArea: 'Adenta',
      creditLimitPesewas: 80000,
      status: 'active',
      createdByUid: 'owner_a',
      createdAt: '2026-10-01T09:00:00.000Z',
      updatedAt: '2026-10-01T09:00:00.000Z',
    });
    await setDoc(doc(db, 'credit_transactions', 'ctx_a1'), {
      id: 'ctx_a1',
      businessId: 'biz_a',
      customerId: 'cust_a1',
      entryType: 'CREDIT',
      amountPesewas: 25000,
      itemsSummary: '1 bag rice',
      dueDate: '2026-10-15',
      reversesEntryId: null,
      reversalReason: null,
      recordedByUid: 'owner_a',
      recordedByName: 'Abena Boateng',
      businessDate: '2026-10-01',
      createdAt: '2026-10-01T09:05:00.000Z',
    });

    // Business B (Kumasi)
    await setDoc(doc(db, 'users', 'owner_b'), {
      uid: 'owner_b',
      fullName: 'Kwame Osei',
      email: 'kwame@adum.gh',
      platformRole: 'user',
      activeBusinessId: 'biz_b',
      createdAt: '2026-10-01T08:00:00.000Z',
    });
    await setDoc(doc(db, 'businesses', 'biz_b'), {
      id: 'biz_b',
      ownerUid: 'owner_b',
      name: 'Adum Auto Parts',
      category: 'Spare Parts',
      location: 'Adum, Kumasi',
      phone: '0544112233',
      defaultDueDays: 7,
      status: 'active',
      createdAt: '2026-10-01T08:00:00.000Z',
      updatedAt: '2026-10-01T08:00:00.000Z',
    });
    await setDoc(doc(db, 'business_members', 'biz_b_owner_b'), {
      id: 'biz_b_owner_b',
      businessId: 'biz_b',
      uid: 'owner_b',
      memberName: 'Kwame Osei',
      memberEmail: 'kwame@adum.gh',
      role: 'owner',
      active: true,
      addedByUid: 'owner_b',
      createdAt: '2026-10-01T08:00:00.000Z',
    });

    // Platform Admin
    await setDoc(doc(db, 'users', 'plat_admin'), {
      uid: 'plat_admin',
      fullName: 'Nii Armah',
      email: 'admin@creditbookgh.org',
      platformRole: 'admin',
      activeBusinessId: null,
      createdAt: '2026-10-01T07:00:00.000Z',
    });
    await setDoc(doc(db, 'support_tickets', 'tkt_1'), {
      id: 'tkt_1',
      createdByUid: 'owner_a',
      businessName: 'Abena Provision Store',
      subject: 'Help with staff access',
      message: 'Need guidance adding staff email',
      status: 'open',
      resolutionNote: '',
      createdAt: '2026-10-20T10:00:00.000Z',
      updatedAt: '2026-10-20T10:00:00.000Z',
    });
  });
});

describe('CreditBook GH — Firestore Security Rules', () => {
  it('blocks unauthorised unauthenticated reads and writes', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anonDb, 'customers', 'cust_a1')));
    await assertFails(
      setDoc(doc(anonDb, 'payments', 'pay_hack'), {
        id: 'pay_hack',
        businessId: 'biz_a',
        customerId: 'cust_a1',
        entryType: 'PAYMENT',
        amountPesewas: 10000,
        method: 'CASH',
        referenceNote: '',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: 'anon',
        recordedByName: 'Anon',
        businessDate: '2026-10-29',
        createdAt: '2026-10-29T10:00:00.000Z',
      })
    );
  });

  it('blocks privilege escalation on user profile creation and updates', async () => {
    const attackerDb = testEnv.authenticatedContext('attacker_1').firestore();
    // Self-assigning platformRole: 'admin' on create must fail
    await assertFails(
      setDoc(doc(attackerDb, 'users', 'attacker_1'), {
        uid: 'attacker_1',
        fullName: 'Attacker',
        email: 'attacker@gh.com',
        platformRole: 'admin',
        activeBusinessId: null,
        createdAt: '2026-10-29T10:00:00.000Z',
      })
    );

    // Self-escalating existing 'user' to 'admin' on update must fail
    const ownerADb = testEnv.authenticatedContext('owner_a').firestore();
    await assertFails(
      updateDoc(doc(ownerADb, 'users', 'owner_a'), {
        platformRole: 'admin',
      })
    );
  });

  it('blocks cross-tenant business reads and writes between Business B and Business A', async () => {
    const ownerBDb = testEnv.authenticatedContext('owner_b').firestore();
    // Owner B cannot read Business A customer or credit transaction
    await assertFails(getDoc(doc(ownerBDb, 'customers', 'cust_a1')));
    await assertFails(getDoc(doc(ownerBDb, 'credit_transactions', 'ctx_a1')));

    // Owner B cannot append credit into Business A
    await assertFails(
      setDoc(doc(ownerBDb, 'credit_transactions', 'ctx_cross'), {
        id: 'ctx_cross',
        businessId: 'biz_a',
        customerId: 'cust_a1',
        entryType: 'CREDIT',
        amountPesewas: 50000,
        itemsSummary: 'Fake debt injection',
        dueDate: '2026-11-10',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: 'owner_b',
        recordedByName: 'Kwame',
        businessDate: '2026-10-29',
        createdAt: '2026-10-29T10:00:00.000Z',
      })
    );
  });

  it('enforces append-only ledger: blocks updates and deletes even by the business owner, while allowing valid reversing entries', async () => {
    const ownerADb = testEnv.authenticatedContext('owner_a').firestore();

    // Editing or deleting existing credit entry must fail
    await assertFails(
      updateDoc(doc(ownerADb, 'credit_transactions', 'ctx_a1'), {
        amountPesewas: 100,
      })
    );
    await assertFails(deleteDoc(doc(ownerADb, 'credit_transactions', 'ctx_a1')));

    // Appending a valid reversing entry succeeds
    await assertSucceeds(
      setDoc(doc(ownerADb, 'credit_transactions', 'ctx_rev_1'), {
        id: 'ctx_rev_1',
        businessId: 'biz_a',
        customerId: 'cust_a1',
        entryType: 'CREDIT_REVERSAL',
        amountPesewas: 25000,
        itemsSummary: '1 bag rice',
        dueDate: '2026-10-15',
        reversesEntryId: 'ctx_a1',
        reversalReason: 'Customer returned unopened bag',
        recordedByUid: 'owner_a',
        recordedByName: 'Abena Boateng',
        businessDate: '2026-10-29',
        createdAt: '2026-10-29T11:00:00.000Z',
      })
    );
  });

  it('keeps private business ledgers isolated from platform admin while allowing support moderation', async () => {
    const adminDb = testEnv.authenticatedContext('plat_admin').firestore();
    await assertFails(getDoc(doc(adminDb, 'customers', 'cust_a1')));
    await assertFails(getDoc(doc(adminDb, 'credit_transactions', 'ctx_a1')));
    await assertSucceeds(getDoc(doc(adminDb, 'support_tickets', 'tkt_1')));
    await assertSucceeds(
      updateDoc(doc(adminDb, 'support_tickets', 'tkt_1'), {
        status: 'resolved',
        resolutionNote: 'Guided owner on staff invite flow',
        updatedAt: '2026-10-29T11:30:00.000Z',
      })
    );
  });
});
