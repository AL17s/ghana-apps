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
    projectId: 'demo-sikasense',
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

    await setDoc(doc(db, 'users', 'aku_user'), {
      uid: 'aku_user',
      fullName: 'Aku Sika Mensah',
      email: 'aku@sikasense.gh',
      role: 'user',
      onboardingCompleted: true,
      createdAt: '2026-09-01T08:00:00.000Z',
    });

    await setDoc(doc(db, 'users', 'yaw_other'), {
      uid: 'yaw_other',
      fullName: 'Yaw Frimpong',
      email: 'yaw@sikasense.gh',
      role: 'user',
      onboardingCompleted: true,
      createdAt: '2026-09-05T09:00:00.000Z',
    });

    await setDoc(doc(db, 'users', 'kobby_admin'), {
      uid: 'kobby_admin',
      fullName: 'Kobby Ofori',
      email: 'admin@sikasense.gh',
      role: 'admin',
      onboardingCompleted: true,
      createdAt: '2026-09-01T07:00:00.000Z',
    });

    await setDoc(doc(db, 'categories', 'cat_sys_chop'), {
      id: 'cat_sys_chop',
      uid: null,
      name: 'Chop Money & Market',
      kind: 'EXPENSE',
      isSystem: true,
      active: true,
      createdAt: '2026-09-01T07:00:00.000Z',
    });

    await setDoc(doc(db, 'categories', 'cat_aku_custom'), {
      id: 'cat_aku_custom',
      uid: 'aku_user',
      name: 'Aku Nursing Exam Fees',
      kind: 'EXPENSE',
      isSystem: false,
      active: true,
      createdAt: '2026-09-10T08:00:00.000Z',
    });

    await setDoc(doc(db, 'incomes', 'inc_aku_salary'), {
      id: 'inc_aku_salary',
      uid: 'aku_user',
      sourceName: 'Ridge Clinic Payroll',
      categoryId: 'cat_inc_salary',
      amountPesewas: 480000,
      channel: 'BANK',
      monthKey: '2026-11',
      businessDate: '2026-11-01',
      note: 'Net monthly salary',
      archived: false,
      createdAt: '2026-11-01T09:00:00.000Z',
    });

    await setDoc(doc(db, 'expenses', 'exp_aku_market'), {
      id: 'exp_aku_market',
      uid: 'aku_user',
      merchantOrPayee: 'Madina Market Foodstuffs',
      categoryId: 'cat_sys_chop',
      amountPesewas: 115000,
      channel: 'CASH',
      monthKey: '2026-11',
      businessDate: '2026-11-01',
      note: 'Groceries',
      archived: false,
      createdAt: '2026-11-01T13:00:00.000Z',
    });

    await setDoc(doc(db, 'budgets', 'aku_user_2026-11_OVERALL'), {
      id: 'aku_user_2026-11_OVERALL',
      uid: 'aku_user',
      monthKey: '2026-11',
      categoryId: 'OVERALL',
      limitPesewas: 380000,
      createdAt: '2026-11-01T08:00:00.000Z',
      updatedAt: '2026-11-01T08:00:00.000Z',
    });

    await setDoc(doc(db, 'savings_goals', 'gol_aku_rent'), {
      id: 'gol_aku_rent',
      uid: 'aku_user',
      title: '1-Year Rent Advance Fund',
      targetPesewas: 1200000,
      savedPesewas: 540000,
      targetDate: '2027-04-30',
      note: 'Payday reserve',
      active: true,
      createdAt: '2026-09-01T08:00:00.000Z',
      updatedAt: '2026-11-01T09:00:00.000Z',
    });

    await setDoc(doc(db, 'settings', 'aku_user'), {
      uid: 'aku_user',
      paydayDayOfMonth: 26,
      defaultChannel: 'MOMO',
      aiInsightsPreview: false,
      updatedAt: '2026-11-01T08:00:00.000Z',
    });
  });
});

