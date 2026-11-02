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
    projectId: 'demo-event-contribute',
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

    // Event A: Aburi Funeral (Celebration of Life — Late Opanyin Kwame Boateng)
    await setDoc(doc(db, 'users', 'abusuapanyin_owner'), {
      uid: 'abusuapanyin_owner',
      fullName: 'Abusuapanyin Yaw Boateng',
      email: 'yaw.boateng@aburifamily.gh',
      platformRole: 'user',
      activeEventId: 'evt_aburi_funeral',
      createdAt: '2026-10-01T08:00:00.000Z',
    });
    await setDoc(doc(db, 'users', 'akosua_treasurer'), {
      uid: 'akosua_treasurer',
      fullName: 'Akosua Darkwah',
      email: 'akosua.darkwah@aburifamily.gh',
      platformRole: 'user',
      activeEventId: 'evt_aburi_funeral',
      createdAt: '2026-10-01T08:05:00.000Z',
    });
    await setDoc(doc(db, 'users', 'kojo_organiser'), {
      uid: 'kojo_organiser',
      fullName: 'Kojo Agyeman',
      email: 'kojo.agyeman@aburifamily.gh',
      platformRole: 'user',
      activeEventId: 'evt_aburi_funeral',
      createdAt: '2026-10-01T08:10:00.000Z',
    });
    await setDoc(doc(db, 'users', 'adwoa_viewer'), {
      uid: 'adwoa_viewer',
      fullName: 'Adwoa Nyarko',
      email: 'adwoa.nyarko@aburifamily.gh',
      platformRole: 'user',
      activeEventId: 'evt_aburi_funeral',
      createdAt: '2026-10-01T08:15:00.000Z',
    });

    await setDoc(doc(db, 'events', 'evt_aburi_funeral'), {
      id: 'evt_aburi_funeral',
      ownerUid: 'abusuapanyin_owner',
      title: 'Celebration of Life — Late Opanyin Kwame Boateng',
      eventCategory: 'FUNERAL_THANKSGIVING',
      location: 'Aburi Presbyterian Park, Akuapem South',
      eventDate: '2026-11-28',
      honoreeOrTheme: 'Homecall of Opanyin Kwame Boateng (Aged 86)',
      defaultExpectedPerMemberPesewas: 50000,
      targetBudgetPesewas: 3500000,
      status: 'active',
      createdAt: '2026-10-01T08:00:00.000Z',
      updatedAt: '2026-10-01T08:00:00.000Z',
    });

    await setDoc(doc(db, 'event_members', 'evt_aburi_funeral_abusuapanyin_owner'), {
      id: 'evt_aburi_funeral_abusuapanyin_owner',
      eventId: 'evt_aburi_funeral',
      uid: 'abusuapanyin_owner',
      fullName: 'Abusuapanyin Yaw Boateng',
      phone: '0244510290',
      memberEmail: 'yaw.boateng@aburifamily.gh',
      familyOrGroupBranch: 'Oyoko Elders',
      role: 'owner',
      expectedContributionPesewas: 100000,
      active: true,
      addedByUid: 'abusuapanyin_owner',
      createdAt: '2026-10-01T08:00:00.000Z',
      updatedAt: '2026-10-01T08:00:00.000Z',
    });

    await setDoc(doc(db, 'event_members', 'evt_aburi_funeral_akosua_treasurer'), {
      id: 'evt_aburi_funeral_akosua_treasurer',
      eventId: 'evt_aburi_funeral',
      uid: 'akosua_treasurer',
      fullName: 'Akosua Darkwah',
      phone: '0544291033',
      memberEmail: 'akosua.darkwah@aburifamily.gh',
      familyOrGroupBranch: 'Finance Table (Nsawa)',
      role: 'treasurer',
      expectedContributionPesewas: 50000,
      active: true,
      addedByUid: 'abusuapanyin_owner',
      createdAt: '2026-10-01T08:05:00.000Z',
      updatedAt: '2026-10-01T08:05:00.000Z',
    });

    await setDoc(doc(db, 'event_members', 'evt_aburi_funeral_kojo_organiser'), {
      id: 'evt_aburi_funeral_kojo_organiser',
      eventId: 'evt_aburi_funeral',
      uid: 'kojo_organiser',
      fullName: 'Kojo Agyeman',
      phone: '0208119201',
      memberEmail: 'kojo.agyeman@aburifamily.gh',
      familyOrGroupBranch: 'Protocol & Canopies Committee',
      role: 'organiser',
      expectedContributionPesewas: 50000,
      active: true,
      addedByUid: 'abusuapanyin_owner',
      createdAt: '2026-10-01T08:10:00.000Z',
      updatedAt: '2026-10-01T08:10:00.000Z',
    });

    await setDoc(doc(db, 'event_members', 'evt_aburi_funeral_adwoa_viewer'), {
      id: 'evt_aburi_funeral_adwoa_viewer',
      eventId: 'evt_aburi_funeral',
      uid: 'adwoa_viewer',
      fullName: 'Adwoa Nyarko',
      phone: '0277401122',
      memberEmail: 'adwoa.nyarko@aburifamily.gh',
      familyOrGroupBranch: 'Accra Grandchildren',
      role: 'viewer',
      expectedContributionPesewas: 50000,
      active: true,
      addedByUid: 'abusuapanyin_owner',
      createdAt: '2026-10-01T08:15:00.000Z',
      updatedAt: '2026-10-01T08:15:00.000Z',
    });

    await setDoc(doc(db, 'pledges', 'plg_existing_1'), {
      id: 'plg_existing_1',
      eventId: 'evt_aburi_funeral',
      memberId: 'evt_aburi_funeral_adwoa_viewer',
      contributorName: 'Adwoa Nyarko',
      contributorPhone: '0277401122',
      entryType: 'PLEDGE',
      amountPesewas: 50000,
      dueDate: '2026-11-15',
      note: 'Promised family levy before wake-keeping',
      reversesEntryId: null,
      reversalReason: null,
      recordedByUid: 'kojo_organiser',
      recordedByName: 'Kojo Agyeman',
      businessDate: '2026-10-12',
      createdAt: '2026-10-12T10:00:00.000Z',
    });

    await setDoc(doc(db, 'contributions', 'cnt_existing_1'), {
      id: 'cnt_existing_1',
      eventId: 'evt_aburi_funeral',
      memberId: 'evt_aburi_funeral_adwoa_viewer',
      contributorName: 'Adwoa Nyarko',
      contributorPhone: '0277401122',
      linkedPledgeId: 'plg_existing_1',
      entryType: 'CONTRIBUTION',
      amountPesewas: 30000,
      paymentId: 'pay_cnt_existing_1',
      channel: 'MOMO',
      receiptNumber: 'EC-881021',
      acknowledgementNote: 'Medaase paa for your partial contribution',
      reversesEntryId: null,
      reversalReason: null,
      recordedByUid: 'akosua_treasurer',
      recordedByName: 'Akosua Darkwah',
      businessDate: '2026-10-20',
      createdAt: '2026-10-20T14:00:00.000Z',
    });

    await setDoc(doc(db, 'expenses', 'exp_existing_1'), {
      id: 'exp_existing_1',
      eventId: 'evt_aburi_funeral',
      category: 'Canopies, Chairs & Mattresses',
      vendorName: 'Akuapem Royal Rentals',
      entryType: 'EXPENSE',
      amountPesewas: 150000,
      channel: 'MOMO',
      receiptRef: 'ARR-2026-44',
      reversesEntryId: null,
      reversalReason: null,
      recordedByUid: 'akosua_treasurer',
      recordedByName: 'Akosua Darkwah',
      businessDate: '2026-10-22',
      createdAt: '2026-10-22T11:00:00.000Z',
    });

    await setDoc(doc(db, 'announcements', 'ann_committee_secret'), {
      id: 'ann_committee_secret',
      eventId: 'evt_aburi_funeral',
      title: 'Catering & Mortuary Settlement Meeting',
      body: 'Finance & protocol officers meet at 6:00 PM at Abusuapanyin residence.',
      audience: 'COMMITTEE_ONLY',
      pinned: true,
      postedByUid: 'abusuapanyin_owner',
      postedByName: 'Abusuapanyin Yaw Boateng',
      createdAt: '2026-10-24T09:00:00.000Z',
      updatedAt: '2026-10-24T09:00:00.000Z',
    });

    await setDoc(doc(db, 'announcements', 'ann_public_members'), {
      id: 'ann_public_members',
      eventId: 'evt_aburi_funeral',
      title: 'Attire & Dress Code for Saturday Burial Service',
      body: 'Black and red cloth for Saturday morning burial; black and white for Sunday thanksgiving.',
      audience: 'ALL_MEMBERS',
      pinned: true,
      postedByUid: 'kojo_organiser',
      postedByName: 'Kojo Agyeman',
      createdAt: '2026-10-25T09:00:00.000Z',
      updatedAt: '2026-10-25T09:00:00.000Z',
    });

    // Event B: Osu Church Harvest (separate tenant)
    await setDoc(doc(db, 'users', 'nii_osu_owner'), {
      uid: 'nii_osu_owner',
      fullName: 'Elder Nii Armah',
      email: 'nii.armah@osuharvest.gh',
      platformRole: 'user',
      activeEventId: 'evt_osu_harvest',
      createdAt: '2026-10-02T08:00:00.000Z',
    });
    await setDoc(doc(db, 'events', 'evt_osu_harvest'), {
      id: 'evt_osu_harvest',
      ownerUid: 'nii_osu_owner',
      title: 'Osu Ebenezer Annual Thanksgiving Harvest 2026',
      eventCategory: 'CHURCH_HARVEST',
      location: 'Osu Salem Road, Accra',
      eventDate: '2026-12-06',
      honoreeOrTheme: 'Youth Chapel Roof Completion',
      defaultExpectedPerMemberPesewas: 20000,
      targetBudgetPesewas: 5000000,
      status: 'active',
      createdAt: '2026-10-02T08:00:00.000Z',
      updatedAt: '2026-10-02T08:00:00.000Z',
    });
    await setDoc(doc(db, 'event_members', 'evt_osu_harvest_nii_osu_owner'), {
      id: 'evt_osu_harvest_nii_osu_owner',
      eventId: 'evt_osu_harvest',
      uid: 'nii_osu_owner',
      fullName: 'Elder Nii Armah',
      phone: '0244889900',
      memberEmail: 'nii.armah@osuharvest.gh',
      familyOrGroupBranch: 'Harvest Committee',
      role: 'owner',
      expectedContributionPesewas: 100000,
      active: true,
      addedByUid: 'nii_osu_owner',
      createdAt: '2026-10-02T08:00:00.000Z',
      updatedAt: '2026-10-02T08:00:00.000Z',
    });

    // Platform Support Admin
    await setDoc(doc(db, 'users', 'ec_platform_admin'), {
      uid: 'ec_platform_admin',
      fullName: 'Esi Mensah (Support)',
      email: 'support@eventcontributegh.org',
      platformRole: 'admin',
      activeEventId: null,
      createdAt: '2026-10-01T07:00:00.000Z',
    });
    await setDoc(doc(db, 'support_tickets', 'tkt_aburi_1'), {
      id: 'tkt_aburi_1',
      createdByUid: 'abusuapanyin_owner',
      eventTitle: 'Celebration of Life — Late Opanyin Kwame Boateng',
      subject: 'Exporting Nsawa table reconciliation',
      message: 'Can our family secretary print the 4-way reconciliation summary for Sunday?',
      status: 'open',
      resolutionNote: '',
      createdAt: '2026-10-26T10:00:00.000Z',
      updatedAt: '2026-10-26T10:00:00.000Z',
    });
  });
});

