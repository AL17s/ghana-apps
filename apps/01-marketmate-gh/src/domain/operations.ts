import {
  assertNonNegativePesewas,
  assertPositivePesewas,
  daysOverdue,
  todayAccraDate,
} from '@ghana-apps/core';
import type {
  CreditPaymentEntry,
  Customer,
  CustomerCreditEntry,
  ExpenseRecord,
  InventoryTransaction,
  Product,
  ProductVariant,
  SaleItem,
  SaleRecord,
} from '../types';

/**
 * Pure deterministic engine for MarketMate GH.
 * Rules:
 * 1. Stock on hand is ALWAYS derived from inventory_transactions, never overwritten.
 * 2. Sale totals & gross profit use unitPriceSnapshotPesewas & unitCostSnapshotPesewas taken at sale time,
 *    so editing product prices later NEVER changes historical sales!
 */

export interface VariantStockView {
  product: Product;
  variant: ProductVariant;
  stockOnHand: number;
  isLowStock: boolean;
}

export function deriveStockMap(
  inventoryTxs: readonly InventoryTransaction[]
): Map<string, number> {
  const map = new Map<string, number>();
  for (const tx of inventoryTxs) {
    if (!Number.isSafeInteger(tx.quantityDelta) || tx.quantityDelta === 0) {
      throw new Error(`Invalid inventory quantityDelta on ${tx.id}`);
    }
    const prev = map.get(tx.variantId) ?? 0;
    map.set(tx.variantId, prev + tx.quantityDelta);
  }
  return map;
}

export function deriveCatalogueStock(
  products: readonly Product[],
  variants: readonly ProductVariant[],
  inventoryTxs: readonly InventoryTransaction[]
): VariantStockView[] {
  const stockMap = deriveStockMap(inventoryTxs);
  const prodMap = new Map(products.map((p) => [p.id, p]));
  const result: VariantStockView[] = [];

  for (const variant of variants) {
    const product = prodMap.get(variant.productId);
    if (!product) continue;
    const stockOnHand = stockMap.get(variant.id) ?? 0;
    const isLowStock =
      product.status === 'active' &&
      variant.status === 'active' &&
      stockOnHand <= variant.lowStockThreshold;
    result.push({ product, variant, stockOnHand, isLowStock });
  }
  return result;
}

export interface CartDraftLine {
  product: Product;
  variant: ProductVariant;
  quantity: number;
}

export interface ComputedSaleDraft {
  totalPesewas: number;
  estimatedGrossProfitPesewas: number;
  totalQuantity: number;
  snapshots: Array<{
    productId: string;
    variantId: string;
    productNameSnapshot: string;
    variantLabelSnapshot: string;
    quantity: number;
    unitPriceSnapshotPesewas: number;
    unitCostSnapshotPesewas: number;
    lineTotalPesewas: number;
  }>;
}

export function computeSaleFromCart(lines: readonly CartDraftLine[]): ComputedSaleDraft {
  if (lines.length === 0) {
    throw new Error('Add at least one item to the sale.');
  }
  let totalPesewas = 0;
  let estimatedGrossProfitPesewas = 0;
  let totalQuantity = 0;
  const snapshots: ComputedSaleDraft['snapshots'] = [];

  for (const line of lines) {
    if (!Number.isSafeInteger(line.quantity) || line.quantity <= 0) {
      throw new Error(`Quantity for ${line.product.name} must be a positive whole number.`);
    }
    assertPositivePesewas(line.variant.sellingPricePesewas, 'Selling price');
    assertNonNegativePesewas(line.variant.costPricePesewas, 'Cost price');

    const lineTotalPesewas = line.quantity * line.variant.sellingPricePesewas;
    const lineCostPesewas = line.quantity * line.variant.costPricePesewas;

    totalPesewas += lineTotalPesewas;
    estimatedGrossProfitPesewas += lineTotalPesewas - lineCostPesewas;
    totalQuantity += line.quantity;

    snapshots.push({
      productId: line.product.id,
      variantId: line.variant.id,
      productNameSnapshot: line.product.name,
      variantLabelSnapshot: line.variant.variantLabel,
      quantity: line.quantity,
      unitPriceSnapshotPesewas: line.variant.sellingPricePesewas,
      unitCostSnapshotPesewas: line.variant.costPricePesewas,
      lineTotalPesewas,
    });
  }

  return {
    totalPesewas,
    estimatedGrossProfitPesewas,
    totalQuantity,
    snapshots,
  };
}

/**
 * Recomputes historical sale total strictly from stored sale_items snapshots.
 */
export function computeStoredSaleTotals(items: readonly SaleItem[]): {
  revenuePesewas: number;
  costOfGoodsPesewas: number;
  grossProfitPesewas: number;
} {
  let revenuePesewas = 0;
  let costOfGoodsPesewas = 0;
  for (const item of items) {
    const expectedLine = item.quantity * item.unitPriceSnapshotPesewas;
    revenuePesewas += expectedLine;
    costOfGoodsPesewas += item.quantity * item.unitCostSnapshotPesewas;
  }
  return {
    revenuePesewas,
    costOfGoodsPesewas,
    grossProfitPesewas: revenuePesewas - costOfGoodsPesewas,
  };
}

