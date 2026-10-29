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
    projectId: 'demo-marketmate-gh',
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

    // Shop A (Makola Wholesale & Retail, Accra)
    await setDoc(doc(db, 'users', 'owner_esi'), {
      uid: 'owner_esi',
      fullName: 'Esi Mensah',
      email: 'esi@makolatrade.gh',
      platformRole: 'user',
      activeBusinessId: 'biz_makola',
      onboardingCompleted: true,
      createdAt: '2026-10-01T08:00:00.000Z',
    });
    await setDoc(doc(db, 'users', 'staff_yaw'), {
      uid: 'staff_yaw',
      fullName: 'Yaw Boateng',
      email: 'yaw@makolatrade.gh',
      platformRole: 'user',
      activeBusinessId: 'biz_makola',
      onboardingCompleted: true,
      createdAt: '2026-10-01T08:10:00.000Z',
    });

    await setDoc(doc(db, 'businesses', 'biz_makola'), {
      id: 'biz_makola',
      ownerUid: 'owner_esi',
      name: 'Esi Mothercare & Provisions',
      businessType: 'Provisions & Wholesale',
      location: 'Makola Market Lane 4, Accra',
      phone: '0244881122',
      defaultLowStockThreshold: 10,
      status: 'active',
      createdAt: '2026-10-01T08:00:00.000Z',
      updatedAt: '2026-10-01T08:00:00.000Z',
    });

    await setDoc(doc(db, 'business_members', 'biz_makola_owner_esi'), {
      id: 'biz_makola_owner_esi',
      businessId: 'biz_makola',
      uid: 'owner_esi',
      memberName: 'Esi Mensah',
      memberEmail: 'esi@makolatrade.gh',
      role: 'owner',
      active: true,
      addedByUid: 'owner_esi',
      createdAt: '2026-10-01T08:00:00.000Z',
    });

    await setDoc(doc(db, 'business_members', 'biz_makola_staff_yaw'), {
      id: 'biz_makola_staff_yaw',
      businessId: 'biz_makola',
      uid: 'staff_yaw',
      memberName: 'Yaw Boateng',
      memberEmail: 'yaw@makolatrade.gh',
      role: 'staff',
      active: true,
      addedByUid: 'owner_esi',
      createdAt: '2026-10-01T08:15:00.000Z',
    });

    await setDoc(doc(db, 'products', 'prd_rice'), {
      id: 'prd_rice',
      businessId: 'biz_makola',
      name: 'Royal Feast Perfumed Rice',
      category: 'Grains & Staples',
      status: 'active',
      createdByUid: 'owner_esi',
      createdAt: '2026-10-01T09:00:00.000Z',
      updatedAt: '2026-10-01T09:00:00.000Z',
    });

    await setDoc(doc(db, 'product_variants', 'var_rice_5kg'), {
      id: 'var_rice_5kg',
      businessId: 'biz_makola',
      productId: 'prd_rice',
      sku: 'RICE-5KG',
      variantLabel: '5 kg Bag',
      sellingPricePesewas: 13500,
      costPricePesewas: 11200,
      lowStockThreshold: 8,
      status: 'active',
      createdAt: '2026-10-01T09:00:00.000Z',
      updatedAt: '2026-10-01T09:00:00.000Z',
    });

    await setDoc(doc(db, 'inventory_transactions', 'inv_open_1'), {
      id: 'inv_open_1',
      businessId: 'biz_makola',
      productId: 'prd_rice',
      variantId: 'var_rice_5kg',
      txType: 'RESTOCK',
      quantityDelta: 40,
      reason: 'Opening Makola stock',
      referenceSaleId: null,
      supplierId: null,
      recordedByUid: 'owner_esi',
      recordedByName: 'Esi Mensah',
      businessDate: '2026-10-01',
      createdAt: '2026-10-01T09:05:00.000Z',
    });

    await setDoc(doc(db, 'sales', 'sale_existing_1'), {
      id: 'sale_existing_1',
      businessId: 'biz_makola',
      customerId: null,
      paymentMode: 'CASH',
      totalPesewas: 27000,
      amountPaidPesewas: 27000,
      creditAmountPesewas: 0,
      itemCount: 2,
      recordedByUid: 'owner_esi',
      recordedByName: 'Esi Mensah',
      businessDate: '2026-10-02',
      createdAt: '2026-10-02T10:00:00.000Z',
    });

    // Shop B (Kejetia Electronics, Kumasi)
    await setDoc(doc(db, 'users', 'owner_kojo'), {
      uid: 'owner_kojo',
      fullName: 'Kojo Antwi',
      email: 'kojo@kejetia.gh',
      platformRole: 'user',
      activeBusinessId: 'biz_kejetia',
      onboardingCompleted: true,
      createdAt: '2026-10-01T08:00:00.000Z',
    });
    await setDoc(doc(db, 'businesses', 'biz_kejetia'), {
      id: 'biz_kejetia',
      ownerUid: 'owner_kojo',
      name: 'Kejetia Lighting & Cables',
      businessType: 'Electricals',
      location: 'Kejetia Central, Kumasi',
      phone: '0544223344',
      defaultLowStockThreshold: 5,
      status: 'active',
      createdAt: '2026-10-01T08:00:00.000Z',
      updatedAt: '2026-10-01T08:00:00.000Z',
    });
    await setDoc(doc(db, 'business_members', 'biz_kejetia_owner_kojo'), {
      id: 'biz_kejetia_owner_kojo',
      businessId: 'biz_kejetia',
      uid: 'owner_kojo',
      memberName: 'Kojo Antwi',
      memberEmail: 'kojo@kejetia.gh',
      role: 'owner',
      active: true,
      addedByUid: 'owner_kojo',
      createdAt: '2026-10-01T08:00:00.000Z',
    });

    // Platform Admin
    await setDoc(doc(db, 'users', 'plat_admin'), {
      uid: 'plat_admin',
      fullName: 'Nana Ama Ofori',
      email: 'support@marketmategh.org',
      platformRole: 'admin',
      activeBusinessId: null,
      createdAt: '2026-10-01T07:00:00.000Z',
    });
    await setDoc(doc(db, 'support_tickets', 'tkt_mm_1'), {
      id: 'tkt_mm_1',
      createdByUid: 'owner_esi',
      businessName: 'Esi Mothercare & Provisions',
      subject: 'GEB registration guidance',
      message: 'How do I export monthly gross margin summary?',
      status: 'open',
      resolutionNote: '',
      createdAt: '2026-10-25T09:00:00.000Z',
      updatedAt: '2026-10-25T09:00:00.000Z',
    });
  });
});

