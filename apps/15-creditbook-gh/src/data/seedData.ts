import type {
  AuditLogEntry,
  Business,
  BusinessMember,
  BusinessSettings,
  CreditTransaction,
  Customer,
  PaymentEntry,
  ReminderRecord,
  SupportTicket,
  UserProfile,
} from '../types';

export interface CreditBookDataset {
  users: UserProfile[];
  businesses: Business[];
  businessMembers: BusinessMember[];
  customers: Customer[];
  creditTransactions: CreditTransaction[];
  payments: PaymentEntry[];
  reminders: ReminderRecord[];
  settings: BusinessSettings[];
  supportTickets: SupportTicket[];
  auditLogs: AuditLogEntry[];
}

export function createGhanaSeedDataset(): CreditBookDataset {
  const bizId = 'biz_abena_madina';
  const ownerUid = 'usr_abena_owner';
  const staffUid = 'usr_kwesi_staff';
  const adminUid = 'usr_platform_admin';

  return {
    users: [
      {
        uid: ownerUid,
        fullName: 'Abena Boateng',
        email: 'abena.boateng@madinastore.gh',
        platformRole: 'user',
        activeBusinessId: bizId,
        createdAt: '2026-09-01T08:00:00.000Z',
      },
      {
        uid: staffUid,
        fullName: 'Kwesi Mensah',
        email: 'kwesi.mensah@madinastore.gh',
        platformRole: 'user',
        activeBusinessId: bizId,
        createdAt: '2026-09-05T09:15:00.000Z',
      },
      {
        uid: adminUid,
        fullName: 'Nii Armah Tagoe',
        email: 'admin@creditbookgh.org',
        platformRole: 'admin',
        activeBusinessId: null,
        createdAt: '2026-09-01T07:30:00.000Z',
      },
    ],
    businesses: [
      {
        id: bizId,
        ownerUid,
        name: 'Abena Provision & Cold Store',
        category: 'Provision Shop & Cold Store',
        location: 'Madina Zongo Junction, Accra',
        phone: '0244512890',
        defaultDueDays: 14,
        status: 'active',
        createdAt: '2026-09-01T08:05:00.000Z',
        updatedAt: '2026-10-15T10:00:00.000Z',
      },
    ],
    businessMembers: [
      {
        id: `${bizId}_${ownerUid}`,
        businessId: bizId,
        uid: ownerUid,
        memberName: 'Abena Boateng',
        memberEmail: 'abena.boateng@madinastore.gh',
        role: 'owner',
        active: true,
        addedByUid: ownerUid,
        createdAt: '2026-09-01T08:05:00.000Z',
      },
      {
        id: `${bizId}_${staffUid}`,
        businessId: bizId,
        uid: staffUid,
        memberName: 'Kwesi Mensah',
        memberEmail: 'kwesi.mensah@madinastore.gh',
        role: 'staff',
        active: true,
        addedByUid: ownerUid,
        createdAt: '2026-09-05T09:15:00.000Z',
      },
    ],
    customers: [
      {
        id: 'cust_akosua_waakye',
        businessId: bizId,
        fullName: 'Auntie Akosua Osei (Waakye Joint)',
        phone: '0548123344',
        landmarkOrArea: 'Opposite Madina Taxi Rank, near Redco Flats',
        creditLimitPesewas: 150000, // GHS 1,500.00
        status: 'active',
        createdByUid: ownerUid,
        createdAt: '2026-09-10T08:30:00.000Z',
        updatedAt: '2026-10-20T09:00:00.000Z',
      },
      {
        id: 'cust_kofi_asante',
        businessId: bizId,
        fullName: 'Kofi Asante',
        phone: '0207991122',
        landmarkOrArea: 'Adenta Housing Down, Blue Gate',
        creditLimitPesewas: 80000, // GHS 800.00
        status: 'active',
        createdByUid: ownerUid,
        createdAt: '2026-09-14T11:00:00.000Z',
        updatedAt: '2026-10-18T14:20:00.000Z',
      },
      {
        id: 'cust_hajia_fati',
        businessId: bizId,
        fullName: 'Hajia Fati Ibrahim (Catering)',
        phone: '0553048899',
        landmarkOrArea: 'Madina Estates Mosque Road',
        creditLimitPesewas: 250000, // GHS 2,500.00
        status: 'active',
        createdByUid: staffUid,
        createdAt: '2026-09-22T15:10:00.000Z',
        updatedAt: '2026-10-28T16:45:00.000Z',
      },
      {
        id: 'cust_yaw_mensah',
        businessId: bizId,
        fullName: 'Yaw Darko',
        phone: '0276445511',
        landmarkOrArea: 'Atomic Junction Trotro Station',
        creditLimitPesewas: 50000, // GHS 500.00
        status: 'active',
        createdByUid: ownerUid,
        createdAt: '2026-10-01T10:00:00.000Z',
        updatedAt: '2026-10-25T12:00:00.000Z',
      },
    ],
    creditTransactions: [
      {
        id: 'ctx_001',
        businessId: bizId,
        customerId: 'cust_akosua_waakye',
        entryType: 'CREDIT',
        amountPesewas: 95000, // GHS 950.00
        itemsSummary: '1 carton frozen chicken thighs, 2x 5L Frytol cooking oil',
        dueDate: '2026-10-12',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: ownerUid,
        recordedByName: 'Abena Boateng',
        businessDate: '2026-10-02',
        createdAt: '2026-10-02T07:45:00.000Z',
      },
      {
        id: 'ctx_002',
        businessId: bizId,
        customerId: 'cust_kofi_asante',
        entryType: 'CREDIT',
        amountPesewas: 42500, // GHS 425.00
        itemsSummary: '1x 25kg Cindy Perfume Rice, 1 crate eggs, 4 tins Ideal Milk',
        dueDate: '2026-10-18',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: staffUid,
        recordedByName: 'Kwesi Mensah',
        businessDate: '2026-10-08',
        createdAt: '2026-10-08T17:15:00.000Z',
      },
      {
        id: 'ctx_003',
        businessId: bizId,
        customerId: 'cust_hajia_fati',
        entryType: 'CREDIT',
        amountPesewas: 138000, // GHS 1,380.00
        itemsSummary: '2 cartons Titus sardines, 2 bags 25kg Royal Aroma Rice',
        dueDate: '2026-11-06',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: ownerUid,
        recordedByName: 'Abena Boateng',
        businessDate: '2026-10-27',
        createdAt: '2026-10-27T09:30:00.000Z',
      },
      {
        id: 'ctx_004',
        businessId: bizId,
        customerId: 'cust_yaw_mensah',
        entryType: 'CREDIT',
        amountPesewas: 18000, // GHS 180.00
        itemsSummary: '1x 5kg Gino Rice, 2 tins Gino Tomato Mix, Milo 400g',
        dueDate: '2026-10-24',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: staffUid,
        recordedByName: 'Kwesi Mensah',
        businessDate: '2026-10-15',
        createdAt: '2026-10-15T13:10:00.000Z',
      },
    ],
    payments: [
      {
        id: 'pay_001',
        businessId: bizId,
        customerId: 'cust_akosua_waakye',
        entryType: 'PAYMENT',
        amountPesewas: 40000, // GHS 400.00 partial MoMo payment -> leaves GHS 550.00 overdue!
        method: 'MOMO',
        referenceNote: 'MTN MoMo TxID 3891204411',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: ownerUid,
        recordedByName: 'Abena Boateng',
        businessDate: '2026-10-14',
        createdAt: '2026-10-14T15:20:00.000Z',
      },
      {
        id: 'pay_002',
        businessId: bizId,
        customerId: 'cust_yaw_mensah',
        entryType: 'PAYMENT',
        amountPesewas: 18000, // Settled in full
        method: 'CASH',
        referenceNote: 'Paid cash at counter',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: staffUid,
        recordedByName: 'Kwesi Mensah',
        businessDate: '2026-10-22',
        createdAt: '2026-10-22T18:05:00.000Z',
      },
      {
        id: 'pay_003',
        businessId: bizId,
        customerId: 'cust_hajia_fati',
        entryType: 'PAYMENT',
        amountPesewas: 50000, // GHS 500.00 deposit paid today
        method: 'MOMO',
        referenceNote: 'Telecel Cash Ref 771029',
        reversesEntryId: null,
        reversalReason: null,
        recordedByUid: ownerUid,
        recordedByName: 'Abena Boateng',
        businessDate: '2026-10-29',
        createdAt: '2026-10-29T08:40:00.000Z',
      },
    ],
    reminders: [
      {
        id: 'rem_001',
        businessId: bizId,
        customerId: 'cust_akosua_waakye',
        channel: 'WHATSAPP',
        messageText:
          'Akwaaba Auntie Akosua Osei, warm greetings from Abena Provision & Cold Store. Gentle reminder of your remaining credit balance of GHS 550.00. Medaase!',
        snapshotBalancePesewas: 55000,
        createdByUid: ownerUid,
        createdAt: '2026-10-25T09:00:00.000Z',
      },
    ],
    settings: [
      {
        businessId: bizId,
        politeReminderTone: 'FRIENDLY_GHANA',
        overdueGraceDays: 0,
        aiWordingEnabled: false,
        updatedByUid: ownerUid,
        updatedAt: '2026-10-01T08:00:00.000Z',
      },
    ],
    supportTickets: [
      {
        id: 'tkt_001',
        createdByUid: ownerUid,
        businessName: 'Abena Provision & Cold Store',
        subject: 'Adding a second shop attendant email',
        message: 'Please can my weekend attendant sign in with her Gmail account on Android?',
        status: 'open',
        resolutionNote: '',
        createdAt: '2026-10-28T11:30:00.000Z',
        updatedAt: '2026-10-28T11:30:00.000Z',
      },
    ],
    auditLogs: [
      {
        id: 'aud_001',
        actorUid: ownerUid,
        actorName: 'Abena Boateng',
        businessId: bizId,
        action: 'STAFF_ROLE_GRANTED',
        targetId: staffUid,
        details: 'Added Kwesi Mensah as staff member for Abena Provision & Cold Store',
        createdAt: '2026-09-05T09:15:00.000Z',
      },
    ],
  };
}
