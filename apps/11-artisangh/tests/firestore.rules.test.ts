import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  RulesTestEnvironment,
  assertFails,
  assertSucceeds,
  initializeTestEnvironment
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'demo-artisangh';
const T = '2026-11-03T10:00:00.000Z';
let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { host: '127.0.0.1', port: 8094, rules: readFileSync(resolve(__dirname, '../firestore.rules'), 'utf8') }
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
  uid, email: `${uid}@example.com.gh`, displayName: uid, role, status, city: 'Accra', createdAt: T, updatedAt: T
});
const pro = (uid: string, verificationStatus = 'unverified') => ({
  id: uid, ownerUid: uid, businessName: 'Kofi Plumbing Works', bio: 'Tidy work', categoryIds: ['cat-plumber'], areas: ['Madina'],
  phone: '0244000000', verificationStatus, createdAt: T, updatedAt: T
});
const quote = (id: string, over: Record<string, unknown> = {}) => ({
  id, customerUid: 'cust1', professionalId: 'pro1', categoryId: 'cat-plumber', problem: 'Leaking kitchen tap',
  area: 'Madina', status: 'requested', createdAt: T, updatedAt: T, ...over
});
const booking = (id: string, over: Record<string, unknown> = {}) => ({
  id, quoteId: id, customerUid: 'cust1', professionalId: 'pro1', agreedPesewas: 15000, status: 'booked', createdAt: T, updatedAt: T, ...over
});
const review = (id: string, over: Record<string, unknown> = {}) => ({
  id, bookingId: id, customerUid: 'cust1', professionalId: 'pro1', stars: 5, text: 'Great job', status: 'visible', createdAt: T, ...over
});

async function seed() {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users', 'cust1'), user('cust1', 'customer'));
    await setDoc(doc(db, 'users', 'cust2'), user('cust2', 'customer'));
    await setDoc(doc(db, 'users', 'pro1'), user('pro1', 'professional'));
    await setDoc(doc(db, 'users', 'pro2'), user('pro2', 'professional'));
    await setDoc(doc(db, 'users', 'mod1'), user('mod1', 'moderator'));
    await setDoc(doc(db, 'users', 'admin1'), user('admin1', 'administrator'));
    await setDoc(doc(db, 'users', 'sus1'), user('sus1', 'customer', 'suspended'));
    await setDoc(doc(db, 'professionals', 'pro1'), pro('pro1', 'verified'));
    await setDoc(doc(db, 'professionals', 'pro2'), pro('pro2'));
  });
}
const as = (uid: string) => env.authenticatedContext(uid).firestore();

