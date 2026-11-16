import { generateRandomId, nowISO } from '@ghana-apps/core';
import {
  QueryConstraint,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  where
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as fbSignOut
} from 'firebase/auth';
import {
  SEED_ACTIONS,
  SEED_BOOKINGS,
  SEED_CATEGORIES,
  SEED_COMPLAINTS,
  SEED_PROFESSIONALS,
  SEED_QUOTES,
  SEED_REVIEWS,
  SEED_USERS,
  SEED_VERIFICATIONS
} from '../data/seedData';
import { canMoveBooking, canMoveQuote, canReview } from '../domain/jobEngine';
import {
  ArtisanRole,
  Booking,
  BookingStatus,
  Complaint,
  ComplaintTarget,
  ModerationAction,
  Professional,
  Quote,
  Review,
  ServiceCategory,
  UserProfile,
  VerificationIdType,
  VerificationRecord
} from '../types';
import { getFirebaseBundle } from './firebaseClient';

export interface ArtisanSnapshot {
  dataMode: 'firebase' | 'local-demo';
  currentUser: UserProfile | null;
  users: UserProfile[];
  categories: ServiceCategory[];
  professionals: Professional[];
  quotes: Quote[];
  bookings: Booking[];
  reviews: Review[];
  complaints: Complaint[];
  verifications: VerificationRecord[];
  actions: ModerationAction[];
}

export interface ProfileInput {
  businessName: string;
  bio: string;
  categoryIds: string[];
  areas: string[];
  phone: string;
}

const STORAGE_KEY = 'artisangh_demo_state_v1';
const DEMO_USER_BY_ROLE: Record<ArtisanRole, string> = {
  customer: 'user-kwame',
  professional: 'user-kofi',
  moderator: 'user-mod',
  administrator: 'user-admin'
};

interface LocalState {
  activeUid: string;
  users: UserProfile[];
  categories: ServiceCategory[];
  professionals: Professional[];
  quotes: Quote[];
  bookings: Booking[];
  reviews: Review[];
  complaints: Complaint[];
  verifications: VerificationRecord[];
  actions: ModerationAction[];
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function freshLocal(): LocalState {
  return clone({
    activeUid: DEMO_USER_BY_ROLE.customer,
    users: SEED_USERS,
    categories: SEED_CATEGORIES,
    professionals: SEED_PROFESSIONALS,
    quotes: SEED_QUOTES,
    bookings: SEED_BOOKINGS,
    reviews: SEED_REVIEWS,
    complaints: SEED_COMPLAINTS,
    verifications: SEED_VERIFICATIONS,
    actions: SEED_ACTIONS
  });
}

function readLocal(): LocalState {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
    if (raw) return JSON.parse(raw) as LocalState;
  } catch {
    /* fall through to seed */
  }
  return freshLocal();
}

function writeLocal(s: LocalState): void {
  if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

/** Firestore rejects `undefined`, so strip it before every write. */
function clean<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
}

function must<T>(v: T | undefined | null, msg: string): T {
  if (v === undefined || v === null) throw new Error(msg);
  return v;
}

function requireRole(user: UserProfile | null, roles: ArtisanRole[]): UserProfile {
  const u = must(user, 'Please sign in first.');
  if (u.status !== 'active') throw new Error('This account is suspended.');
  if (!roles.includes(u.role)) throw new Error('Your role cannot do this.');
  return u;
}

/* =============================== firebase =============================== */

async function fsList<T>(name: string, ...cs: QueryConstraint[]): Promise<T[]> {
  const b = must(getFirebaseBundle(), 'Firebase is not configured.');
  const snap = await getDocs(query(collection(b.db, name), ...cs, limit(200)));
  return snap.docs.map((d) => d.data() as T);
}

