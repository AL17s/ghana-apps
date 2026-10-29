export type PlatformRole = 'user' | 'admin';
export type MerchantRole = 'owner' | 'manager' | 'staff';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  platformRole: PlatformRole;
  activeBusinessId: string | null;
  onboardingCompleted?: boolean;
  createdAt: string;
}

export interface Business {
  id: string;
  ownerUid: string;
  name: string;
  businessType: string;
  location: string;
  phone: string;
  defaultLowStockThreshold: number;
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
  role: MerchantRole;
  active: boolean;
  addedByUid: string;
  createdAt: string;
}

export interface Product {
  id: string;
  businessId: string;
  name: string;
  category: string;
  status: 'active' | 'archived';
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProductVariant {
  id: string;
  businessId: string;
  productId: string;
  sku: string;
  variantLabel: string;
  sellingPricePesewas: number;
  costPricePesewas: number;
  lowStockThreshold: number;
  status: 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export type InventoryTxType = 'RESTOCK' | 'SALE_OUT' | 'ADJUSTMENT' | 'RETURN_IN';

export interface InventoryTransaction {
  id: string;
  businessId: string;
  productId: string;
  variantId: string;
  txType: InventoryTxType;
  quantityDelta: number; // integer != 0
  reason: string;
  referenceSaleId: string | null;
  supplierId: string | null;
  recordedByUid: string;
  recordedByName: string;
  businessDate: string;
  createdAt: string;
}

export type SalePaymentMode = 'CASH' | 'MOMO' | 'CREDIT' | 'PARTIAL_CREDIT';

export interface SaleRecord {
  id: string;
  businessId: string;
  customerId: string | null;
  paymentMode: SalePaymentMode;
  totalPesewas: number;
  amountPaidPesewas: number;
  creditAmountPesewas: number;
  itemCount: number;
  recordedByUid: string;
  recordedByName: string;
  businessDate: string;
  createdAt: string;
}

export interface SaleItem {
  id: string;
  businessId: string;
  saleId: string;
  productId: string;
  variantId: string;
  productNameSnapshot: string;
  variantLabelSnapshot: string;
  quantity: number;
  unitPriceSnapshotPesewas: number;
  unitCostSnapshotPesewas: number;
  lineTotalPesewas: number;
  createdAt: string;
}

export interface ExpenseRecord {
  id: string;
  businessId: string;
  category: string;
  amountPesewas: number;
  paymentMethod: 'CASH' | 'MOMO' | 'BANK_TRANSFER';
  description: string;
  recordedByUid: string;
  recordedByName: string;
  businessDate: string;
  createdAt: string;
}

export interface Customer {
  id: string;
  businessId: string;
  fullName: string;
  phone: string;
  area: string;
  status: 'active' | 'archived';
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerCreditEntry {
  id: string;
  businessId: string;
  customerId: string;
  saleId: string | null;
  entryType: 'CREDIT' | 'CREDIT_REVERSAL';
  amountPesewas: number;
  dueDate: string;
  note: string;
  recordedByUid: string;
  businessDate: string;
  createdAt: string;
}

export interface CreditPaymentEntry {
  id: string;
  businessId: string;
  customerId: string;
  entryType: 'PAYMENT' | 'PAYMENT_REVERSAL';
  amountPesewas: number;
  method: 'CASH' | 'MOMO' | 'BANK_TRANSFER';
  referenceNote: string;
  recordedByUid: string;
  recordedByName: string;
  businessDate: string;
  createdAt: string;
}

export interface Supplier {
  id: string;
  businessId: string;
  name: string;
  contactPerson: string;
  phone: string;
  marketArea: string;
  suppliedCategories: string;
  status: 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  businessId: string;
  type: 'LOW_STOCK' | 'OVERDUE_CREDIT' | 'SYSTEM';
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface MerchantSettings {
  businessId: string;
  aiAssistantEnabled: boolean;
  expenseCategories: string[];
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
