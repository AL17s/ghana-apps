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
    projectId: 'demo-susu-manager-gh',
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

    // Group A: Makola Cloth Sellers Susu Association
    await setDoc(doc(db, 'users', 'ama_owner'), {
      uid: 'ama_owner',
      fullName: 'Ama Serwaa',
      email: 'ama@makolasusu.gh',
      platformRole: 'user',
      activeGroupId: 'grp_makola',
      createdAt: '2026-10-01T08:00:00.000Z',
    });
    await setDoc(doc(db, 'users', 'kwabena_treasurer'), {
      uid: 'kwabena_treasurer',
      fullName: 'Kwabena Mensah',
      email: 'kwabena@makolasusu.gh',
      platformRole: 'user',
      activeGroupId: 'grp_makola',
      createdAt: '2026-10-01T08:05:00.000Z',
    });
    await setDoc(doc(db, 'users', 'efua_member'), {
      uid: 'efua_member',
      fullName: 'Efua Quansah',
      email: 'efua@makolasusu.gh',
      platformRole: 'user',
      activeGroupId: 'grp_makola',
      createdAt: '2026-10-01T08:10:00.000Z',
    });

    await setDoc(doc(db, 'groups', 'grp_makola'), {
      id: 'grp_makola',
      ownerUid: 'ama_owner',
      name: 'Makola Cloth Sellers Susu Association',
      groupType: 'ROTATING_SUSU',
      location: 'Makola Market Block C, Accra',
      cycleName: 'Q4 2026 Rotation',
      frequency: 'WEEKLY',
      standardContributionPesewas: 20000,
      custodyDisclaimerAccepted: true,
      status: 'active',
      createdAt: '2026-10-01T08:00:00.000Z',
      updatedAt: '2026-10-01T08:00:00.000Z',
    });

    await setDoc(doc(db, 'group_members', 'grp_makola_ama_owner'), {
      id: 'grp_makola_ama_owner',
      groupId: 'grp_makola',
      uid: 'ama_owner',
      memberName: 'Ama Serwaa',
      phone: '0244612301',
      memberEmail: 'ama@makolasusu.gh',
      role: 'owner',
      rotationOrder: 1,
      active: true,
      addedByUid: 'ama_owner',
      createdAt: '2026-10-01T08:00:00.000Z',
      updatedAt: '2026-10-01T08:00:00.000Z',
    });

    await setDoc(doc(db, 'group_members', 'grp_makola_kwabena_treasurer'), {
      id: 'grp_makola_kwabena_treasurer',
      groupId: 'grp_makola',
      uid: 'kwabena_treasurer',
      memberName: 'Kwabena Mensah',
      phone: '0544718290',
      memberEmail: 'kwabena@makolasusu.gh',
      role: 'treasurer',
      rotationOrder: 2,
      active: true,
      addedByUid: 'ama_owner',
      createdAt: '2026-10-01T08:15:00.000Z',
      updatedAt: '2026-10-01T08:15:00.000Z',
    });

    await setDoc(doc(db, 'group_members', 'grp_makola_efua_member'), {
      id: 'grp_makola_efua_member',
      groupId: 'grp_makola',
      uid: 'efua_member',
      memberName: 'Efua Quansah',
      phone: '0208114455',
      memberEmail: 'efua@makolasusu.gh',
      role: 'member',
      rotationOrder: 3,
      active: true,
      addedByUid: 'ama_owner',
      createdAt: '2026-10-01T08:20:00.000Z',
      updatedAt: '2026-10-01T08:20:00.000Z',
    });

    await setDoc(doc(db, 'contributions', 'cnt_existing_1'), {
      id: 'cnt_existing_1',
      groupId: 'grp_makola',
      memberId: 'grp_makola_efua_member',
      memberName: 'Efua Quansah',
      scheduleId: 'sch_w41',
      periodCode: '2026-W41',
      entryType: 'CONTRIBUTION',
      amountPesewas: 20000,
      paymentId: 'pay_existing_1',
      method: 'MOMO_RECORD',
      receiptRef: 'MTN-88291',
      reversesEntryId: null,
      reversalReason: null,
      recordedByUid: 'kwabena_treasurer',
      recordedByName: 'Kwabena Mensah',
      businessDate: '2026-10-10',
      createdAt: '2026-10-10T10:00:00.000Z',
    });

    // Group B: Adenta Teachers Susu
    await setDoc(doc(db, 'users', 'kofi_other_owner'), {
      uid: 'kofi_other_owner',
      fullName: 'Kofi Tetteh',
      email: 'kofi@adentasusu.gh',
      platformRole: 'user',
      activeGroupId: 'grp_adenta',
      createdAt: '2026-10-01T08:00:00.000Z',
    });
    await setDoc(doc(db, 'groups', 'grp_adenta'), {
      id: 'grp_adenta',
      ownerUid: 'kofi_other_owner',
      name: 'Adenta Teachers Rotating Susu',
      groupType: 'ROTATING_SUSU',
      location: 'Adenta Housing Down, Accra',
      cycleName: '2026 Term 3',
      frequency: 'MONTHLY',
      standardContributionPesewas: 50000,
      custodyDisclaimerAccepted: true,
      status: 'active',
      createdAt: '2026-10-01T08:00:00.000Z',
      updatedAt: '2026-10-01T08:00:00.000Z',
    });
    await setDoc(doc(db, 'group_members', 'grp_adenta_kofi_other_owner'), {
      id: 'grp_adenta_kofi_other_owner',
      groupId: 'grp_adenta',
      uid: 'kofi_other_owner',
      memberName: 'Kofi Tetteh',
      phone: '0244332211',
      memberEmail: 'kofi@adentasusu.gh',
      role: 'owner',
      rotationOrder: 1,
      active: true,
      addedByUid: 'kofi_other_owner',
      createdAt: '2026-10-01T08:00:00.000Z',
      updatedAt: '2026-10-01T08:00:00.000Z',
    });

    // Platform Admin
    await setDoc(doc(db, 'users', 'susu_admin'), {
      uid: 'susu_admin',
      fullName: 'Nii Kpakpo',
      email: 'support@susumanagergh.org',
      platformRole: 'admin',
      activeGroupId: null,
      createdAt: '2026-10-01T07:00:00.000Z',
    });
    await setDoc(doc(db, 'support_tickets', 'tkt_susu_1'), {
      id: 'tkt_susu_1',
      createdByUid: 'ama_owner',
      groupName: 'Makola Cloth Sellers Susu Association',
      subject: 'New cycle setup',
      message: 'How do we archive old rotation schedule?',
      status: 'open',
      resolutionNote: '',
      createdAt: '2026-10-25T10:00:00.000Z',
      updatedAt: '2026-10-25T10:00:00.000Z',
    });
  });
});