describe('ArtisanGH — Firestore Security Rules', () => {
  it('lets the public read professionals but not private records', async () => {
    const anon = env.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(anon, 'professionals', 'pro1')));
    await assertFails(getDoc(doc(anon, 'users', 'cust1')));
    await assertFails(getDoc(doc(as('cust2'), 'users', 'cust1')));
    await assertSucceeds(getDoc(doc(as('cust1'), 'users', 'cust1')));
  });

  it('blocks self-assigning a privileged role or changing your own role later', async () => {
    await assertFails(setDoc(doc(as('newbie'), 'users', 'newbie'), user('newbie', 'administrator')));
    await assertSucceeds(setDoc(doc(as('newbie'), 'users', 'newbie'), user('newbie', 'customer')));
    await assertFails(updateDoc(doc(as('cust1'), 'users', 'cust1'), { role: 'administrator', updatedAt: T }));
  });

  it('stops a professional verifying themselves, but lets them ask for review', async () => {
    await assertFails(updateDoc(doc(as('pro2'), 'professionals', 'pro2'), { verificationStatus: 'verified', updatedAt: T }));
    await assertSucceeds(updateDoc(doc(as('pro2'), 'professionals', 'pro2'), { verificationStatus: 'pending', updatedAt: T }));
    await assertFails(updateDoc(doc(as('pro1'), 'professionals', 'pro1'), { verificationStatus: 'unverified', updatedAt: T }));
    await assertSucceeds(updateDoc(doc(as('mod1'), 'professionals', 'pro2'), { verificationStatus: 'verified', updatedAt: T }));
  });

  it('lets a customer request a quote without a price, and keeps other customers out', async () => {
    await assertSucceeds(setDoc(doc(as('cust1'), 'quotes', 'q1'), quote('q1')));
    await assertFails(setDoc(doc(as('cust1'), 'quotes', 'q2'), quote('q2', { amountPesewas: 100 })));
    await assertFails(setDoc(doc(as('cust2'), 'quotes', 'q3'), quote('q3'))); // customerUid mismatch
    await assertFails(getDoc(doc(as('cust2'), 'quotes', 'q1')));
    await assertSucceeds(getDoc(doc(as('pro1'), 'quotes', 'q1')));
  });

  it('only the assigned professional can price a quote, and the price must be a positive integer', async () => {
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'quotes', 'q1'), quote('q1')));
    await assertFails(updateDoc(doc(as('pro2'), 'quotes', 'q1'), { status: 'quoted', amountPesewas: 15000, updatedAt: T }));
    await assertFails(updateDoc(doc(as('cust1'), 'quotes', 'q1'), { status: 'quoted', amountPesewas: 1, updatedAt: T }));
    await assertFails(updateDoc(doc(as('pro1'), 'quotes', 'q1'), { status: 'quoted', amountPesewas: 150.5, updatedAt: T }));
    await assertFails(updateDoc(doc(as('pro1'), 'quotes', 'q1'), { status: 'quoted', amountPesewas: 0, updatedAt: T }));
    await assertSucceeds(updateDoc(doc(as('pro1'), 'quotes', 'q1'), { status: 'quoted', amountPesewas: 15000, updatedAt: T }));
  });

  it('only the customer can accept, and only a priced quote', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), 'quotes', 'q1'), quote('q1'));
      await setDoc(doc(c.firestore(), 'quotes', 'q2'), quote('q2', { status: 'quoted', amountPesewas: 15000 }));
    });
    await assertFails(updateDoc(doc(as('cust1'), 'quotes', 'q1'), { status: 'accepted', updatedAt: T }));
    await assertFails(updateDoc(doc(as('pro1'), 'quotes', 'q2'), { status: 'accepted', updatedAt: T }));
    await assertFails(updateDoc(doc(as('cust2'), 'quotes', 'q2'), { status: 'accepted', updatedAt: T }));
    await assertSucceeds(updateDoc(doc(as('cust1'), 'quotes', 'q2'), { status: 'accepted', updatedAt: T }));
  });

  it('creates a booking only from an accepted quote at exactly the quoted price', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), 'quotes', 'q1'), quote('q1', { status: 'accepted', amountPesewas: 15000 }));
      await setDoc(doc(c.firestore(), 'quotes', 'q2'), quote('q2', { status: 'quoted', amountPesewas: 15000 }));
    });
    await assertFails(setDoc(doc(as('cust1'), 'bookings', 'q1'), booking('q1', { agreedPesewas: 1000 })));
    await assertFails(setDoc(doc(as('cust1'), 'bookings', 'q2'), booking('q2')));
    await assertFails(setDoc(doc(as('cust2'), 'bookings', 'q1'), booking('q1', { customerUid: 'cust2' })));
    await assertSucceeds(setDoc(doc(as('cust1'), 'bookings', 'q1'), booking('q1')));
  });

  it('only the customer can confirm a finished job, and the professional must finish it first', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), 'bookings', 'b1'), booking('b1', { status: 'in_progress' }));
      await setDoc(doc(c.firestore(), 'bookings', 'b2'), booking('b2', { status: 'completed_by_pro' }));
    });
    await assertFails(updateDoc(doc(as('cust1'), 'bookings', 'b1'), { status: 'confirmed', confirmedAt: T, updatedAt: T }));
    await assertSucceeds(updateDoc(doc(as('pro1'), 'bookings', 'b1'), { status: 'completed_by_pro', updatedAt: T }));
    await assertFails(updateDoc(doc(as('pro1'), 'bookings', 'b2'), { status: 'confirmed', confirmedAt: T, updatedAt: T }));
    await assertSucceeds(updateDoc(doc(as('cust1'), 'bookings', 'b2'), { status: 'confirmed', confirmedAt: T, updatedAt: T }));
  });

  it('allows a review only after confirmation, once, by that customer', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), 'bookings', 'b1'), booking('b1', { status: 'completed_by_pro' }));
      await setDoc(doc(c.firestore(), 'bookings', 'b2'), booking('b2', { status: 'confirmed' }));
    });
    await assertFails(setDoc(doc(as('cust1'), 'reviews', 'b1'), review('b1'))); // not confirmed yet
    await assertFails(setDoc(doc(as('cust2'), 'reviews', 'b2'), review('b2', { customerUid: 'cust2' }))); // not their job
    await assertFails(setDoc(doc(as('cust1'), 'reviews', 'b2'), review('b2', { stars: 9 })));
    await assertSucceeds(setDoc(doc(as('cust1'), 'reviews', 'b2'), review('b2')));
    await assertFails(setDoc(doc(as('cust1'), 'reviews', 'b2'), review('b2', { stars: 1 }))); // no second review
  });

  it('keeps hidden reviews private and lets only staff hide them', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), 'reviews', 'b1'), review('b1'));
      await setDoc(doc(c.firestore(), 'reviews', 'b2'), review('b2', { status: 'hidden' }));
    });
    const anon = env.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(anon, 'reviews', 'b1')));
    await assertFails(getDoc(doc(anon, 'reviews', 'b2')));
    await assertFails(updateDoc(doc(as('cust1'), 'reviews', 'b1'), { status: 'hidden' }));
    await assertFails(updateDoc(doc(as('pro1'), 'reviews', 'b1'), { status: 'hidden' }));
    await assertSucceeds(updateDoc(doc(as('mod1'), 'reviews', 'b1'), { status: 'hidden' }));
  });

  it('blocks a suspended account from writing, and only an administrator can suspend', async () => {
    await assertFails(setDoc(doc(as('sus1'), 'quotes', 'q9'), quote('q9', { customerUid: 'sus1' })));
    await assertFails(updateDoc(doc(as('mod1'), 'users', 'cust1'), { status: 'suspended', updatedAt: T }));
    await assertFails(updateDoc(doc(as('admin1'), 'users', 'admin1'), { status: 'suspended', updatedAt: T }));
    await assertSucceeds(updateDoc(doc(as('admin1'), 'users', 'cust1'), { status: 'suspended', updatedAt: T }));
  });

  it('keeps complaints private to the reporter and staff, and the audit log staff-only', async () => {
    const c = { id: 'c1', reporterUid: 'cust1', targetType: 'professional', targetId: 'pro1', reason: 'Did not turn up', status: 'open', createdAt: T, updatedAt: T };
    await assertSucceeds(setDoc(doc(as('cust1'), 'complaints', 'c1'), c));
    await assertFails(getDoc(doc(as('cust2'), 'complaints', 'c1')));
    await assertSucceeds(getDoc(doc(as('mod1'), 'complaints', 'c1')));
    await assertFails(updateDoc(doc(as('cust1'), 'complaints', 'c1'), { status: 'resolved', updatedAt: T }));
    await assertSucceeds(updateDoc(doc(as('mod1'), 'complaints', 'c1'), { status: 'resolved', updatedAt: T }));
    const log = { id: 'a1', actorUid: 'mod1', actionType: 'verify_professional', targetCollection: 'professionals', targetId: 'pro2', reason: 'ID checked', createdAt: T };
    await assertFails(setDoc(doc(as('cust1'), 'moderation_actions', 'a1'), { ...log, actorUid: 'cust1' }));
    await assertSucceeds(setDoc(doc(as('mod1'), 'moderation_actions', 'a1'), log));
    await assertFails(updateDoc(doc(as('mod1'), 'moderation_actions', 'a1'), { reason: 'edited' }));
  });
});
