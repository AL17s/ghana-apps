import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { RulesTestEnvironment, assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'demo-chopmoney';
let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { host: '127.0.0.1', port: 8098, rules: readFileSync(resolve(__dirname, '../firestore.rules'), 'utf8') }
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'households', 'hh-a'), {
      id: 'hh-a',
      name: 'Addo Family',
      ownerUid: 'owner-a',
      city: 'Accra',
      currency: 'GHS',
      createdAt: '2026-12-01T08:00:00.000Z',
      updatedAt: '2026-12-01T08:00:00.000Z'
    });
    await setDoc(doc(db, 'household_members', 'hh-a_owner-a'), {
      id: 'hh-a_owner-a',
      householdId: 'hh-a',
      uid: 'owner-a',
      displayName: 'Ama Addo',
      memberRole: 'owner',
      canViewBills: true,
      canViewIncomeAndSavings: true,
      canViewMonthlyReport: true,
      canAddExpense: true,
      active: true,
      updatedAt: '2026-12-01T08:00:00.000Z'
    });
    await setDoc(doc(db, 'household_members', 'hh-a_mem-restricted'), {
      id: 'hh-a_mem-restricted',
      householdId: 'hh-a',
      uid: 'mem-restricted',
      displayName: 'Kojo Member',
      memberRole: 'member',
      canViewBills: false,
      canViewIncomeAndSavings: false,
      canViewMonthlyReport: true,
      canAddExpense: true,
      active: true,
      updatedAt: '2026-12-01T08:00:00.000Z'
    });
    await setDoc(doc(db, 'expenses', 'exp-a1'), {
      id: 'exp-a1',
      householdId: 'hh-a',
      categoryId: 'food',
      categoryLabel: 'Food',
      description: 'Makola tomatoes',
      amountPesewas: 24_500,
      spentDate: '2026-12-01',
      recordedByUid: 'owner-a',
      createdAt: '2026-12-01T08:00:00.000Z'
    });
    await setDoc(doc(db, 'income', 'inc-a1'), {
      id: 'inc-a1',
      householdId: 'hh-a',
      contributorName: 'Ama',
      sourceLabel: 'Salary Allocation',
      amountPesewas: 350_000,
      receivedDate: '2026-12-01',
      recordedByUid: 'owner-a',
      createdAt: '2026-12-01T08:00:00.000Z'
    });
  });
});

afterAll(async () => {
  await testEnv?.cleanup();
});

describe('ChopMoney — Firestore Security Rules (Household & Owner Permission Isolation)', () => {
  it('blocks cross-household reads and unauthenticated writes', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    const outsiderDb = testEnv.authenticatedContext('outsider-hh-b').firestore();

    await assertFails(getDoc(doc(outsiderDb, 'expenses', 'exp-a1')));
    await assertFails(
      setDoc(doc(anonDb, 'expenses', 'exp-bad'), {
        id: 'exp-bad',
        householdId: 'hh-a',
        categoryId: 'food',
        categoryLabel: 'Food',
        description: 'Hack',
        amountPesewas: 100,
        spentDate: '2026-12-01',
        recordedByUid: 'anon',
        createdAt: '2026-12-01T08:00:00.000Z'
      })
    );
  });

  it('blocks household member from reading income/savings when owner sets canViewIncomeAndSavings == false, and blocks self-granting permission', async () => {
    const memberDb = testEnv.authenticatedContext('mem-restricted').firestore();
    const ownerDb = testEnv.authenticatedContext('owner-a').firestore();

    // Permitted: expenses are visible to active household member
    await assertSucceeds(getDoc(doc(memberDb, 'expenses', 'exp-a1')));
    // Blocked by owner preference: income is hidden
    await assertFails(getDoc(doc(memberDb, 'income', 'inc-a1')));
    // Member cannot grant themselves income permission
    await assertFails(
      updateDoc(doc(memberDb, 'household_members', 'hh-a_mem-restricted'), {
        canViewIncomeAndSavings: true
      })
    );
    // Owner can read income
    await assertSucceeds(getDoc(doc(ownerDb, 'income', 'inc-a1')));
  });

  it('blocks privilege escalation to platform_admin on users/{uid}', async () => {
    const attackerDb = testEnv.authenticatedContext('u-escalate').firestore();
    await assertFails(
      setDoc(doc(attackerDb, 'users', 'u-escalate'), {
        uid: 'u-escalate',
        email: 'bad@example.com.gh',
        displayName: 'Fake Admin',
        role: 'platform_admin',
        householdId: 'system',
        createdAt: '2026-12-01T08:00:00.000Z',
        updatedAt: '2026-12-01T08:00:00.000Z'
      })
    );
  });
});