describe('SusuManager Ghana — Firestore Security Rules', () => {
  it('blocks unauthorised unauthenticated reads and writes', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anonDb, 'groups', 'grp_makola')));
    await assertFails(getDoc(doc(anonDb, 'contributions', 'cnt_existing_1')));
    await assertFails(
      setDoc(doc(anonDb, 'contributions', 'cnt_anon'), {
        id: 'cnt_anon',
        groupId: 'grp_makola',
        memberId: 'grp_makola_efua_member',
        memberName: 'Efua Quansah',
        scheduleId: null,
        periodCode: '2026-W42',
        entryType: 'CONTRIBUTION',
        amountPesewas: 20000,
        paymentId: 'pay_anon',
        method: 'CASH_RECORD',
        receiptRef: 'FAKE',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: 'anon',
        recordedByName: 'Anon',
        businessDate: '2026-10-29',
        createdAt: '2026-10-29T10:00:00.000Z',
      })
    );
  });

  it('blocks privilege escalation and non-custodial disclaimer bypass', async () => {
    const attackerDb = testEnv.authenticatedContext('attacker_u').firestore();
    // Self-assigning platformRole: 'admin' blocked
    await assertFails(
      setDoc(doc(attackerDb, 'users', 'attacker_u'), {
        uid: 'attacker_u',
        fullName: 'Attacker',
        email: 'attacker@gh.com',
        platformRole: 'admin',
        activeGroupId: null,
        createdAt: '2026-10-29T10:00:00.000Z',
      })
    );

    // Creating a group with custodyDisclaimerAccepted: false blocked
    await assertFails(
      setDoc(doc(attackerDb, 'groups', 'grp_bad_custody'), {
        id: 'grp_bad_custody',
        ownerUid: 'attacker_u',
        name: 'Custodial Scheme',
        groupType: 'ROTATING_SUSU',
        location: 'Accra',
        cycleName: '2026',
        frequency: 'WEEKLY',
        standardContributionPesewas: 10000,
        custodyDisclaimerAccepted: false,
        status: 'active',
        createdAt: '2026-10-29T10:00:00.000Z',
        updatedAt: '2026-10-29T10:00:00.000Z',
      })
    );

    // Member viewer cannot promote self to treasurer or owner
    const efuaDb = testEnv.authenticatedContext('efua_member').firestore();
    await assertFails(
      updateDoc(doc(efuaDb, 'group_members', 'grp_makola_efua_member'), {
        role: 'treasurer',
        updatedAt: '2026-10-29T10:00:00.000Z',
      })
    );
  });

  it('blocks cross-tenant access between Adenta Susu group and Makola Susu group', async () => {
    const kofiDb = testEnv.authenticatedContext('kofi_other_owner').firestore();
    await assertFails(getDoc(doc(kofiDb, 'groups', 'grp_makola')));
    await assertFails(getDoc(doc(kofiDb, 'contributions', 'cnt_existing_1')));
    await assertFails(
      setDoc(doc(kofiDb, 'payouts', 'pyo_cross'), {
        id: 'pyo_cross',
        groupId: 'grp_makola',
        beneficiaryMemberId: 'grp_makola_ama_owner',
        beneficiaryName: 'Ama Serwaa',
        scheduleId: null,
        entryType: 'PAYOUT',
        amountPesewas: 80000,
        method: 'CASH_RECORD',
        witnessNote: 'Cross-group injection',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: 'kofi_other_owner',
        recordedByName: 'Kofi Tetteh',
        businessDate: '2026-10-29',
        createdAt: '2026-10-29T10:00:00.000Z',
      })
    );
  });

  it('enforces member read-only vs treasurer append-only contribution & reversal rules', async () => {
    const efuaDb = testEnv.authenticatedContext('efua_member').firestore();
    const treasurerDb = testEnv.authenticatedContext('kwabena_treasurer').firestore();
    const ownerDb = testEnv.authenticatedContext('ama_owner').firestore();

    // Member viewer can read group contributions, but cannot record one
    await assertSucceeds(getDoc(doc(efuaDb, 'contributions', 'cnt_existing_1')));
    await assertFails(
      setDoc(doc(efuaDb, 'contributions', 'cnt_member_write'), {
        id: 'cnt_member_write',
        groupId: 'grp_makola',
        memberId: 'grp_makola_efua_member',
        memberName: 'Efua Quansah',
        scheduleId: 'sch_w42',
        periodCode: '2026-W42',
        entryType: 'CONTRIBUTION',
        amountPesewas: 20000,
        paymentId: 'pay_member_write',
        method: 'CASH_RECORD',
        receiptRef: 'SELF-WRITE',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: 'efua_member',
        recordedByName: 'Efua Quansah',
        businessDate: '2026-10-29',
        createdAt: '2026-10-29T10:00:00.000Z',
      })
    );

    // Treasurer cannot alter group roles, but CAN append valid contribution & reversing entry
    await assertFails(
      updateDoc(doc(treasurerDb, 'group_members', 'grp_makola_efua_member'), {
        role: 'treasurer',
        updatedAt: '2026-10-29T10:00:00.000Z',
      })
    );
    await assertSucceeds(
      setDoc(doc(treasurerDb, 'contributions', 'cnt_valid_treasurer'), {
        id: 'cnt_valid_treasurer',
        groupId: 'grp_makola',
        memberId: 'grp_makola_efua_member',
        memberName: 'Efua Quansah',
        scheduleId: 'sch_w42',
        periodCode: '2026-W42',
        entryType: 'CONTRIBUTION',
        amountPesewas: 20000,
        paymentId: 'pay_valid_treasurer',
        method: 'MOMO_RECORD',
        receiptRef: 'MTN-998811',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: 'kwabena_treasurer',
        recordedByName: 'Kwabena Mensah',
        businessDate: '2026-10-29',
        createdAt: '2026-10-29T10:15:00.000Z',
      })
    );

    // Reversal without reversalReason is rejected; valid reversal succeeds
    await assertFails(
      setDoc(doc(treasurerDb, 'contributions', 'rev_bad'), {
        id: 'rev_bad',
        groupId: 'grp_makola',
        memberId: 'grp_makola_efua_member',
        memberName: 'Efua Quansah',
        scheduleId: 'sch_w41',
        periodCode: '2026-W41',
        entryType: 'CONTRIBUTION_REVERSAL',
        amountPesewas: 20000,
        paymentId: 'pay_rev_bad',
        method: 'MOMO_RECORD',
        receiptRef: 'MTN-88291',
        reversesEntryId: 'cnt_existing_1',
        reversalReason: null,
        recordedByUid: 'kwabena_treasurer',
        recordedByName: 'Kwabena Mensah',
        businessDate: '2026-10-29',
        createdAt: '2026-10-29T10:20:00.000Z',
      })
    );
    await assertSucceeds(
      setDoc(doc(treasurerDb, 'contributions', 'rev_cnt_existing_1'), {
        id: 'rev_cnt_existing_1',
        groupId: 'grp_makola',
        memberId: 'grp_makola_efua_member',
        memberName: 'Efua Quansah',
        scheduleId: 'sch_w41',
        periodCode: '2026-W41',
        entryType: 'CONTRIBUTION_REVERSAL',
        amountPesewas: 20000,
        paymentId: 'pay_rev_cnt_existing_1',
        method: 'MOMO_RECORD',
        receiptRef: 'MTN-88291',
        reversesEntryId: 'cnt_existing_1',
        reversalReason: 'Duplicate MoMo entry corrected',
        recordedByUid: 'kwabena_treasurer',
        recordedByName: 'Kwabena Mensah',
        businessDate: '2026-10-29',
        createdAt: '2026-10-29T10:25:00.000Z',
      })
    );

    // Even Group Owner cannot update or delete an existing contribution record
    await assertFails(
      updateDoc(doc(ownerDb, 'contributions', 'cnt_existing_1'), {
        amountPesewas: 100,
      })
    );
    await assertFails(deleteDoc(doc(ownerDb, 'contributions', 'cnt_existing_1')));
  });

  it('isolates private Susu ledgers from platform admin while allowing support moderation', async () => {
    const adminDb = testEnv.authenticatedContext('susu_admin').firestore();
    await assertFails(getDoc(doc(adminDb, 'groups', 'grp_makola')));
    await assertFails(getDoc(doc(adminDb, 'contributions', 'cnt_existing_1')));
    await assertSucceeds(getDoc(doc(adminDb, 'support_tickets', 'tkt_susu_1')));
    await assertSucceeds(
      updateDoc(doc(adminDb, 'support_tickets', 'tkt_susu_1'), {
        status: 'resolved',
        resolutionNote: 'Guided owner on cycle archiving while preserving statements',
        updatedAt: '2026-10-29T11:00:00.000Z',
      })
    );
  });
});
