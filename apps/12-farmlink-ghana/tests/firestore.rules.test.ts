import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  RulesTestEnvironment,
  assertFails,
  assertSucceeds,
  initializeTestEnvironment
} from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'demo-farmlink-ghana';
const T = '2026-11-03T10:00:00.000Z';
const D = '2026-11-02';
let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { host: '127.0.0.1', port: 8095, rules: readFileSync(resolve(__dirname, '../firestore.rules'), 'utf8') }
  });
});
beforeEach(async () => {
  await env.clearFirestore();
  await seed();
});
afterAll(async () => {
  await env?.cleanup();
});

const user = (uid: string, role: string, status = 'active') => ({
  uid, email: `${uid}@example.com.gh`, displayName: uid, role, status, createdAt: T, updatedAt: T
});
const farmer = (uid: string, verificationStatus = 'unverified') => ({
  id: uid, ownerUid: uid, farmName: 'Esi Farms', region: 'Bono East', district: 'Techiman', cropIds: ['cr-tomato'], bio: 'Tomatoes and pepper',
  verificationStatus, createdAt: T, updatedAt: T
});
const listing = (id: string, over: Record<string, unknown> = {}) => ({
  id, farmerId: 'farm1', cropId: 'cr-tomato', quantity: 40, unit: 'crate', harvestDate: D, region: 'Bono East', location: 'Techiman',
  askingPesewasPerUnit: 35000, status: 'active', note: '', createdAt: T, updatedAt: T, ...over
});
const enquiry = (id: string, over: Record<string, unknown> = {}) => ({
  id, listingId: 'l1', farmerId: 'farm1', buyerUid: 'buyer1', message: 'Can you deliver to Kumasi?', quantityWanted: 10, status: 'open', createdAt: T, updatedAt: T, ...over
});
const price = (id: string, over: Record<string, unknown> = {}) => ({
  id, cropId: 'cr-tomato', region: 'Bono East', market: 'Techiman', unit: 'crate', pricePesewas: 34000, sourceId: 'src1', observedOn: D,
  createdBy: 'mod1', createdAt: T, ...over
});

async function seed() {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const [uid, role, status] of [
      ['farm1', 'farmer', 'active'], ['farm2', 'farmer', 'active'], ['buyer1', 'buyer', 'active'], ['buyer2', 'buyer', 'active'],
      ['mod1', 'moderator', 'active'], ['admin1', 'administrator', 'active'], ['sus1', 'buyer', 'suspended']
    ]) await setDoc(doc(db, 'users', uid), user(uid, role, status));
    await setDoc(doc(db, 'crops', 'cr-tomato'), { id: 'cr-tomato', name: 'Tomatoes', defaultUnit: 'crate', active: true });
    await setDoc(doc(db, 'crops', 'cr-old'), { id: 'cr-old', name: 'Retired crop', defaultUnit: 'kg', active: false });
    await setDoc(doc(db, 'price_sources', 'src1'), { id: 'src1', name: 'Techiman market survey', kind: 'survey', active: true });
    await setDoc(doc(db, 'price_sources', 'src2'), { id: 'src2', name: 'Retired source', kind: 'community', active: false });
    await setDoc(doc(db, 'farmers', 'farm1'), farmer('farm1', 'verified'));
    await setDoc(doc(db, 'farmers', 'farm2'), farmer('farm2'));
  });
}
const as = (uid: string) => env.authenticatedContext(uid).firestore();
const asAdmin = async (fn: (db: ReturnType<typeof as>) => Promise<unknown>): Promise<void> => {
  await env.withSecurityRulesDisabled(async (c) => {
    await fn(c.firestore() as unknown as ReturnType<typeof as>);
  });
};