async function fsLoad(): Promise<ArtisanSnapshot> {
  const b = must(getFirebaseBundle(), 'Firebase is not configured.');
  const empty = { users: [], quotes: [], bookings: [], complaints: [], verifications: [], actions: [] };
  const uid = b.auth.currentUser?.uid;
  const [categories, professionals] = await Promise.all([
    fsList<ServiceCategory>('service_categories'),
    fsList<Professional>('professionals')
  ]);
  if (!uid) {
    const reviews = await fsList<Review>('reviews', where('status', '==', 'visible'));
    return { dataMode: 'firebase', currentUser: null, categories, professionals, reviews, ...empty };
  }
  const me = (await getDoc(doc(b.db, 'users', uid))).data() as UserProfile | undefined;
  if (!me) return { dataMode: 'firebase', currentUser: null, categories, professionals, reviews: [], ...empty };
  const staff = me.role === 'moderator' || me.role === 'administrator';
  const mine: QueryConstraint[] =
    me.role === 'customer' ? [where('customerUid', '==', uid)] : me.role === 'professional' ? [where('professionalId', '==', uid)] : [];
  const [quotes, bookings, reviews, complaints, verifications, users, actions] = await Promise.all([
    staff || mine.length ? fsList<Quote>('quotes', ...mine) : Promise.resolve([] as Quote[]),
    staff || mine.length ? fsList<Booking>('bookings', ...mine) : Promise.resolve([] as Booking[]),
    staff ? fsList<Review>('reviews') : fsList<Review>('reviews', where('status', '==', 'visible')),
    staff ? fsList<Complaint>('complaints') : Promise.resolve([] as Complaint[]),
    staff ? fsList<VerificationRecord>('verification_records') : Promise.resolve([] as VerificationRecord[]),
    staff ? fsList<UserProfile>('users') : Promise.resolve([me]),
    staff ? fsList<ModerationAction>('moderation_actions') : Promise.resolve([] as ModerationAction[])
  ]);
  return { dataMode: 'firebase', currentUser: me, users, categories, professionals, quotes, bookings, reviews, complaints, verifications, actions };
}

/* ================================ service ================================ */

type Mutator = (s: LocalState, me: UserProfile) => void;

async function mutate(roles: ArtisanRole[], local: Mutator, remote: (me: UserProfile) => Promise<void>): Promise<void> {
  if (getFirebaseBundle()) {
    const snap = await fsLoad();
    const me = requireRole(snap.currentUser, roles);
    await remote(me);
    return;
  }
  const s = readLocal();
  const me = requireRole(s.users.find((u) => u.uid === s.activeUid) ?? null, roles);
  local(s, me);
  writeLocal(s);
}

const db = () => must(getFirebaseBundle(), 'Firebase is not configured.').db;