export interface CustomerCreditSummary {
  customer: Customer;
  creditIssuedPesewas: number;
  paymentsReceivedPesewas: number;
  balancePesewas: number;
  earliestUnpaidDueDate: string | null;
  isOverdue: boolean;
  daysOverdueCount: number;
}

export function deriveCustomerCredits(
  customers: readonly Customer[],
  creditEntries: readonly CustomerCreditEntry[],
  paymentEntries: readonly CreditPaymentEntry[],
  referenceDate = todayAccraDate()
): CustomerCreditSummary[] {
  return customers.map((customer) => {
    const cEntries = creditEntries.filter((e) => e.customerId === customer.id);
    const pEntries = paymentEntries.filter((p) => p.customerId === customer.id);

    let creditIssuedPesewas = 0;
    for (const c of cEntries) {
      creditIssuedPesewas += c.entryType === 'CREDIT' ? c.amountPesewas : -c.amountPesewas;
    }
    let paymentsReceivedPesewas = 0;
    for (const p of pEntries) {
      paymentsReceivedPesewas += p.entryType === 'PAYMENT' ? p.amountPesewas : -p.amountPesewas;
    }

    const balancePesewas = creditIssuedPesewas - paymentsReceivedPesewas;

    const sortedCredits = cEntries
      .filter((c) => c.entryType === 'CREDIT')
      .slice()
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    let pool = Math.max(0, paymentsReceivedPesewas);
    let earliestUnpaidDueDate: string | null = null;
    if (balancePesewas > 0) {
      for (const c of sortedCredits) {
        if (pool >= c.amountPesewas) {
          pool -= c.amountPesewas;
        } else {
          earliestUnpaidDueDate = c.dueDate;
          break;
        }
      }
    }

    const daysOverdueCount =
      balancePesewas > 0 && earliestUnpaidDueDate
        ? daysOverdue(earliestUnpaidDueDate, referenceDate)
        : 0;

    return {
      customer,
      creditIssuedPesewas,
      paymentsReceivedPesewas,
      balancePesewas,
      earliestUnpaidDueDate,
      isOverdue: daysOverdueCount > 0,
      daysOverdueCount,
    };
  });
}

export interface BestSellerItem {
  variantId: string;
  label: string;
  unitsSold: number;
  revenuePesewas: number;
  grossProfitPesewas: number;
}

export interface MerchantPeriodReport {
  label: string;
  salesCount: number;
  revenuePesewas: number;
  cashAndMomoCollectedPesewas: number;
  creditIssuedOnSalesPesewas: number;
  grossProfitEstimatePesewas: number;
  expensesPesewas: number;
  netOperatingEstimatePesewas: number;
  bestSellers: BestSellerItem[];
}

export function computeMerchantReport(params: {
  label: string;
  fromDateInclusive: string; // YYYY-MM-DD
  toDateInclusive: string; // YYYY-MM-DD
  sales: readonly SaleRecord[];
  saleItems: readonly SaleItem[];
  expenses: readonly ExpenseRecord[];
}): MerchantPeriodReport {
  const matchingSales = params.sales.filter(
    (s) => s.businessDate >= params.fromDateInclusive && s.businessDate <= params.toDateInclusive
  );
  const matchingSaleIds = new Set(matchingSales.map((s) => s.id));
  const matchingItems = params.saleItems.filter((item) => matchingSaleIds.has(item.saleId));
  const matchingExpenses = params.expenses.filter(
    (e) => e.businessDate >= params.fromDateInclusive && e.businessDate <= params.toDateInclusive
  );

  const { revenuePesewas, grossProfitPesewas } = computeStoredSaleTotals(matchingItems);

  let cashAndMomoCollectedPesewas = 0;
  let creditIssuedOnSalesPesewas = 0;
  for (const s of matchingSales) {
    cashAndMomoCollectedPesewas += s.amountPaidPesewas;
    creditIssuedOnSalesPesewas += s.creditAmountPesewas;
  }

  let expensesPesewas = 0;
  for (const e of matchingExpenses) {
    expensesPesewas += e.amountPesewas;
  }

  const byVariant = new Map<string, BestSellerItem>();
  for (const item of matchingItems) {
    const existing = byVariant.get(item.variantId) ?? {
      variantId: item.variantId,
      label: `${item.productNameSnapshot} (${item.variantLabelSnapshot})`,
      unitsSold: 0,
      revenuePesewas: 0,
      grossProfitPesewas: 0,
    };
    const rev = item.quantity * item.unitPriceSnapshotPesewas;
    const cost = item.quantity * item.unitCostSnapshotPesewas;
    existing.unitsSold += item.quantity;
    existing.revenuePesewas += rev;
    existing.grossProfitPesewas += rev - cost;
    byVariant.set(item.variantId, existing);
  }

  const bestSellers = Array.from(byVariant.values()).sort(
    (a, b) => b.unitsSold - a.unitsSold || b.revenuePesewas - a.revenuePesewas
  );

  return {
    label: params.label,
    salesCount: matchingSales.length,
    revenuePesewas,
    cashAndMomoCollectedPesewas,
    creditIssuedOnSalesPesewas,
    grossProfitEstimatePesewas: grossProfitPesewas,
    expensesPesewas,
    netOperatingEstimatePesewas: grossProfitPesewas - expensesPesewas,
    bestSellers,
  };
}