describe('FarmLink — Firestore Security Rules', () => {
  it('lets anyone browse the public marketplace data but not private records', async () => {
    const anon = env.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(anon, 'farmers', 'farm1')));
    await assertSucceeds(getDoc(doc(anon, 'crops', 'cr-tomato')));
    await assertFails(getDoc(doc(anon, 'users', 'farm1')));
    await assertFails(getDoc(doc(as('buyer1'), 'users', 'farm1')));
  });

  it('blocks self-assigning staff roles at sign-up and changing your own role later', async () => {
    await assertFails(setDoc(doc(as('x1'), 'users', 'x1'), user('x1', 'administrator')));
    await assertFails(setDoc(doc(as('x2'), 'users', 'x2'), user('x2', 'moderator')));
    await assertSucceeds(setDoc(doc(as('x3'), 'users', 'x3'), user('x3', 'buyer')));
    await assertFails(updateDoc(doc(as('buyer1'), 'users', 'buyer1'), { role: 'administrator', updatedAt: T }));
  });

  it('stops a farmer verifying themselves, but lets them ask', async () => {
    await assertFails(updateDoc(doc(as('farm2'), 'farmers', 'farm2'), { verificationStatus: 'verified', updatedAt: T }));
    await assertSucceeds(updateDoc(doc(as('farm2'), 'farmers', 'farm2'), { verificationStatus: 'pending', updatedAt: T }));
    await assertFails(updateDoc(doc(as('farm1'), 'farmers', 'farm1'), { verificationStatus: 'unverified', updatedAt: T }));
    await assertSucceeds(updateDoc(doc(as('mod1'), 'farmers', 'farm2'), { verificationStatus: 'verified', updatedAt: T }));
  });

  it('lets a farmer publish only for themselves, with a real active crop and a positive integer price', async () => {
    await assertSucceeds(setDoc(doc(as('farm1'), 'produce_listings', 'l1'), listing('l1')));
    await assertFails(setDoc(doc(as('farm1'), 'produce_listings', 'l2'), listing('l2', { farmerId: 'farm2' })));
    await assertFails(setDoc(doc(as('farm1'), 'produce_listings', 'l3'), listing('l3', { cropId: 'cr-old' })));
    await assertFails(setDoc(doc(as('farm1'), 'produce_listings', 'l4'), listing('l4', { askingPesewasPerUnit: 350.5 })));
    await assertFails(setDoc(doc(as('farm1'), 'produce_listings', 'l5'), listing('l5', { askingPesewasPerUnit: 0 })));
    await assertFails(setDoc(doc(as('farm1'), 'produce_listings', 'l6'), listing('l6', { unit: 'sack' })));
    await assertFails(setDoc(doc(as('farm1'), 'produce_listings', 'l7'), listing('l7', { status: 'hidden' })));
    await assertFails(setDoc(doc(as('buyer1'), 'produce_listings', 'l8'), listing('l8', { farmerId: 'buyer1' }))); // buyers cannot sell
  });

  it('moves listing status only along the allowed table', async () => {
    await asAdmin((db) => setDoc(doc(db, 'produce_listings', 'l1'), listing('l1')));
    await asAdmin((db) => setDoc(doc(db, 'produce_listings', 'lh'), listing('lh', { status: 'hidden' })));
    await asAdmin((db) => setDoc(doc(db, 'produce_listings', 'ls'), listing('ls', { status: 'sold' })));
    await assertFails(updateDoc(doc(as('farm2'), 'produce_listings', 'l1'), { status: 'sold', updatedAt: T })); // not theirs
    await assertSucceeds(updateDoc(doc(as('farm1'), 'produce_listings', 'l1'), { status: 'reserved', updatedAt: T }));
    await assertFails(updateDoc(doc(as('farm1'), 'produce_listings', 'lh'), { status: 'active', updatedAt: T })); // cannot un-hide
    await assertFails(updateDoc(doc(as('farm1'), 'produce_listings', 'ls'), { status: 'active', updatedAt: T })); // sold is final
    await assertFails(updateDoc(doc(as('farm1'), 'produce_listings', 'l1'), { farmerId: 'farm2', updatedAt: T })); // no re-owning
  });

  it('lets only staff hide, restore and expire listings', async () => {
    await asAdmin((db) => setDoc(doc(db, 'produce_listings', 'l1'), listing('l1')));
    await assertFails(updateDoc(doc(as('buyer1'), 'produce_listings', 'l1'), { status: 'hidden', updatedAt: T }));
    await assertSucceeds(updateDoc(doc(as('mod1'), 'produce_listings', 'l1'), { status: 'hidden', updatedAt: T }));
    await assertSucceeds(updateDoc(doc(as('mod1'), 'produce_listings', 'l1'), { status: 'active', updatedAt: T }));
    await assertSucceeds(updateDoc(doc(as('mod1'), 'produce_listings', 'l1'), { status: 'expired', updatedAt: T }));
    await assertFails(updateDoc(doc(as('mod1'), 'produce_listings', 'l1'), { askingPesewasPerUnit: 1, updatedAt: T })); // staff cannot edit prices
  });

  it('writes market prices only by staff, from an active source, append-only', async () => {
    await assertFails(setDoc(doc(as('farm1'), 'market_prices', 'm1'), price('m1', { createdBy: 'farm1' })));
    await assertFails(setDoc(doc(as('mod1'), 'market_prices', 'm2'), price('m2', { sourceId: 'src2' }))); // retired source
    await assertFails(setDoc(doc(as('mod1'), 'market_prices', 'm3'), price('m3', { sourceId: 'nope' })));
    await assertFails(setDoc(doc(as('mod1'), 'market_prices', 'm4'), price('m4', { pricePesewas: 99.5 })));
    await assertSucceeds(setDoc(doc(as('mod1'), 'market_prices', 'm5'), price('m5')));
    await assertSucceeds(getDoc(doc(env.unauthenticatedContext().firestore(), 'market_prices', 'm5')));
    await assertFails(updateDoc(doc(as('mod1'), 'market_prices', 'm5'), { pricePesewas: 1 }));
    await assertFails(deleteDoc(doc(as('admin1'), 'market_prices', 'm5')));
  });

  it('lets only an administrator manage crops and price sources', async () => {
    const crop = { id: 'cr-yam', name: 'Yam', defaultUnit: 'piece', active: true };
    await assertFails(setDoc(doc(as('mod1'), 'crops', 'cr-yam'), crop));
    await assertSucceeds(setDoc(doc(as('admin1'), 'crops', 'cr-yam'), crop));
    await assertFails(updateDoc(doc(as('farm1'), 'crops', 'cr-yam'), { active: false }));
    await assertSucceeds(updateDoc(doc(as('admin1'), 'price_sources', 'src1'), { active: false }));
  });

  it('lets a buyer enquire only on an active listing, as themselves, with their own uid', async () => {
    await asAdmin(async (db) => {
      await setDoc(doc(db, 'produce_listings', 'l1'), listing('l1'));
      await setDoc(doc(db, 'produce_listings', 'lsold'), listing('lsold', { status: 'sold' }));
    });
    await assertSucceeds(setDoc(doc(as('buyer1'), 'enquiries', 'e1'), enquiry('e1')));
    await assertFails(setDoc(doc(as('buyer1'), 'enquiries', 'e2'), enquiry('e2', { listingId: 'lsold' })));
    await assertFails(setDoc(doc(as('buyer2'), 'enquiries', 'e3'), enquiry('e3'))); // buyerUid mismatch
    await assertFails(setDoc(doc(as('buyer1'), 'enquiries', 'e4'), enquiry('e4', { farmerId: 'farm2' }))); // wrong farmer for this listing
    await assertFails(setDoc(doc(as('farm2'), 'enquiries', 'e5'), enquiry('e5', { buyerUid: 'farm2' }))); // farmers do not buy
    await assertFails(setDoc(doc(as('sus1'), 'enquiries', 'e6'), enquiry('e6', { buyerUid: 'sus1' }))); // suspended
  });

  it('keeps enquiries private to the buyer, the listing farmer and staff, and lets only the farmer reply', async () => {
    await asAdmin(async (db) => {
      await setDoc(doc(db, 'produce_listings', 'l1'), listing('l1'));
      await setDoc(doc(db, 'enquiries', 'e1'), enquiry('e1'));
    });
    await assertFails(getDoc(doc(as('buyer2'), 'enquiries', 'e1')));
    await assertFails(getDoc(doc(as('farm2'), 'enquiries', 'e1')));
    await assertSucceeds(getDoc(doc(as('farm1'), 'enquiries', 'e1')));
    await assertSucceeds(getDoc(doc(as('mod1'), 'enquiries', 'e1')));
    await assertFails(updateDoc(doc(as('buyer1'), 'enquiries', 'e1'), { status: 'replied', reply: 'Yes', repliedAt: T, updatedAt: T }));
    await assertFails(updateDoc(doc(as('farm2'), 'enquiries', 'e1'), { status: 'replied', reply: 'Yes', repliedAt: T, updatedAt: T }));
    await assertSucceeds(updateDoc(doc(as('farm1'), 'enquiries', 'e1'), { status: 'replied', reply: 'Yes, delivery is possible.', repliedAt: T, updatedAt: T }));
    await assertSucceeds(updateDoc(doc(as('buyer1'), 'enquiries', 'e1'), { status: 'closed', updatedAt: T }));
    await assertFails(updateDoc(doc(as('buyer1'), 'enquiries', 'e1'), { status: 'open', updatedAt: T }));
  });

  it('keeps saved listings private to the buyer, with the id tied to their uid', async () => {
    const s = (buyerUid: string, id: string) => ({ id, buyerUid, listingId: 'l1', createdAt: T });
    await assertSucceeds(setDoc(doc(as('buyer1'), 'saved_listings', 'buyer1_l1'), s('buyer1', 'buyer1_l1')));
    await assertFails(setDoc(doc(as('buyer1'), 'saved_listings', 'buyer2_l1'), s('buyer2', 'buyer2_l1')));
    await assertFails(getDoc(doc(as('buyer2'), 'saved_listings', 'buyer1_l1')));
    await assertSucceeds(deleteDoc(doc(as('buyer1'), 'saved_listings', 'buyer1_l1')));
  });

  it('keeps farm records private even from staff', async () => {
    const rec = { id: 'r1', ownerUid: 'farm1', recordType: 'input_cost', cropId: 'cr-tomato', date: D, amountPesewas: 12000, note: 'Fertiliser', createdAt: T };
    await assertSucceeds(setDoc(doc(as('farm1'), 'farm_records', 'r1'), rec));
    await assertFails(setDoc(doc(as('farm1'), 'farm_records', 'r2'), { ...rec, id: 'r2', amountPesewas: 12.5 }));
    await assertFails(getDoc(doc(as('farm2'), 'farm_records', 'r1')));
    await assertFails(getDoc(doc(as('mod1'), 'farm_records', 'r1')));
    await assertFails(getDoc(doc(as('admin1'), 'farm_records', 'r1')));
    await assertSucceeds(getDoc(doc(as('farm1'), 'farm_records', 'r1')));
  });

  it('only an administrator can suspend, and the audit log is staff-only and append-only', async () => {
    await assertFails(updateDoc(doc(as('mod1'), 'users', 'farm1'), { status: 'suspended', updatedAt: T }));
    await assertFails(updateDoc(doc(as('admin1'), 'users', 'admin1'), { status: 'suspended', updatedAt: T }));
    await assertSucceeds(updateDoc(doc(as('admin1'), 'users', 'farm1'), { status: 'suspended', updatedAt: T }));
    await assertFails(setDoc(doc(as('farm1'), 'produce_listings', 'lx'), listing('lx'))); // now suspended
    const log = { id: 'a1', actorUid: 'mod1', actionType: 'hide_listing', targetCollection: 'produce_listings', targetId: 'l1', reason: 'Wrong crop', createdAt: T };
    await assertFails(setDoc(doc(as('buyer1'), 'moderation_actions', 'a1'), { ...log, actorUid: 'buyer1' }));
    await assertSucceeds(setDoc(doc(as('mod1'), 'moderation_actions', 'a1'), log));
    await assertFails(updateDoc(doc(as('mod1'), 'moderation_actions', 'a1'), { reason: 'edited' }));
  });
});
