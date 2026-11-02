export type PlatformRole = 'user' | 'admin';
export type EventMemberRole = 'owner' | 'treasurer' | 'organiser' | 'viewer';
export type EventCategory =
  | 'FUNERAL_THANKSGIVING'
  | 'CHURCH_HARVEST'
  | 'WEDDING_DOWRY'
  | 'OLD_STUDENTS_REUNION'
  | 'COMMUNITY_DEVELOPMENT';
export type PaymentChannel = 'MOMO' | 'CASH_TABLE' | 'BANK_TRANSFER';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  platformRole: PlatformRole;
  activeEventId: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface EventRecord {
  id: string;
  ownerUid: string;
  title: string;
  eventCategory: EventCategory;
  location: string;
  eventDate: string; // YYYY-MM-DD
  honoreeOrTheme: string;
  defaultExpectedPerMemberPesewas: number;
  targetBudgetPesewas: number;
  status: 'active' | 'concluded' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface EventMember {
  id: string; // {eventId}_{uid} when uid != null, else {eventId}_{rosterKey}
  eventId: string;
  uid: string | null;
  fullName: string;
  phone: string;
  memberEmail: string;
  familyOrGroupBranch: string;
  role: EventMemberRole;
  expectedContributionPesewas: number;
  active: boolean;
  addedByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface EventOrganiser {
  id: string; // {eventId}_{uid}
  eventId: string;
  uid: string;
  fullName: string;
  committeeRole: string;
  role: 'owner' | 'treasurer' | 'organiser';
  active: boolean;
  assignedByUid: string;
  createdAt: string;
  updatedAt: string;
}

/** Promised commitment ONLY — never treated as received cash/MoMo */
export interface PledgeRecord {
  id: string;
  eventId: string;
  memberId: string | null;
  contributorName: string;
  contributorPhone: string;
  entryType: 'PLEDGE' | 'PLEDGE_REVERSAL';
  amountPesewas: number;
  dueDate: string; // YYYY-MM-DD
  note: string;
  reversesEntryId: string | null;
  reversalReason: string | null;
  recordedByUid: string;
  recordedByName: string;
  businessDate: string; // YYYY-MM-DD
  createdAt: string;
}

/** Actual money received ONLY — strictly separate from PledgeRecord */
export interface ContributionRecord {
  id: string;
  eventId: string;
  memberId: string | null;
  contributorName: string;
  contributorPhone: string;
  linkedPledgeId: string | null;
  entryType: 'CONTRIBUTION' | 'CONTRIBUTION_REVERSAL';
  amountPesewas: number;
  paymentId: string;
  channel: PaymentChannel;
  receiptNumber: string;
  acknowledgementNote: string;
  reversesEntryId: string | null;
  reversalReason: string | null;
  recordedByUid: string;
  recordedByName: string;
  businessDate: string; // YYYY-MM-DD
  createdAt: string;
}

export interface PaymentHistoryRecord {
  id: string;
  eventId: string;
  direction: 'INBOUND' | 'OUTBOUND' | 'REVERSAL';
  linkedRecordId: string;
  partyName: string;
  amountPesewas: number;
  channel: PaymentChannel;
  referenceCode: string;
  recordedByUid: string;
  recordedByName: string;
  businessDate: string; // YYYY-MM-DD
  createdAt: string;
}

export interface ExpenseRecord {
  id: string;
  eventId: string;
  category: string;
  vendorName: string;
  entryType: 'EXPENSE' | 'EXPENSE_REVERSAL';
  amountPesewas: number;
  channel: PaymentChannel;
  receiptRef: string;
  reversesEntryId: string | null;
  reversalReason: string | null;
  recordedByUid: string;
  recordedByName: string;
  businessDate: string; // YYYY-MM-DD
  createdAt: string;
}

export interface AnnouncementRecord {
  id: string;
  eventId: string;
  title: string;
  body: string;
  audience: 'ALL_MEMBERS' | 'COMMITTEE_ONLY';
  pinned: boolean;
  postedByUid: string;
  postedByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublishedReportSnapshot {
  id: string;
  eventId: string;
  reportTitle: string;
  asOfDate: string; // YYYY-MM-DD
  expectedTotalPesewas: number;
  pledgedNetPesewas: number;
  receivedNetPesewas: number;
  outstandingTotalPesewas: number;
  expensesNetPesewas: number;
  remainingBalancePesewas: number;
  publishedByUid: string;
  publishedByName: string;
  createdAt: string;
}

export interface EventSettings {
  eventId: string;
  aiWordingEnabled: boolean;
  showDonorAmountsToViewers: boolean;
  defaultAcknowledgementPrefix: string;
  updatedByUid: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorName: string;
  eventId: string | null;
  action: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  createdByUid: string;
  eventTitle: string;
  subject: string;
  message: string;
  status: 'open' | 'in_review' | 'resolved';
  resolutionNote: string;
  createdAt: string;
  updatedAt: string;
}
