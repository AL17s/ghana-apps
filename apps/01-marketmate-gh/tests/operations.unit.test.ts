import { describe, expect, it } from 'vitest';
import {
  computeMerchantReport,
  computeSaleFromCart,
  computeStoredSaleTotals,
  deriveCatalogueStock,
  deriveCustomerCredits,
} from '../src/domain/operations';
import { askGebBusinessAssistant } from '../src/services/gebAssistantService';
import type {
  CreditPaymentEntry,
  Customer,
  CustomerCreditEntry,
  InventoryTransaction,
  Product,
  ProductVariant,
  SaleItem,
  SaleRecord,
} from '../src/types';

describe('MarketMate GH — Derived Stock, Immutable Price Snapshots & Reports', () => {
  const riceProduct: Product = {
    id: 'prd_rice',
    businessId: 'biz_1',
    name: 'Royal Aroma Rice',
    category: 'Grains',
    status: 'active',
    createdByUid: 'owner_1',
    createdAt: '2026-10-01T08:00:00.000Z',
    updatedAt: '2026-10-01T08:00:00.000Z',
  };

  const riceVariant: ProductVariant = {
    id: 'var_rice_5kg',
    businessId: 'biz_1',
    productId: 'prd_rice',
    sku: 'RICE-5KG',
    variantLabel: '5kg Bag',
    sellingPricePesewas: 13000, // GHS 130.00 at original sale time
    costPricePesewas: 10500, // GHS 105.00
    lowStockThreshold: 5,
    status: 'active',
    createdAt: '2026-10-01T08:00:00.000Z',
    updatedAt: '2026-10-01T08:00:00.000Z',
  };

  it('derives stock strictly from inventory_transactions and flags low stock accurately', () => {
    const txs: InventoryTransaction[] = [
      {
        id: 'i1',
        businessId: 'biz_1',
        productId: 'prd_rice',
        variantId: 'var_rice_5kg',
        txType: 'RESTOCK',
        quantityDelta: 20,
        reason: 'Initial restock',
        referenceSaleId: null,
        supplierId: null,
        recordedByUid: 'owner_1',
        recordedByName: 'Esi',
        businessDate: '2026-10-01',
        createdAt: '2026-10-01T08:00:00.000Z',
      },
      {
        id: 'i2',
        businessId: 'biz_1',
        productId: 'prd_rice',
        variantId: 'var_rice_5kg',
        txType: 'SALE_OUT',
        quantityDelta: -15,
        reason: 'Sold 15 bags',
        referenceSaleId: 's1',
        supplierId: null,
        recordedByUid: 'owner_1',
        recordedByName: 'Esi',
        businessDate: '2026-10-10',
        createdAt: '2026-10-10T09:00:00.000Z',
      },
      {
        id: 'i3',
        businessId: 'biz_1',
        productId: 'prd_rice',
        variantId: 'var_rice_5kg',
        txType: 'ADJUSTMENT',
        quantityDelta: -1,
        reason: '1 torn bag',
        referenceSaleId: null,
        supplierId: null,
        recordedByUid: 'owner_1',
        recordedByName: 'Esi',
        businessDate: '2026-10-11',
        createdAt: '2026-10-11T09:00:00.000Z',
      },
    ];

    const views = deriveCatalogueStock([riceProduct], [riceVariant], txs);
    expect(views[0].stockOnHand).toBe(4); // 20 - 15 - 1 = 4
    expect(views[0].isLowStock).toBe(true); // 4 <= threshold 5
  });

  it('preserves historical sale totals and gross profit even after product prices change', () => {
    // Take snapshot at GHS 130.00 selling / GHS 105.00 cost for 3 bags
    const draft = computeSaleFromCart([{ product: riceProduct, variant: riceVariant, quantity: 3 }]);
    expect(draft.totalPesewas).toBe(39000);
    expect(draft.estimatedGrossProfitPesewas).toBe(7500); // 3 * 25.00

    const storedSaleItems: SaleItem[] = draft.snapshots.map((s, idx) => ({
      id: `si_${idx}`,
      businessId: 'biz_1',
      saleId: 'sale_old',
      ...s,
      createdAt: '2026-10-15T10:00:00.000Z',
    }));

    // Later, merchant increases variant sellingPricePesewas from GHS 130.00 -> GHS 160.00!
    const updatedVariant: ProductVariant = {
      ...riceVariant,
      sellingPricePesewas: 16000,
      costPricePesewas: 13000,
    };
    expect(updatedVariant.sellingPricePesewas).toBe(16000);

    // Historical sale recomputed from sale_items MUST still equal GHS 390.00 and GHS 75.00 gross profit!
    const historicalTotals = computeStoredSaleTotals(storedSaleItems);
    expect(historicalTotals.revenuePesewas).toBe(39000);
    expect(historicalTotals.grossProfitPesewas).toBe(7500);
  });

  it('reconciles customer credit, partial repayments, reports, and GEB assistant answers', () => {
    const customer: Customer = {
      id: 'c1',
      businessId: 'biz_1',
      fullName: 'Maame Efua',
      phone: '0244901122',
      area: 'Osu',
      status: 'active',
      createdByUid: 'owner_1',
      createdAt: '2026-10-01T08:00:00.000Z',
      updatedAt: '2026-10-01T08:00:00.000Z',
    };
    const credits: CustomerCreditEntry[] = [
      {
        id: 'cc1',
        businessId: 'biz_1',
        customerId: 'c1',
        saleId: 'sale_1',
        entryType: 'CREDIT',
        amountPesewas: 30000,
        dueDate: '2026-10-20',
        note: 'Rice balance',
        recordedByUid: 'owner_1',
        businessDate: '2026-10-10',
        createdAt: '2026-10-10T10:00:00.000Z',
      },
    ];
    const payments: CreditPaymentEntry[] = [
      {
        id: 'cp1',
        businessId: 'biz_1',
        customerId: 'c1',
        entryType: 'PAYMENT',
        amountPesewas: 12000,
        method: 'MOMO',
        referenceNote: 'Partial',
        recordedByUid: 'owner_1',
        recordedByName: 'Esi',
        businessDate: '2026-10-25',
        createdAt: '2026-10-25T10:00:00.000Z',
      },
    ];

    const summaries = deriveCustomerCredits([customer], credits, payments, '2026-10-29');
    expect(summaries[0].balancePesewas).toBe(18000);
    expect(summaries[0].isOverdue).toBe(true);

    const sales: SaleRecord[] = [
      {
        id: 'sale_today',
        businessId: 'biz_1',
        customerId: null,
        paymentMode: 'CASH',
        totalPesewas: 26000,
        amountPaidPesewas: 26000,
        creditAmountPesewas: 0,
        itemCount: 2,
        recordedByUid: 'owner_1',
        recordedByName: 'Esi',
        businessDate: '2026-10-29',
        createdAt: '2026-10-29T09:00:00.000Z',
      },
    ];
    const saleItems: SaleItem[] = [
      {
        id: 'si_today',
        businessId: 'biz_1',
        saleId: 'sale_today',
        productId: 'prd_rice',
        variantId: 'var_rice_5kg',
        productNameSnapshot: 'Royal Aroma Rice',
        variantLabelSnapshot: '5kg Bag',
        quantity: 2,
        unitPriceSnapshotPesewas: 13000,
        unitCostSnapshotPesewas: 10500,
        lineTotalPesewas: 26000,
        createdAt: '2026-10-29T09:00:00.000Z',
      },
    ];

    const todayRep = computeMerchantReport({
      label: 'Today',
      fromDateInclusive: '2026-10-29',
      toDateInclusive: '2026-10-29',
      sales,
      saleItems,
      expenses: [],
    });

    const gebAnswer = askGebBusinessAssistant({
      topic: 'WHO_OWES_MONEY',
      todayReport: todayRep,
      monthlyReport: todayRep,
      creditSummaries: summaries,
      stockViews: [],
      aiToggleEnabled: false,
    });
    expect(gebAnswer.answer).toContain('GHS 180.00');
    expect(gebAnswer.answer).toContain('Maame Efua');
  });
});
