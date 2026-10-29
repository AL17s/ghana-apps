export type PlatformRole = 'user' | 'admin';
export type BusinessRole = 'owner' | 'staff';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  platformRole: PlatformRole;
  activeBusinessId: string | null;
  createdAt: string;
}

export interface Business {
  id: string;
  ownerUid: string;
  name: string;
  category: string;
  location: string;
  phone: string;
  defaultDueDays: number;
  status: 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface BusinessMember {
  id: string; // {businessId}_{uid}
  businessId: string;
  uid: string;
  memberName: string;
  memberEmail: string;
  role: BusinessRole;
  active: boolean;
  addedByUid: string;
  createdAt: string;
}

export interface Customer {
  id: string;
  businessId: string;
  fullName: string;
  phone: string;
  landmarkOrArea: string;
  creditLimitPesewas: number;
  status: 'active' | 'archived';
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export type CreditEntryType = 'CREDIT' | 'CREDIT_REVERSAL';

export interface CreditTransaction {
  id: string;
  businessId: string;
  customerId: string;
  entryType: CreditEntryType;
  amountPesewas: number; // positive integer > 0
  itemsSummary: string;
  dueDate: string; // YYYY-MM-DD (Africa/Accra)
  reversesEntryId: string | null;
  reversalReason: string | null;
  recordedByUid: string;
  recordedByName: string;
  businessDate: string; // YYYY-MM-DD
  createdAt: string;
}

export type PaymentEntryType = 'PAYMENT' | 'PAYMENT_REVERSAL';
export type PaymentMethod = 'CASH' | 'MOMO' | 'BANK_TRANSFER';

export interface PaymentEntry {
  id: string;
  businessId: string;
  customerId: string;
  entryType: PaymentEntryType;
  amountPesewas: number; // positive integer > 0
  method: PaymentMethod;
  referenceNote: string;
  reversesEntryId: string | null;
  reversalReason: string | null;
  recordedByUid: string;
  recordedByName: string;
  businessDate: string; // YYYY-MM-DD
  createdAt: string;
}

export type ReminderChannel = 'WHATSAPP' | 'SMS' | 'CALL_LOG';

export interface ReminderRecord {
  id: string;
  businessId: string;
  customerId: string;
  channel: ReminderChannel;
  messageText: string;
  snapshotBalancePesewas: number;
  createdByUid: string;
  createdAt: string;
}

export interface BusinessSettings {
  businessId: string;
  politeReminderTone: 'FORMAL' | 'FRIENDLY_GHANA';
  overdueGraceDays: number;
  aiWordingEnabled: boolean;
  updatedByUid: string;
  updatedAt: string;
}

export interface SupportTicket {
  id: string;
  createdByUid: string;
  businessName: string;
  subject: string;
  message: string;
  status: 'open' | 'in_review' | 'resolved';
  resolutionNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorName: string;
  businessId: string | null;
  action: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface LedgerTimelineItem {
  id: string;
  kind: 'CREDIT' | 'CREDIT_REVERSAL' | 'PAYMENT' | 'PAYMENT_REVERSAL';
  amountPesewas: number;
  signedDeltaPesewas: number; // + increases customer debt, - reduces debt
  runningBalancePesewas: number;
  description: string;
  dueDate?: string;
  method?: PaymentMethod;
  reversesEntryId: string | null;
  reversalReason: string | null;
  recordedByName: string;
  businessDate: string;
  createdAt: string;
  alreadyReversed: boolean;
}

export interface DerivedCustomerSummary {
  customer: Customer;
  netCreditIssuedPesewas: number;
  netPaymentsReceivedPesewas: number;
  balancePesewas: number; // > 0 means customer owes the business
  earliestUnpaidDueDate: string | null;
  isOverdue: boolean;
  maxDaysOverdue: number;
  lastActivityAt: string;
}