describe('SikaSense — Firestore Security Rules (Strict User Privacy & Zero-Admin-Access)', () => {
  it('blocks unauthenticated reads and writes across all collections', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anonDb, 'incomes', 'inc_aku_salary')));
    await assertFails(getDoc(doc(anonDb, 'categories', 'cat_sys_chop')));
    await assertFails(
      setDoc(doc(anonDb, 'expenses', 'exp_anon'), {
        id: 'exp_anon',
        uid: 'aku_user',
        merchantOrPayee: 'Fake',
        categoryId: 'cat_sys_chop',
        amountPesewas: 1000,
        channel: 'CASH',
        monthKey: '2026-11',
        businessDate: '2026-11-02',
        note: '',
        archived: false,
        createdAt: '2026-11-02T10:00:00.000Z',
      })
    );
  });

  it('blocks privilege escalation and user tampering with system categories', async () => {
    const rogueDb = testEnv.authenticatedContext('rogue_u').firestore();
    await assertFails(
      setDoc(doc(rogueDb, 'users', 'rogue_u'), {
        uid: 'rogue_u',
        fullName: 'Rogue',
        email: 'rogue@sikasense.gh',
        role: 'admin',
        onboardingCompleted: true,
        createdAt: '2026-11-02T10:00:00.000Z',
      })
    );

    const akuDb = testEnv.authenticatedContext('aku_user').firestore();
    await assertFails(
      setDoc(doc(akuDb, 'categories', 'cat_fake_sys'), {
        id: 'cat_fake_sys',
        uid: null,
        name: 'Fake System Category',
        kind: 'EXPENSE',
        isSystem: true,
        active: true,
        createdAt: '2026-11-02T10:00:00.000Z',
      })
    );
  });

  it('blocks cross-user access between Yaw and Aku across all personal finance collections', async () => {
    const yawDb = testEnv.authenticatedContext('yaw_other').firestore();
    await assertFails(getDoc(doc(yawDb, 'incomes', 'inc_aku_salary')));
    await assertFails(getDoc(doc(yawDb, 'expenses', 'exp_aku_market')));
    await assertFails(getDoc(doc(yawDb, 'budgets', 'aku_user_2026-11_OVERALL')));
    await assertFails(getDoc(doc(yawDb, 'savings_goals', 'gol_aku_rent')));
    await assertFails(getDoc(doc(yawDb, 'categories', 'cat_aku_custom')));
    await assertFails(
      updateDoc(doc(yawDb, 'expenses', 'exp_aku_market'), {
        archived: true,
      })
    );
  });

  it('BLOCKS platform administrators from reading ANY personal finance records while allowing system category & audit_log management', async () => {
    const adminDb = testEnv.authenticatedContext('kobby_admin').firestore();

    // Hard SikaSense Product Rule: Admin MUST be blocked from reading personal finance records
    await assertFails(getDoc(doc(adminDb, 'incomes', 'inc_aku_salary')));
    await assertFails(getDoc(doc(adminDb, 'expenses', 'exp_aku_market')));
    await assertFails(getDoc(doc(adminDb, 'budgets', 'aku_user_2026-11_OVERALL')));
    await assertFails(getDoc(doc(adminDb, 'savings_goals', 'gol_aku_rent')));
    await assertFails(getDoc(doc(adminDb, 'settings', 'aku_user')));
    await assertFails(getDoc(doc(adminDb, 'categories', 'cat_aku_custom')));

    // Admin CAN publish system categories & append immutable audit_logs
    await assertSucceeds(
      setDoc(doc(adminDb, 'categories', 'cat_sys_health'), {
        id: 'cat_sys_health',
        uid: null,
        name: 'NHIS & Pharmacy',
        kind: 'EXPENSE',
        isSystem: true,
        active: true,
        createdAt: '2026-11-02T10:00:00.000Z',
      })
    );
    await assertSucceeds(
      setDoc(doc(adminDb, 'audit_logs', 'aud_admin_1'), {
        id: 'aud_admin_1',
        actorUid: 'kobby_admin',
        actorName: 'Kobby Ofori',
        action: 'SYSTEM_CATEGORY_ADDED',
        targetId: 'cat_sys_health',
        details: 'Published NHIS & Pharmacy system category',
        createdAt: '2026-11-02T10:00:00.000Z',
      })
    );
    await assertFails(deleteDoc(doc(adminDb, 'audit_logs', 'aud_admin_1')));
  });

  it('allows owner to record valid positive-pesewa incomes & expenses and blocks negative/zero amounts', async () => {
    const akuDb = testEnv.authenticatedContext('aku_user').firestore();

    await assertSucceeds(getDoc(doc(akuDb, 'incomes', 'inc_aku_salary')));
    await assertSucceeds(
      setDoc(doc(akuDb, 'expenses', 'exp_aku_valid'), {
        id: 'exp_aku_valid',
        uid: 'aku_user',
        merchantOrPayee: 'ECG Prepaid Meter',
        categoryId: 'cat_sys_chop',
        amountPesewas: 35000,
        channel: 'MOMO',
        monthKey: '2026-11',
        businessDate: '2026-11-02',
        note: 'Top-up',
        archived: false,
        createdAt: '2026-11-02T11:00:00.000Z',
      })
    );

    await assertFails(
      setDoc(doc(akuDb, 'expenses', 'exp_aku_negative'), {
        id: 'exp_aku_negative',
        uid: 'aku_user',
        merchantOrPayee: 'Negative Invalid',
        categoryId: 'cat_sys_chop',
        amountPesewas: -500,
        channel: 'CASH',
        monthKey: '2026-11',
        businessDate: '2026-11-02',
        note: '',
        archived: false,
        createdAt: '2026-11-02T11:05:00.000Z',
      })
    );
  });
});