describe('EventContribute — Firestore Security Rules', () => {
  it('blocks unauthenticated reads and writes across all event collections', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anonDb, 'events', 'evt_aburi_funeral')));
    await assertFails(getDoc(doc(anonDb, 'contributions', 'cnt_existing_1')));
    await assertFails(
      setDoc(doc(anonDb, 'pledges', 'plg_anon'), {
        id: 'plg_anon',
        eventId: 'evt_aburi_funeral',
        memberId: null,
        contributorName: 'Anonymous Caller',
        contributorPhone: '0244000000',
        entryType: 'PLEDGE',
        amountPesewas: 10000,
        dueDate: '2026-11-20',
        note: 'Unauthorised pledge',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: 'anon',
        recordedByName: 'Anon',
        businessDate: '2026-10-28',
        createdAt: '2026-10-28T10:00:00.000Z',
      })
    );
  });

  it('blocks privilege escalation on user profiles and event member roles', async () => {
    const attackerDb = testEnv.authenticatedContext('rogue_user').firestore();
    await assertFails(
      setDoc(doc(attackerDb, 'users', 'rogue_user'), {
        uid: 'rogue_user',
        fullName: 'Rogue User',
        email: 'rogue@gh.com',
        platformRole: 'admin',
        activeEventId: null,
        createdAt: '2026-10-28T10:00:00.000Z',
      })
    );

    const viewerDb = testEnv.authenticatedContext('adwoa_viewer').firestore();
    await assertFails(
      updateDoc(doc(viewerDb, 'event_members', 'evt_aburi_funeral_adwoa_viewer'), {
        role: 'treasurer',
        updatedAt: '2026-10-28T10:00:00.000Z',
      })
    );
  });

  it('enforces strict cross-event isolation between Osu Church Harvest and Aburi Funeral', async () => {
    const osuOwnerDb = testEnv.authenticatedContext('nii_osu_owner').firestore();
    await assertFails(getDoc(doc(osuOwnerDb, 'events', 'evt_aburi_funeral')));
    await assertFails(getDoc(doc(osuOwnerDb, 'contributions', 'cnt_existing_1')));
    await assertFails(getDoc(doc(osuOwnerDb, 'expenses', 'exp_existing_1')));
    await assertFails(
      setDoc(doc(osuOwnerDb, 'contributions', 'cnt_cross_event'), {
        id: 'cnt_cross_event',
        eventId: 'evt_aburi_funeral',
        memberId: null,
        contributorName: 'Cross Tenant',
        contributorPhone: '0244889900',
        linkedPledgeId: null,
        entryType: 'CONTRIBUTION',
        amountPesewas: 25000,
        paymentId: 'pay_cross',
        channel: 'MOMO',
        receiptNumber: 'EC-CROSS',
        acknowledgementNote: 'Cross-event injection attempt',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: 'nii_osu_owner',
        recordedByName: 'Elder Nii Armah',
        businessDate: '2026-10-28',
        createdAt: '2026-10-28T10:00:00.000Z',
      })
    );
  });

  it('enforces Organiser vs Treasurer separation and audience-scoped announcements', async () => {
    const organiserDb = testEnv.authenticatedContext('kojo_organiser').firestore();
    const treasurerDb = testEnv.authenticatedContext('akosua_treasurer').firestore();
    const viewerDb = testEnv.authenticatedContext('adwoa_viewer').firestore();

    // Organiser CAN record a promised pledge and read COMMITTEE_ONLY announcements
    await assertSucceeds(getDoc(doc(organiserDb, 'announcements', 'ann_committee_secret')));
    await assertSucceeds(
      setDoc(doc(organiserDb, 'pledges', 'plg_org_valid'), {
        id: 'plg_org_valid',
        eventId: 'evt_aburi_funeral',
        memberId: null,
        contributorName: 'Nana Ofori (Koforidua Sympathiser)',
        contributorPhone: '0244771122',
        entryType: 'PLEDGE',
        amountPesewas: 40000,
        dueDate: '2026-11-22',
        note: 'Promised drinks & cash support',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: 'kojo_organiser',
        recordedByName: 'Kojo Agyeman',
        businessDate: '2026-10-28',
        createdAt: '2026-10-28T11:00:00.000Z',
      })
    );

    // Organiser CANNOT record received cash/MoMo contributions or vendor expenses
    await assertFails(
      setDoc(doc(organiserDb, 'contributions', 'cnt_org_blocked'), {
        id: 'cnt_org_blocked',
        eventId: 'evt_aburi_funeral',
        memberId: null,
        contributorName: 'Nana Ofori',
        contributorPhone: '0244771122',
        linkedPledgeId: 'plg_org_valid',
        entryType: 'CONTRIBUTION',
        amountPesewas: 40000,
        paymentId: 'pay_org_blocked',
        channel: 'CASH_TABLE',
        receiptNumber: 'EC-9001',
        acknowledgementNote: 'Medaase',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: 'kojo_organiser',
        recordedByName: 'Kojo Agyeman',
        businessDate: '2026-10-28',
        createdAt: '2026-10-28T11:05:00.000Z',
      })
    );
    await assertFails(
      setDoc(doc(organiserDb, 'expenses', 'exp_org_blocked'), {
        id: 'exp_org_blocked',
        eventId: 'evt_aburi_funeral',
        category: 'Sound System',
        vendorName: 'Kofi Beats PA',
        entryType: 'EXPENSE',
        amountPesewas: 80000,
        channel: 'MOMO',
        receiptRef: 'KB-99',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: 'kojo_organiser',
        recordedByName: 'Kojo Agyeman',
        businessDate: '2026-10-28',
        createdAt: '2026-10-28T11:06:00.000Z',
      })
    );

    // Treasurer CAN record received contribution, vendor expense, and valid reversal
    await assertSucceeds(
      setDoc(doc(treasurerDb, 'contributions', 'cnt_treasurer_valid'), {
        id: 'cnt_treasurer_valid',
        eventId: 'evt_aburi_funeral',
        memberId: null,
        contributorName: 'Nana Ofori',
        contributorPhone: '0244771122',
        linkedPledgeId: 'plg_org_valid',
        entryType: 'CONTRIBUTION',
        amountPesewas: 40000,
        paymentId: 'pay_treasurer_valid',
        channel: 'CASH_TABLE',
        receiptNumber: 'EC-9002',
        acknowledgementNote: 'Medaase paa for standing with the Boateng family',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: 'akosua_treasurer',
        recordedByName: 'Akosua Darkwah',
        businessDate: '2026-10-28',
        createdAt: '2026-10-28T11:10:00.000Z',
      })
    );

    // Viewer can read ALL_MEMBERS announcement, CANNOT read COMMITTEE_ONLY announcement
    await assertSucceeds(getDoc(doc(viewerDb, 'announcements', 'ann_public_members')));
    await assertFails(getDoc(doc(viewerDb, 'announcements', 'ann_committee_secret')));
  });

  it('enforces append-only immutability on pledges, contributions, and expenses, and isolates platform admin', async () => {
    const ownerDb = testEnv.authenticatedContext('abusuapanyin_owner').firestore();
    const adminDb = testEnv.authenticatedContext('ec_platform_admin').firestore();

    // Even Event Owner cannot mutate or delete recorded pledges, contributions, or expenses
    await assertFails(
      updateDoc(doc(ownerDb, 'pledges', 'plg_existing_1'), {
        amountPesewas: 1000,
      })
    );
    await assertFails(deleteDoc(doc(ownerDb, 'pledges', 'plg_existing_1')));
    await assertFails(
      updateDoc(doc(ownerDb, 'contributions', 'cnt_existing_1'), {
        amountPesewas: 1000,
      })
    );
    await assertFails(deleteDoc(doc(ownerDb, 'contributions', 'cnt_existing_1')));
    await assertFails(deleteDoc(doc(ownerDb, 'expenses', 'exp_existing_1')));

    // Platform Admin is isolated from private event ledgers, but can resolve support tickets
    await assertFails(getDoc(doc(adminDb, 'events', 'evt_aburi_funeral')));
    await assertFails(getDoc(doc(adminDb, 'contributions', 'cnt_existing_1')));
    await assertSucceeds(getDoc(doc(adminDb, 'support_tickets', 'tkt_aburi_1')));
    await assertSucceeds(
      updateDoc(doc(adminDb, 'support_tickets', 'tkt_aburi_1'), {
        status: 'resolved',
        resolutionNote: 'Guided family treasurer to publish snapshot & print summary on /reports.',
        updatedAt: '2026-10-28T12:00:00.000Z',
      })
    );
  });
});
