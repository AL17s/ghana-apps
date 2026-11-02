export type PlatformRole = 'user' | 'admin';
export type SusuGroupRole = 'owner' | 'treasurer' | 'member';
export type SusuGroupType = 'ROTATING_SUSU' | 'WELFARE_ASSOCIATION' | 'INDIVIDUAL_COLLECTOR';
export type SusuFrequency = 'DAILY' | 'WEEKLY' | 'MONTHLY';
export type RecordChannel = 'CASH_RECORD' | 'MOMO_RECORD' | 'BANK_SLIP_RECORD';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  platformRole: PlatformRole;
  activeGroupId: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface SusuGroup {
  id: string;
  ownerUid: string;
  name: string;
  groupType: SusuGroupType;
  location: string;
  cycleName: string;
  frequency: SusuFrequency;
  standardContributionPesewas: number;
  custodyDisclaimerAccepted: boolean;
  status: 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface SusuGroupMember {
  id: string; // {groupId}_{uid} when uid != null, else {groupId}_{rosterKey}
  groupId: string;
  uid: string | null;
  memberName: string;
  phone: string;
  memberEmail: string;
  role: SusuGroupRole;
  rotationOrder: number;
  active: boolean;
  addedByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface SusuScheduleItem {
  id: string;
  groupId: string;
  scheduleType: 'CONTRIBUTION_PERIOD' | 'PAYOUT_TURN';
  periodCode: string;
  label: string;
  dueDate: string; // YYYY-MM-DD
  expectedAmountPesewas: number;
  beneficiaryMemberId: string | null;
  beneficiaryName: string | null;
  rotationOrder: number;
  status: 'scheduled' | 'completed' | 'cancelled';
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContributionRecord {
  id: string;
  groupId: string;
  memberId: string;
  memberName: string;
  scheduleId: string | null;
  periodCode: string;
  entryType: 'CONTRIBUTION' | 'CONTRIBUTION_REVERSAL';
  amountPesewas: number;
  paymentId: string;
  method: RecordChannel;
  receiptRef: string;
  reversesEntryId: string | null;
  reversalReason: string | null;
  recordedByUid: string;
  recordedByName: string;
  businessDate: string; // YYYY-MM-DD
  createdAt: string;
}

export interface PaymentReceiptLog {
  id: string;
  groupId: string;
  memberId: string;
  memberName: string;
  direction: 'INBOUND_RECORD' | 'OUTBOUND_RECORD' | 'REVERSAL_RECORD';
  linkedLedgerId: string;
  amountPesewas: number;
  channel: RecordChannel;
  externalReference: string;
  recordedByUid: string;
  recordedByName: string;
  businessDate: string; // YYYY-MM-DD
  createdAt: string;
}

export interface PayoutRecord {
  id: string;
  groupId: string;
  beneficiaryMemberId: string;
  beneficiaryName: string;
  scheduleId: string | null;
  entryType: 'PAYOUT' | 'PAYOUT_REVERSAL';
  amountPesewas: number;
  method: RecordChannel;
  witnessNote: string;
  reversesEntryId: string | null;
  reversalReason: string | null;
  recordedByUid: string;
  recordedByName: string;
  businessDate: string; // YYYY-MM-DD
  createdAt: string;
}

export interface SusuGroupSettings {
  groupId: string;
  allowMemberDirectoryView: boolean;
  gracePeriodDays: number;
  nonCustodialBannerAck: boolean;
  updatedByUid: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorName: string;
  groupId: string | null;
  action: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  createdByUid: string;
  groupName: string;
  subject: string;
  message: string;
  status: 'open' | 'in_review' | 'resolved';
  resolutionNote: string;
  createdAt: string;
  updatedAt: string;
}
