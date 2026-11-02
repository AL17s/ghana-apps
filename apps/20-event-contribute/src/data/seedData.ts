import type {
  AnnouncementRecord,
  AuditLogEntry,
  ContributionRecord,
  EventMember,
  EventOrganiser,
  EventRecord,
  EventSettings,
  ExpenseRecord,
  PaymentHistoryRecord,
  PledgeRecord,
  PublishedReportSnapshot,
  SupportTicket,
  UserProfile,
} from '../types';

export interface EventContributeDataset {
  users: UserProfile[];
  events: EventRecord[];
  eventMembers: EventMember[];
  organisers: EventOrganiser[];
  pledges: PledgeRecord[];
  contributions: ContributionRecord[];
  payments: PaymentHistoryRecord[];
  expenses: ExpenseRecord[];
  announcements: AnnouncementRecord[];
  reports: PublishedReportSnapshot[];
  settings: EventSettings[];
  auditLogs: AuditLogEntry[];
  supportTickets: SupportTicket[];
}

export function createEventContributeSeed(): EventContributeDataset {
  const evtId = 'evt_aburi_boateng';

  const users: UserProfile[] = [
    {
      uid: 'usr_abusuapanyin_owner',
      fullName: 'Nana Osei Boateng',
      email: 'osei.boateng@aburifamily.gh',
      platformRole: 'user',
      activeEventId: evtId,
      createdAt: '2026-09-20T08:00:00.000Z',
    },
    {
      uid: 'usr_adwoa_treasurer',
      fullName: 'Adwoa Nyarko',
      email: 'adwoa.nyarko@aburifamily.gh',
      platformRole: 'user',
      activeEventId: evtId,
      createdAt: '2026-09-20T08:10:00.000Z',
    },
    {
      uid: 'usr_yaw_organiser',
      fullName: 'Yaw Frimpong',
      email: 'yaw.frimpong@aburifamily.gh',
      platformRole: 'user',
      activeEventId: evtId,
      createdAt: '2026-09-20T08:15:00.000Z',
    },
    {
      uid: 'usr_akua_viewer',
      fullName: 'Akua Mansa',
      email: 'akua.mansa@aburifamily.gh',
      platformRole: 'user',
      activeEventId: evtId,
      createdAt: '2026-09-20T08:20:00.000Z',
    },
    {
      uid: 'usr_evt_admin',
      fullName: 'Sena Agbeko',
      email: 'support@eventcontribute.gh',
      platformRole: 'admin',
      activeEventId: null,
      createdAt: '2026-09-10T07:00:00.000Z',
    },
  ];

  const events: EventRecord[] = [
    {
      id: evtId,
      ownerUid: 'usr_abusuapanyin_owner',
      title: 'Celebration of Life — Late Opanyin Kwame Boateng',
      eventCategory: 'FUNERAL_THANKSGIVING',
      location: 'Aburi Presbyterian Park, Akuapem South',
      eventDate: '2026-11-14',
      honoreeOrTheme: 'Homecall & Thanksgiving Service (Aged 84)',
      defaultExpectedPerMemberPesewas: 30000, // GHS 300.00 base family levy
      targetBudgetPesewas: 1500000, // GHS 15,000.00 committee budget
      status: 'active',
      createdAt: '2026-09-20T08:00:00.000Z',
      updatedAt: '2026-10-25T10:00:00.000Z',
    },
  ];

  const eventMembers: EventMember[] = [
    {
      id: `${evtId}_usr_abusuapanyin_owner`,
      eventId: evtId,
      uid: 'usr_abusuapanyin_owner',
      fullName: 'Nana Osei Boateng',
      phone: '0244310922',
      memberEmail: 'osei.boateng@aburifamily.gh',
      familyOrGroupBranch: 'Family Head — Aburi Bretuo House',
      role: 'owner',
      expectedContributionPesewas: 100000, // GHS 1,000.00 senior family commitment
      active: true,
      addedByUid: 'usr_abusuapanyin_owner',
      createdAt: '2026-09-20T08:00:00.000Z',
      updatedAt: '2026-09-20T08:00:00.000Z',
    },
    {
      id: `${evtId}_usr_adwoa_treasurer`,
      eventId: evtId,
      uid: 'usr_adwoa_treasurer',
      fullName: 'Adwoa Nyarko',
      phone: '0544882210',
      memberEmail: 'adwoa.nyarko@aburifamily.gh',
      familyOrGroupBranch: 'Accra Family Branch',
      role: 'treasurer',
      expectedContributionPesewas: 50000, // GHS 500.00
      active: true,
      addedByUid: 'usr_abusuapanyin_owner',
      createdAt: '2026-09-20T08:12:00.000Z',
      updatedAt: '2026-09-20T08:12:00.000Z',
    },
    {
      id: `${evtId}_usr_yaw_organiser`,
      eventId: evtId,
      uid: 'usr_yaw_organiser',
      fullName: 'Yaw Frimpong',
      phone: '0207445566',
      memberEmail: 'yaw.frimpong@aburifamily.gh',
      familyOrGroupBranch: 'Tema Grandchildren Wing',
      role: 'organiser',
      expectedContributionPesewas: 30000, // GHS 300.00
      active: true,
      addedByUid: 'usr_abusuapanyin_owner',
      createdAt: '2026-09-20T08:16:00.000Z',
      updatedAt: '2026-09-20T08:16:00.000Z',
    },
    {
      id: `${evtId}_usr_akua_viewer`,
      eventId: evtId,
      uid: 'usr_akua_viewer',
      fullName: 'Akua Mansa',
      phone: '0277612390',
      memberEmail: 'akua.mansa@aburifamily.gh',
      familyOrGroupBranch: 'Koforidua Maternal Branch',
      role: 'viewer',
      expectedContributionPesewas: 30000, // GHS 300.00
      active: true,
      addedByUid: 'usr_abusuapanyin_owner',
      createdAt: '2026-09-20T08:22:00.000Z',
      updatedAt: '2026-09-20T08:22:00.000Z',
    },
  ];

  const organisers: EventOrganiser[] = [
    {
      id: `${evtId}_usr_abusuapanyin_owner`,
      eventId: evtId,
      uid: 'usr_abusuapanyin_owner',
      fullName: 'Nana Osei Boateng',
      committeeRole: 'Planning Committee Chair',
      role: 'owner',
      active: true,
      assignedByUid: 'usr_abusuapanyin_owner',
      createdAt: '2026-09-20T08:00:00.000Z',
      updatedAt: '2026-09-20T08:00:00.000Z',
    },
    {
      id: `${evtId}_usr_adwoa_treasurer`,
      eventId: evtId,
      uid: 'usr_adwoa_treasurer',
      fullName: 'Adwoa Nyarko',
      committeeRole: 'Finance & Nsawa Table Secretary',
      role: 'treasurer',
      active: true,
      assignedByUid: 'usr_abusuapanyin_owner',
      createdAt: '2026-09-20T08:12:00.000Z',
      updatedAt: '2026-09-20T08:12:00.000Z',
    },
    {
      id: `${evtId}_usr_yaw_organiser`,
      eventId: evtId,
      uid: 'usr_yaw_organiser',
      fullName: 'Yaw Frimpong',
      committeeRole: 'Grounds, Canopy & Protocol Lead',
      role: 'organiser',
      active: true,
      assignedByUid: 'usr_abusuapanyin_owner',
      createdAt: '2026-09-20T08:16:00.000Z',
      updatedAt: '2026-09-20T08:16:00.000Z',
    },
  ];

  // Promised Pledges (strictly separate from received money!)
  // - Yaw Frimpong pledged GHS 500.00 (50,000p > his 30,000p base levy -> total commitment 50,000p)
  // - External pledge from Aburi Old Boys 1998 Group: GHS 600.00 (60,000p)
  const pledges: PledgeRecord[] = [
    {
      id: 'plg_yaw_1',
      eventId: evtId,
      memberId: `${evtId}_usr_yaw_organiser`,
      contributorName: 'Yaw Frimpong',
      contributorPhone: '0207445566',
      entryType: 'PLEDGE',
      amountPesewas: 50000, // GHS 500.00 promised towards PA system
      dueDate: '2026-10-25',
      note: 'Promised towards sound & PA hire',
      reversesEntryId: null,
      reversalReason: null,
      recordedByUid: 'usr_adwoa_treasurer',
      recordedByName: 'Adwoa Nyarko',
      businessDate: '2026-10-05',
      createdAt: '2026-10-05T11:00:00.000Z',
    },
    {
      id: 'plg_old_boys_1',
      eventId: evtId,
      memberId: null,
      contributorName: 'Aburi Presby Old Students (1998 Batch)',
      contributorPhone: '0244558899',
      entryType: 'PLEDGE',
      amountPesewas: 60000, // GHS 600.00 external pledge
      dueDate: '2026-11-05',
      note: 'Year group wreath & refreshment support pledge',
      reversesEntryId: null,
      reversalReason: null,
      recordedByUid: 'usr_yaw_organiser',
      recordedByName: 'Yaw Frimpong',
      businessDate: '2026-10-12',
      createdAt: '2026-10-12T14:00:00.000Z',
    },
  ];

  // Actual Received Contributions:
  // - Nana Osei Boateng paid full GHS 1,000.00 (100,000p)
  // - Adwoa Nyarko paid full GHS 500.00 (50,000p)
  // - Yaw Frimpong paid partial GHS 200.00 (20,000p) of his GHS 500.00 pledge -> GHS 300.00 outstanding
  // - Akua Mansa has paid GHS 0.00 so far -> GHS 300.00 outstanding
  // - Walk-in sympathiser Elder Kwadwo Mensah gave GHS 250.00 (25,000p) unlinked nsawa support!
  const contributions: ContributionRecord[] = [
    {
      id: 'cnt_osei_1',
      eventId: evtId,
      memberId: `${evtId}_usr_abusuapanyin_owner`,
      contributorName: 'Nana Osei Boateng',
      contributorPhone: '0244310922',
      linkedPledgeId: null,
      entryType: 'CONTRIBUTION',
      amountPesewas: 100000,
      paymentId: 'pay_cnt_osei_1',
      channel: 'BANK_TRANSFER',
      receiptNumber: 'EC-2026-001',
      acknowledgementNote: 'Family head opening seed contribution',
      reversesEntryId: null,
      reversalReason: null,
      recordedByUid: 'usr_adwoa_treasurer',
      recordedByName: 'Adwoa Nyarko',
      businessDate: '2026-10-02',
      createdAt: '2026-10-02T09:30:00.000Z',
    },
    {
      id: 'cnt_adwoa_1',
      eventId: evtId,
      memberId: `${evtId}_usr_adwoa_treasurer`,
      contributorName: 'Adwoa Nyarko',
      contributorPhone: '0544882210',
      linkedPledgeId: null,
      entryType: 'CONTRIBUTION',
      amountPesewas: 50000,
      paymentId: 'pay_cnt_adwoa_1',
      channel: 'MOMO',
      receiptNumber: 'EC-2026-002',
      acknowledgementNote: 'Accra branch levy received via MTN MoMo',
      reversesEntryId: null,
      reversalReason: null,
      recordedByUid: 'usr_abusuapanyin_owner',
      recordedByName: 'Nana Osei Boateng',
      businessDate: '2026-10-06',
      createdAt: '2026-10-06T10:15:00.000Z',
    },
    {
      id: 'cnt_yaw_part_1',
      eventId: evtId,
      memberId: `${evtId}_usr_yaw_organiser`,
      contributorName: 'Yaw Frimpong',
      contributorPhone: '0207445566',
      linkedPledgeId: 'plg_yaw_1',
      entryType: 'CONTRIBUTION',
      amountPesewas: 20000,
      paymentId: 'pay_cnt_yaw_part_1',
      channel: 'MOMO',
      receiptNumber: 'EC-2026-003',
      acknowledgementNote: 'First instalment towards PA pledge',
      reversesEntryId: null,
      reversalReason: null,
      recordedByUid: 'usr_adwoa_treasurer',
      recordedByName: 'Adwoa Nyarko',
      businessDate: '2026-10-14',
      createdAt: '2026-10-14T16:00:00.000Z',
    },
    {
      id: 'cnt_walkin_kwadwo',
      eventId: evtId,
      memberId: null,
      contributorName: 'Elder Kwadwo Mensah (Aburi Presby Session)',
      contributorPhone: '0244771234',
      linkedPledgeId: null,
      entryType: 'CONTRIBUTION',
      amountPesewas: 25000,
      paymentId: 'pay_cnt_walkin_kwadwo',
      channel: 'CASH_TABLE',
      receiptNumber: 'EC-2026-004',
      acknowledgementNote: 'Sympathiser nsawa donation received during family visit',
      reversesEntryId: null,
      reversalReason: null,
      recordedByUid: 'usr_adwoa_treasurer',
      recordedByName: 'Adwoa Nyarko',
      businessDate: '2026-10-20',
      createdAt: '2026-10-20T17:10:00.000Z',
    },
  ];

  // Expenses:
  // - Canopy & Chairs deposit: GHS 650.00 (65,000p)
  // - Brochure & Poster printing: GHS 400.00 (40,000p)
  // Total Expenses = 105,000p; Total Received = 195,000p => Remaining Balance = 90,000p (GHS 900.00)
  const expenses: ExpenseRecord[] = [
    {
      id: 'exp_canopy_1',
      eventId: evtId,
      category: 'Canopy, Chairs & Mattresses',
      vendorName: 'Akuapem Royal Rentals',
      entryType: 'EXPENSE',
      amountPesewas: 65000,
      channel: 'MOMO',
      receiptRef: 'MOMO-INV-4410',
      reversesEntryId: null,
      reversalReason: null,
      recordedByUid: 'usr_adwoa_treasurer',
      recordedByName: 'Adwoa Nyarko',
      businessDate: '2026-10-18',
      createdAt: '2026-10-18T12:00:00.000Z',
    },
    {
      id: 'exp_printing_1',
      eventId: evtId,
      category: 'Tribute Brochure & Posters',
      vendorName: 'Kokomlemle FinePress Accra',
      entryType: 'EXPENSE',
      amountPesewas: 40000,
      channel: 'BANK_TRANSFER',
      receiptRef: 'GCB-TX-9012',
      reversesEntryId: null,
      reversalReason: null,
      recordedByUid: 'usr_adwoa_treasurer',
      recordedByName: 'Adwoa Nyarko',
      businessDate: '2026-10-22',
      createdAt: '2026-10-22T15:20:00.000Z',
    },
  ];

  const payments: PaymentHistoryRecord[] = [
    ...contributions.map((c) => ({
      id: c.paymentId,
      eventId: c.eventId,
      direction: 'INBOUND' as const,
      linkedRecordId: c.id,
      partyName: c.contributorName,
      amountPesewas: c.amountPesewas,
      channel: c.channel,
      referenceCode: c.receiptNumber,
      recordedByUid: c.recordedByUid,
      recordedByName: c.recordedByName,
      businessDate: c.businessDate,
      createdAt: c.createdAt,
    })),
    ...expenses.map((e) => ({
      id: `pay_${e.id}`,
      eventId: e.eventId,
      direction: 'OUTBOUND' as const,
      linkedRecordId: e.id,
      partyName: e.vendorName,
      amountPesewas: e.amountPesewas,
      channel: e.channel,
      referenceCode: e.receiptRef,
      recordedByUid: e.recordedByUid,
      recordedByName: e.recordedByName,
      businessDate: e.businessDate,
      createdAt: e.createdAt,
    })),
  ];

  const announcements: AnnouncementRecord[] = [
    {
      id: 'ann_1',
      eventId: evtId,
      title: 'Final Family Sitting & Attire Notice',
      body: 'Peaceful greetings to all family branches. Saturday burial service attire is Black & Red; Sunday Thanksgiving at Aburi Presby Chapel is Black & White. Tributes close this Friday at 5:00 PM.',
      audience: 'ALL_MEMBERS',
      pinned: true,
      postedByUid: 'usr_yaw_organiser',
      postedByName: 'Yaw Frimpong',
      createdAt: '2026-10-24T09:00:00.000Z',
      updatedAt: '2026-10-24T09:00:00.000Z',
    },
    {
      id: 'ann_2_committee',
      eventId: evtId,
      title: 'Nsawa Receipt Books Handover (Committee Only)',
      body: 'Finance & protocol officers will meet at 7:00 AM on Saturday to verify serialised nsawa receipt booklets before guests arrive.',
      audience: 'COMMITTEE_ONLY',
      pinned: false,
      postedByUid: 'usr_adwoa_treasurer',
      postedByName: 'Adwoa Nyarko',
      createdAt: '2026-10-25T18:00:00.000Z',
      updatedAt: '2026-10-25T18:00:00.000Z',
    },
  ];

  // Expected = 100,000 + 50,000 + 50,000 + 30,000 + 60,000 = 290,000p
  // Outstanding = 30,000 (Yaw) + 30,000 (Akua) + 60,000 (Old Boys) = 120,000p
  // Received = 195,000p (170,000 committed + 25,000 walk-in)
  // Expenses = 105,000p => Remaining = 90,000p
  const reports: PublishedReportSnapshot[] = [
    {
      id: 'rep_oct_interim',
      eventId: evtId,
      reportTitle: 'Interim Family Finance Reconciliation — Late October',
      asOfDate: '2026-10-25',
      expectedTotalPesewas: 290000,
      pledgedNetPesewas: 110000,
      receivedNetPesewas: 195000,
      outstandingTotalPesewas: 120000,
      expensesNetPesewas: 105000,
      remainingBalancePesewas: 90000,
      publishedByUid: 'usr_adwoa_treasurer',
      publishedByName: 'Adwoa Nyarko',
      createdAt: '2026-10-25T19:00:00.000Z',
    },
  ];

  const settings: EventSettings[] = [
    {
      eventId: evtId,
      aiWordingEnabled: false,
      showDonorAmountsToViewers: true,
      defaultAcknowledgementPrefix: 'Medaase paa from the Boateng Family',
      updatedByUid: 'usr_abusuapanyin_owner',
      updatedAt: '2026-09-20T08:00:00.000Z',
    },
  ];

  const auditLogs: AuditLogEntry[] = [
    {
      id: 'aud_evt_1',
      actorUid: 'usr_abusuapanyin_owner',
      actorName: 'Nana Osei Boateng',
      eventId: evtId,
      action: 'EVENT_CREATED',
      targetId: evtId,
      details: 'Created Celebration of Life — Late Opanyin Kwame Boateng',
      createdAt: '2026-09-20T08:00:00.000Z',
    },
    {
      id: 'aud_evt_2',
      actorUid: 'usr_adwoa_treasurer',
      actorName: 'Adwoa Nyarko',
      eventId: evtId,
      action: 'INTERIM_REPORT_PUBLISHED',
      targetId: 'rep_oct_interim',
      details: 'Published interim reconciliation (Remaining GHS 900.00)',
      createdAt: '2026-10-25T19:00:00.000Z',
    },
  ];

  const supportTickets: SupportTicket[] = [
    {
      id: 'tkt_evt_1',
      createdByUid: 'usr_abusuapanyin_owner',
      eventTitle: 'Celebration of Life — Late Opanyin Kwame Boateng',
      subject: 'Exporting final thanksgiving account sheet',
      message: 'Can family elders download CSV reconciliation after Sunday service?',
      status: 'open',
      resolutionNote: '',
      createdAt: '2026-10-26T09:00:00.000Z',
      updatedAt: '2026-10-26T09:00:00.000Z',
    },
  ];

  return {
    users,
    events,
    eventMembers,
    organisers,
    pledges,
    contributions,
    payments,
    expenses,
    announcements,
    reports,
    settings,
    auditLogs,
    supportTickets,
  };
}