describe('MarketMate GH — Firestore Security Rules', () => {
  it('blocks unauthorised unauthenticated reads and writes', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anonDb, 'products', 'prd_rice')));
    await assertFails(
      setDoc(doc(anonDb, 'expenses', 'exp_anon'), {
        id: 'exp_anon',
        businessId: 'biz_makola',
        category: 'Transport',
        amountPesewas: 5000,
        paymentMethod: 'CASH',
        description: 'Unauthorized expense',
        recordedByUid: 'anon',
        recordedByName: 'Anon',
        businessDate: '2026-10-29',
        createdAt: '2026-10-29T10:00:00.000Z',
      })
    );
  });

  it('blocks privilege escalation on users and business_members', async () => {
    const attackerDb = testEnv.authenticatedContext('attacker_x').firestore();
    await assertFails(
      setDoc(doc(attackerDb, 'users', 'attacker_x'), {
        uid: 'attacker_x',
        fullName: 'Attacker',
        email: 'attacker@gh.com',
        platformRole: 'admin',
        activeBusinessId: null,
        createdAt: '2026-10-29T10:00:00.000Z',
      })
    );

    const staffDb = testEnv.authenticatedContext('staff_yaw').firestore();
    // Staff cannot escalate own merchant role to owner
    await assertFails(
      updateDoc(doc(staffDb, 'business_members', 'biz_makola_staff_yaw'), {
        role: 'owner',
      })
    );
  });

  it('blocks cross-tenant access between Kejetia shop and Makola shop', async () => {
    const kojoDb = testEnv.authenticatedContext('owner_kojo').firestore();
    await assertFails(getDoc(doc(kojoDb, 'products', 'prd_rice')));
    await assertFails(getDoc(doc(kojoDb, 'sales', 'sale_existing_1')));
    await assertFails(
      setDoc(doc(kojoDb, 'inventory_transactions', 'inv_cross'), {
        id: 'inv_cross',
        businessId: 'biz_makola',
        productId: 'prd_rice',
        variantId: 'var_rice_5kg',
        txType: 'ADJUSTMENT',
        quantityDelta: -20,
        reason: 'Sabotage stock',
        referenceSaleId: null,
        supplierId: null,
        recordedByUid: 'owner_kojo',
        recordedByName: 'Kojo Antwi',
        businessDate: '2026-10-29',
        createdAt: '2026-10-29T10:00:00.000Z',
      })
    );
  });

  it('enforces staff price-edit block, no stockOnHand field, and exact sale arithmetic', async () => {
    const staffDb = testEnv.authenticatedContext('staff_yaw').firestore();
    const ownerDb = testEnv.authenticatedContext('owner_esi').firestore();

    // Staff cannot edit product variant prices
    await assertFails(
      updateDoc(doc(staffDb, 'product_variants', 'var_rice_5kg'), {
        sellingPricePesewas: 5000,
        updatedAt: '2026-10-29T10:00:00.000Z',
      })
    );

    // Owner cannot write a mutable stockOnHand field onto product_variants
    await assertFails(
      updateDoc(doc(ownerDb, 'product_variants', 'var_rice_5kg'), {
        stockOnHand: 999,
        updatedAt: '2026-10-29T10:00:00.000Z',
      })
    );

    // Staff cannot record RESTOCK transactions
    await assertFails(
      setDoc(doc(staffDb, 'inventory_transactions', 'inv_staff_restock'), {
        id: 'inv_staff_restock',
        businessId: 'biz_makola',
        productId: 'prd_rice',
        variantId: 'var_rice_5kg',
        txType: 'RESTOCK',
        quantityDelta: 50,
        reason: 'Fake restock by staff',
        referenceSaleId: null,
        supplierId: null,
        recordedByUid: 'staff_yaw',
        recordedByName: 'Yaw Boateng',
        businessDate: '2026-10-29',
        createdAt: '2026-10-29T10:05:00.000Z',
      })
    );

    // Sale with mismatched arithmetic must fail
    await assertFails(
      setDoc(doc(staffDb, 'sales', 'sale_bad_math'), {
        id: 'sale_bad_math',
        businessId: 'biz_makola',
        customerId: 'cust_1',
        paymentMode: 'PARTIAL_CREDIT',
        totalPesewas: 27000,
        amountPaidPesewas: 10000,
        creditAmountPesewas: 5000, // 10000 + 5000 != 27000
        itemCount: 2,
        recordedByUid: 'staff_yaw',
        recordedByName: 'Yaw Boateng',
        businessDate: '2026-10-29',
        createdAt: '2026-10-29T10:10:00.000Z',
      })
    );

    // Valid staff sale + snapshot item + SALE_OUT stock deduction succeeds
    await assertSucceeds(
      setDoc(doc(staffDb, 'sales', 'sale_valid_staff'), {
        id: 'sale_valid_staff',
        businessId: 'biz_makola',
        customerId: null,
        paymentMode: 'MOMO',
        totalPesewas: 27000,
        amountPaidPesewas: 27000,
        creditAmountPesewas: 0,
        itemCount: 2,
        recordedByUid: 'staff_yaw',
        recordedByName: 'Yaw Boateng',
        businessDate: '2026-10-29',
        createdAt: '2026-10-29T10:15:00.000Z',
      })
    );
    await assertSucceeds(
      setDoc(doc(staffDb, 'sale_items', 'sale_valid_staff_item_1'), {
        id: 'sale_valid_staff_item_1',
        businessId: 'biz_makola',
        saleId: 'sale_valid_staff',
        productId: 'prd_rice',
        variantId: 'var_rice_5kg',
        productNameSnapshot: 'Royal Feast Perfumed Rice',
        variantLabelSnapshot: '5 kg Bag',
        quantity: 2,
        unitPriceSnapshotPesewas: 13500,
        unitCostSnapshotPesewas: 11200,
        lineTotalPesewas: 27000,
        createdAt: '2026-10-29T10:15:00.000Z',
      })
    );
    await assertSucceeds(
      setDoc(doc(staffDb, 'inventory_transactions', 'inv_sale_out_1'), {
        id: 'inv_sale_out_1',
        businessId: 'biz_makola',
        productId: 'prd_rice',
        variantId: 'var_rice_5kg',
        txType: 'SALE_OUT',
        quantityDelta: -2,
        reason: 'Sale sale_valid_staff',
        referenceSaleId: 'sale_valid_staff',
        supplierId: null,
        recordedByUid: 'staff_yaw',
        recordedByName: 'Yaw Boateng',
        businessDate: '2026-10-29',
        createdAt: '2026-10-29T10:15:00.000Z',
      })
    );
  });

  it('enforces append-only immutability on sales and inventory_transactions and isolates platform admin', async () => {
    const ownerDb = testEnv.authenticatedContext('owner_esi').firestore();
    await assertFails(
      updateDoc(doc(ownerDb, 'sales', 'sale_existing_1'), {
        totalPesewas: 1000,
      })
    );
    await assertFails(deleteDoc(doc(ownerDb, 'inventory_transactions', 'inv_open_1')));

    const adminDb = testEnv.authenticatedContext('plat_admin').firestore();
    await assertFails(getDoc(doc(adminDb, 'sales', 'sale_existing_1')));
    await assertFails(getDoc(doc(adminDb, 'products', 'prd_rice')));
    await assertSucceeds(getDoc(doc(adminDb, 'support_tickets', 'tkt_mm_1')));
    await assertSucceeds(
      updateDoc(doc(adminDb, 'support_tickets', 'tkt_mm_1'), {
        status: 'resolved',
        resolutionNote: 'Sent CSV report guide',
        updatedAt: '2026-10-29T11:00:00.000Z',
      })
    );
  });
});