export const artisanService = {
  async loadSnapshot(): Promise<ArtisanSnapshot> {
    if (getFirebaseBundle()) return fsLoad();
    const s = readLocal();
    return {
      dataMode: 'local-demo',
      currentUser: s.users.find((u) => u.uid === s.activeUid) ?? null,
      users: s.users, categories: s.categories, professionals: s.professionals, quotes: s.quotes, bookings: s.bookings,
      reviews: s.reviews, complaints: s.complaints, verifications: s.verifications, actions: s.actions
    };
  },

  /** Local demo only: switch between the seeded demo accounts. */
  switchDemoRole(role: ArtisanRole): void {
    if (getFirebaseBundle()) return;
    const s = readLocal();
    s.activeUid = DEMO_USER_BY_ROLE[role];
    writeLocal(s);
  },

  resetDemo(): void {
    if (!getFirebaseBundle()) writeLocal(freshLocal());
  },

  async signIn(email: string, password: string): Promise<void> {
    const b = must(getFirebaseBundle(), 'Sign-in needs Firebase to be configured.');
    await signInWithEmailAndPassword(b.auth, email, password);
  },

  async signUp(email: string, password: string, displayName: string, role: 'customer' | 'professional', city: string): Promise<void> {
    const b = must(getFirebaseBundle(), 'Sign-up needs Firebase to be configured.');
    const cred = await createUserWithEmailAndPassword(b.auth, email, password);
    const now = nowISO();
    await setDoc(doc(b.db, 'users', cred.user.uid), {
      uid: cred.user.uid, email, displayName, role, status: 'active', city, createdAt: now, updatedAt: now
    });
  },

  async signOut(): Promise<void> {
    const b = getFirebaseBundle();
    if (b) await fbSignOut(b.auth);
  },

  /* ---------- professional ---------- */

  async saveProfile(input: ProfileInput): Promise<void> {
    const now = nowISO();
    await mutate(
      ['professional'],
      (s, me) => {
        const existing = s.professionals.find((p) => p.id === me.uid);
        if (existing) Object.assign(existing, input, { updatedAt: now });
        else s.professionals.push({ id: me.uid, ownerUid: me.uid, ...input, verificationStatus: 'unverified', createdAt: now, updatedAt: now });
      },
      async (me) => {
        const ref = doc(db(), 'professionals', me.uid);
        if ((await getDoc(ref)).exists()) await updateDoc(ref, { ...input, updatedAt: now });
        else await setDoc(ref, { id: me.uid, ownerUid: me.uid, ...input, verificationStatus: 'unverified', createdAt: now, updatedAt: now });
      }
    );
  },

  async submitVerification(idType: VerificationIdType, referenceNote: string): Promise<void> {
    const now = nowISO();
    await mutate(
      ['professional'],
      (s, me) => {
        const p = must(s.professionals.find((x) => x.id === me.uid), 'Save your business profile first.');
        if (s.verifications.some((v) => v.id === me.uid)) throw new Error('You already submitted documents.');
        s.verifications.push({ id: me.uid, professionalId: me.uid, ownerUid: me.uid, idType, referenceNote, status: 'pending', createdAt: now, updatedAt: now });
        if (p.verificationStatus === 'unverified') Object.assign(p, { verificationStatus: 'pending', updatedAt: now });
      },
      async (me) => {
        await setDoc(doc(db(), 'verification_records', me.uid), {
          id: me.uid, professionalId: me.uid, ownerUid: me.uid, idType, referenceNote, status: 'pending', createdAt: now, updatedAt: now
        });
        await updateDoc(doc(db(), 'professionals', me.uid), { verificationStatus: 'pending', updatedAt: now });
      }
    );
  },

  async respondToQuote(quoteId: string, amountPesewas: number, note: string): Promise<void> {
    if (!Number.isSafeInteger(amountPesewas) || amountPesewas <= 0) throw new Error('Enter a price above GHS 0.00.');
    const now = nowISO();
    await mutate(
      ['professional'],
      (s, me) => {
        const q = must(s.quotes.find((x) => x.id === quoteId && x.professionalId === me.uid), 'Request not found.');
        if (!canMoveQuote('professional', q.status, 'quoted')) throw new Error('This request has already been answered.');
        Object.assign(q, clean({ status: 'quoted' as const, amountPesewas, note: note || undefined, updatedAt: now }));
      },
      async () => {
        await updateDoc(doc(db(), 'quotes', quoteId), clean({ status: 'quoted', amountPesewas, note: note || undefined, updatedAt: now }));
      }
    );
  },

  async advanceBooking(bookingId: string, to: BookingStatus): Promise<void> {
    const now = nowISO();
    await mutate(
      ['customer', 'professional'],
      (s, me) => {
        const b = must(s.bookings.find((x) => x.id === bookingId), 'Job not found.');
        const actor = me.role === 'customer' ? 'customer' : 'professional';
        const mine = actor === 'customer' ? b.customerUid === me.uid : b.professionalId === me.uid;
        if (!mine) throw new Error('This is not your job.');
        if (!canMoveBooking(actor, b.status, to)) throw new Error('That status change is not allowed right now.');
        Object.assign(b, { status: to, updatedAt: now }, to === 'confirmed' ? { confirmedAt: now } : {});
      },
      async () => {
        await updateDoc(doc(db(), 'bookings', bookingId), clean({ status: to, updatedAt: now, confirmedAt: to === 'confirmed' ? now : undefined }));
      }
    );
  },

  /* ---------- customer ---------- */

  async requestQuote(input: { professionalId: string; categoryId: string; problem: string; area: string }): Promise<void> {
    const now = nowISO();
    const id = generateRandomId('q');
    const row = (customerUid: string): Quote => ({ id, customerUid, ...input, status: 'requested', createdAt: now, updatedAt: now });
    await mutate(
      ['customer'],
      (s, me) => {
        const p = must(s.professionals.find((x) => x.id === input.professionalId), 'Professional not found.');
        if (p.verificationStatus === 'suspended') throw new Error('This professional is suspended.');
        s.quotes.push(row(me.uid));
      },
      async (me) => {
        await setDoc(doc(db(), 'quotes', id), row(me.uid));
      }
    );
  },

  /** Accepting a quote also creates the booking (id === quoteId, so retries never duplicate). */
  async decideQuote(quoteId: string, decision: 'accepted' | 'declined'): Promise<void> {
    const now = nowISO();
    await mutate(
      ['customer'],
      (s, me) => {
        const q = must(s.quotes.find((x) => x.id === quoteId && x.customerUid === me.uid), 'Quote not found.');
        if (!canMoveQuote('customer', q.status, decision)) throw new Error('This quote can no longer be changed.');
        Object.assign(q, { status: decision, updatedAt: now });
        if (decision === 'accepted') {
          s.bookings.push({ id: q.id, quoteId: q.id, customerUid: q.customerUid, professionalId: q.professionalId, agreedPesewas: must(q.amountPesewas, 'Quote has no price.'), status: 'booked', createdAt: now, updatedAt: now });
        }
      },
      async (me) => {
        const ref = doc(db(), 'quotes', quoteId);
        const q = must((await getDoc(ref)).data() as Quote | undefined, 'Quote not found.');
        if (q.status === 'quoted') await updateDoc(ref, { status: decision, updatedAt: now });
        if (decision === 'accepted') {
          await setDoc(doc(db(), 'bookings', quoteId), {
            id: quoteId, quoteId, customerUid: me.uid, professionalId: q.professionalId,
            agreedPesewas: must(q.amountPesewas, 'Quote has no price.'), status: 'booked', createdAt: now, updatedAt: now
          });
        }
      }
    );
  },

  async submitReview(bookingId: string, stars: number, text: string): Promise<void> {
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new Error('Choose 1 to 5 stars.');
    const now = nowISO();
    await mutate(
      ['customer'],
      (s, me) => {
        const b = must(s.bookings.find((x) => x.id === bookingId), 'Job not found.');
        if (!canReview(b, me.uid, s.reviews)) throw new Error('You can review only after you confirm the job is complete, and only once.');
        s.reviews.push({ id: b.id, bookingId: b.id, customerUid: me.uid, professionalId: b.professionalId, stars, text, status: 'visible', createdAt: now });
      },
      async (me) => {
        const b = must((await getDoc(doc(db(), 'bookings', bookingId))).data() as Booking | undefined, 'Job not found.');
        await setDoc(doc(db(), 'reviews', bookingId), { id: bookingId, bookingId, customerUid: me.uid, professionalId: b.professionalId, stars, text, status: 'visible', createdAt: now });
      }
    );
  },

  async fileComplaint(targetType: ComplaintTarget, targetId: string, reason: string): Promise<void> {
    const now = nowISO();
    const id = generateRandomId('cmp');
    await mutate(
      ['customer', 'professional'],
      (s, me) => {
        s.complaints.push({ id, reporterUid: me.uid, targetType, targetId, reason, status: 'open', createdAt: now, updatedAt: now });
      },
      async (me) => {
        await setDoc(doc(db(), 'complaints', id), { id, reporterUid: me.uid, targetType, targetId, reason, status: 'open', createdAt: now, updatedAt: now });
      }
    );
  },

  /* ---------- staff ---------- */

  async decideVerification(professionalId: string, decision: 'approved' | 'rejected', reason: string): Promise<void> {
    const now = nowISO();
    const auditId = generateRandomId('act');
    await mutate(
      ['moderator', 'administrator'],
      (s, me) => {
        const v = must(s.verifications.find((x) => x.id === professionalId), 'No documents to review.');
        const p = must(s.professionals.find((x) => x.id === professionalId), 'Professional not found.');
        Object.assign(v, { status: decision, reviewedBy: me.uid, updatedAt: now });
        Object.assign(p, { verificationStatus: decision === 'approved' ? 'verified' : 'unverified', updatedAt: now });
        s.actions.unshift({ id: auditId, actorUid: me.uid, actionType: `verification_${decision}`, targetCollection: 'professionals', targetId: professionalId, reason, createdAt: now });
      },
      async (me) => {
        await updateDoc(doc(db(), 'verification_records', professionalId), { status: decision, reviewedBy: me.uid, updatedAt: now });
        await updateDoc(doc(db(), 'professionals', professionalId), { verificationStatus: decision === 'approved' ? 'verified' : 'unverified', updatedAt: now });
        await setDoc(doc(db(), 'moderation_actions', auditId), { id: auditId, actorUid: me.uid, actionType: `verification_${decision}`, targetCollection: 'professionals', targetId: professionalId, reason, createdAt: now });
      }
    );
  },

  async resolveComplaint(id: string, status: 'resolved' | 'dismissed', reason: string): Promise<void> {
    const now = nowISO();
    const auditId = generateRandomId('act');
    await mutate(
      ['moderator', 'administrator'],
      (s, me) => {
        const c = must(s.complaints.find((x) => x.id === id), 'Complaint not found.');
        Object.assign(c, { status, updatedAt: now });
        s.actions.unshift({ id: auditId, actorUid: me.uid, actionType: `complaint_${status}`, targetCollection: 'complaints', targetId: id, reason, createdAt: now });
      },
      async (me) => {
        await updateDoc(doc(db(), 'complaints', id), { status, updatedAt: now });
        await setDoc(doc(db(), 'moderation_actions', auditId), { id: auditId, actorUid: me.uid, actionType: `complaint_${status}`, targetCollection: 'complaints', targetId: id, reason, createdAt: now });
      }
    );
  },

  async setReviewStatus(id: string, status: 'visible' | 'hidden', reason: string): Promise<void> {
    const now = nowISO();
    const auditId = generateRandomId('act');
    await mutate(
      ['moderator', 'administrator'],
      (s, me) => {
        const r = must(s.reviews.find((x) => x.id === id), 'Review not found.');
        r.status = status;
        s.actions.unshift({ id: auditId, actorUid: me.uid, actionType: `review_${status}`, targetCollection: 'reviews', targetId: id, reason, createdAt: now });
      },
      async (me) => {
        await updateDoc(doc(db(), 'reviews', id), { status });
        await setDoc(doc(db(), 'moderation_actions', auditId), { id: auditId, actorUid: me.uid, actionType: `review_${status}`, targetCollection: 'reviews', targetId: id, reason, createdAt: now });
      }
    );
  },

  async setCategoryActive(id: string, active: boolean): Promise<void> {
    await mutate(
      ['administrator'],
      (s) => {
        const c = must(s.categories.find((x) => x.id === id), 'Category not found.');
        c.active = active;
      },
      async () => {
        await updateDoc(doc(db(), 'service_categories', id), { active });
      }
    );
  },

  async setUserStatus(uid: string, status: 'active' | 'suspended', reason: string): Promise<void> {
    const now = nowISO();
    const auditId = generateRandomId('act');
    await mutate(
      ['administrator'],
      (s, me) => {
        if (uid === me.uid) throw new Error('You cannot suspend your own account.');
        const u = must(s.users.find((x) => x.uid === uid), 'User not found.');
        Object.assign(u, { status, updatedAt: now });
        const p = s.professionals.find((x) => x.id === uid);
        if (p && status === 'suspended') p.verificationStatus = 'suspended';
        s.actions.unshift({ id: auditId, actorUid: me.uid, actionType: `user_${status}`, targetCollection: 'users', targetId: uid, reason, createdAt: now });
      },
      async (me) => {
        await updateDoc(doc(db(), 'users', uid), { status, updatedAt: now });
        if (status === 'suspended') {
          const pref = doc(db(), 'professionals', uid);
          if ((await getDoc(pref)).exists()) await updateDoc(pref, { verificationStatus: 'suspended', updatedAt: now });
        }
        await setDoc(doc(db(), 'moderation_actions', auditId), { id: auditId, actorUid: me.uid, actionType: `user_${status}`, targetCollection: 'users', targetId: uid, reason, createdAt: now });
      }
    );
  }
};
