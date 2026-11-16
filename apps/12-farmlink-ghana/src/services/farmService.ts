import { generateRandomId, nowISO } from '@ghana-apps/core';
import {
  QueryConstraint,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  where
} from 'firebase/firestore';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut as fbSignOut } from 'firebase/auth';
import { SeedBundle, buildSeed } from '../data/seedData';
import { canEnquire, canEditListing, canMoveEnquiry, farmerCanMove, staffCanMove, staleListings } from '../domain/farmEngine';
import {
  Crop,
  Enquiry,
  FarmRecord,
  FarmRole,
  Farmer,
  Listing,
  ListingStatus,
  MarketPrice,
  ModerationAction,
  PriceSource,
  PriceSourceKind,
  RecordType,
  SavedListing,
  Unit,
  UserProfile
} from '../types';
import { getFirebaseBundle } from './firebaseClient';

export interface FarmSnapshot extends SeedBundle {
  dataMode: 'firebase' | 'local-demo';
  currentUser: UserProfile | null;
}

export interface FarmerProfileInput {
  farmName: string;
  region: string;
  district: string;
  cropIds: string[];
  bio: string;
}

export interface ListingInput {
  cropId: string;
  quantity: number;
  unit: Unit;
  harvestDate: string;
  region: string;
  location: string;
  askingPesewasPerUnit: number;
  note: string;
  publish: boolean;
}

const KEY = 'farmlink_demo_state_v1';
const DEMO_USER: Record<FarmRole, string> = { farmer: 'user-esi', buyer: 'user-ama', moderator: 'user-mod', administrator: 'user-admin' };

interface LocalState extends SeedBundle {
  activeUid: string;
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const fresh = (): LocalState => ({ activeUid: DEMO_USER.buyer, ...clone(buildSeed(new Date())) });

function readLocal(): LocalState {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(KEY) : null;
    if (raw) return JSON.parse(raw) as LocalState;
  } catch {
    /* fall through */
  }
  return fresh();
}
const writeLocal = (s: LocalState) => {
  if (typeof window !== 'undefined') window.localStorage.setItem(KEY, JSON.stringify(s));
};

const must = <T,>(v: T | null | undefined, msg: string): T => {
  if (v === null || v === undefined) throw new Error(msg);
  return v;
};

function requireRole(u: UserProfile | null, roles: FarmRole[]): UserProfile {
  const user = must(u, 'Please sign in first.');
  if (user.status !== 'active') throw new Error('This account is suspended.');
  if (!roles.includes(user.role)) throw new Error('Your role cannot do this.');
  return user;
}

function checkListingFields(i: { quantity: number; askingPesewasPerUnit: number; harvestDate: string }) {
  if (!Number.isSafeInteger(i.quantity) || i.quantity <= 0) throw new Error('Quantity must be a whole number above 0.');
  if (!Number.isSafeInteger(i.askingPesewasPerUnit) || i.askingPesewasPerUnit <= 0) throw new Error('Enter a price above GHS 0.00.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(i.harvestDate)) throw new Error('Choose a harvest date.');
}

/* =============================== firebase =============================== */

const fdb = () => must(getFirebaseBundle(), 'Firebase is not configured.').db;

async function list<T>(name: string, ...cs: QueryConstraint[]): Promise<T[]> {
  const snap = await getDocs(query(collection(fdb(), name), ...cs, limit(300)));
  return snap.docs.map((d) => d.data() as T);
}

async function fsLoad(): Promise<FarmSnapshot> {
  const b = must(getFirebaseBundle(), 'Firebase is not configured.');
  const uid = b.auth.currentUser?.uid;
  const [crops, sources, prices, farmers, activeListings] = await Promise.all([
    list<Crop>('crops'), list<PriceSource>('price_sources'), list<MarketPrice>('market_prices'), list<Farmer>('farmers'),
    list<Listing>('produce_listings', where('status', '==', 'active'))
  ]);
  const base = { dataMode: 'firebase' as const, crops, sources, prices, farmers };
  const none = { users: [], enquiries: [], saved: [], records: [], actions: [] };
  const me = uid ? ((await getDoc(doc(b.db, 'users', uid))).data() as UserProfile | undefined) : undefined;
  if (!me) return { ...base, ...none, currentUser: null, listings: activeListings };
  const staff = me.role === 'moderator' || me.role === 'administrator';
  const own = me.role === 'farmer' ? await list<Listing>('produce_listings', where('farmerId', '==', uid)) : [];
  const allListings = staff ? await list<Listing>('produce_listings') : own;
  const listings = Array.from(new Map([...activeListings, ...allListings].map((l) => [l.id, l])).values());
  const [enquiries, saved, records, users, actions] = await Promise.all([
    me.role === 'buyer' ? list<Enquiry>('enquiries', where('buyerUid', '==', uid)) : me.role === 'farmer' ? list<Enquiry>('enquiries', where('farmerId', '==', uid)) : staff ? list<Enquiry>('enquiries') : Promise.resolve([] as Enquiry[]),
    me.role === 'buyer' ? list<SavedListing>('saved_listings', where('buyerUid', '==', uid)) : Promise.resolve([] as SavedListing[]),
    me.role === 'farmer' ? list<FarmRecord>('farm_records', where('ownerUid', '==', uid)) : Promise.resolve([] as FarmRecord[]),
    staff ? list<UserProfile>('users') : Promise.resolve([me]),
    staff ? list<ModerationAction>('moderation_actions') : Promise.resolve([] as ModerationAction[])
  ]);
  return { ...base, currentUser: me, listings, enquiries, saved, records, users, actions };
}

type Mutator = (s: LocalState, me: UserProfile) => void;

async function mutate(roles: FarmRole[], local: Mutator, remote: (me: UserProfile) => Promise<void>): Promise<void> {
  if (getFirebaseBundle()) {
    const snap = await fsLoad();
    await remote(requireRole(snap.currentUser, roles));
    return;
  }
  const s = readLocal();
  const me = requireRole(s.users.find((u) => u.uid === s.activeUid) ?? null, roles);
  local(s, me);
  writeLocal(s);
}

const audit = (actorUid: string, actionType: string, targetCollection: string, targetId: string, reason: string): ModerationAction => ({
  id: generateRandomId('act'), actorUid, actionType, targetCollection, targetId, reason, createdAt: nowISO()
});

/* ================================ service ================================ */

export const farmService = {
  async loadSnapshot(): Promise<FarmSnapshot> {
    if (getFirebaseBundle()) return fsLoad();
    const s = readLocal();
    return { ...s, dataMode: 'local-demo', currentUser: s.users.find((u) => u.uid === s.activeUid) ?? null };
  },
  switchDemoRole(role: FarmRole): void {
    if (getFirebaseBundle()) return;
    const s = readLocal();
    s.activeUid = DEMO_USER[role];
    writeLocal(s);
  },
  resetDemo(): void {
    if (!getFirebaseBundle()) writeLocal(fresh());
  },
  async signIn(email: string, password: string): Promise<void> {
    await signInWithEmailAndPassword(must(getFirebaseBundle(), 'Sign-in needs Firebase.').auth, email, password);
  },
  async signUp(email: string, password: string, displayName: string, role: 'farmer' | 'buyer'): Promise<void> {
    const b = must(getFirebaseBundle(), 'Sign-up needs Firebase.');
    const cred = await createUserWithEmailAndPassword(b.auth, email, password);
    const now = nowISO();
    await setDoc(doc(b.db, 'users', cred.user.uid), { uid: cred.user.uid, email, displayName, role, status: 'active', createdAt: now, updatedAt: now });
  },
  async signOut(): Promise<void> {
    const b = getFirebaseBundle();
    if (b) await fbSignOut(b.auth);
  },

  /* ---------- farmer ---------- */

  async saveFarmerProfile(input: FarmerProfileInput): Promise<void> {
    if (input.cropIds.length === 0) throw new Error('Choose at least one crop you grow.');
    const now = nowISO();
    await mutate(
      ['farmer'],
      (s, me) => {
        const f = s.farmers.find((x) => x.id === me.uid);
        if (f) Object.assign(f, input, { updatedAt: now });
        else s.farmers.push({ id: me.uid, ownerUid: me.uid, ...input, verificationStatus: 'unverified', createdAt: now, updatedAt: now });
      },
      async (me) => {
        const ref = doc(fdb(), 'farmers', me.uid);
        if ((await getDoc(ref)).exists()) await updateDoc(ref, { ...input, updatedAt: now });
        else await setDoc(ref, { id: me.uid, ownerUid: me.uid, ...input, verificationStatus: 'unverified', createdAt: now, updatedAt: now });
      }
    );
  },

  async requestVerification(): Promise<void> {
    const now = nowISO();
    await mutate(
      ['farmer'],
      (s, me) => {
        const f = must(s.farmers.find((x) => x.id === me.uid), 'Save your farm profile first.');
        if (f.verificationStatus !== 'unverified') throw new Error('Verification was already requested.');
        Object.assign(f, { verificationStatus: 'pending', updatedAt: now });
      },
      async (me) => {
        await updateDoc(doc(fdb(), 'farmers', me.uid), { verificationStatus: 'pending', updatedAt: now });
      }
    );
  },

  async createListing(input: ListingInput): Promise<void> {
    checkListingFields(input);
    const now = nowISO();
    const id = generateRandomId('lst');
    const row = (farmerId: string): Listing => ({
      id, farmerId, cropId: input.cropId, quantity: input.quantity, unit: input.unit, harvestDate: input.harvestDate, region: input.region,
      location: input.location, askingPesewasPerUnit: input.askingPesewasPerUnit, status: input.publish ? 'active' : 'draft', note: input.note, createdAt: now, updatedAt: now
    });
    await mutate(
      ['farmer'],
      (s, me) => {
        const f = must(s.farmers.find((x) => x.id === me.uid), 'Save your farm profile first.');
        if (f.verificationStatus === 'suspended') throw new Error('Your farm is suspended.');
        if (!s.crops.find((c) => c.id === input.cropId)?.active) throw new Error('That crop is not available.');
        s.listings.unshift(row(me.uid));
      },
      async (me) => {
        await setDoc(doc(fdb(), 'produce_listings', id), row(me.uid));
      }
    );
  },

  async updateListing(id: string, patch: { quantity: number; askingPesewasPerUnit: number; harvestDate: string; note: string }): Promise<void> {
    checkListingFields(patch);
    const now = nowISO();
    await mutate(
      ['farmer'],
      (s, me) => {
        const l = must(s.listings.find((x) => x.id === id && x.farmerId === me.uid), 'Listing not found.');
        if (!canEditListing(l.status)) throw new Error('This listing can no longer be edited.');
        Object.assign(l, patch, { updatedAt: now });
      },
      async () => {
        await updateDoc(doc(fdb(), 'produce_listings', id), { ...patch, updatedAt: now });
      }
    );
  },

  async setListingStatus(id: string, to: ListingStatus): Promise<void> {
    const now = nowISO();
    await mutate(
      ['farmer'],
      (s, me) => {
        const l = must(s.listings.find((x) => x.id === id && x.farmerId === me.uid), 'Listing not found.');
        if (!farmerCanMove(l.status, to)) throw new Error('That status change is not allowed.');
        Object.assign(l, { status: to, updatedAt: now });
      },
      async () => {
        await updateDoc(doc(fdb(), 'produce_listings', id), { status: to, updatedAt: now });
      }
    );
  },

  async replyToEnquiry(id: string, reply: string): Promise<void> {
    if (!reply.trim()) throw new Error('Write a reply.');
    const now = nowISO();
    await mutate(
      ['farmer'],
      (s, me) => {
        const e = must(s.enquiries.find((x) => x.id === id && x.farmerId === me.uid), 'Enquiry not found.');
        if (!canMoveEnquiry('farmer', e.status, 'replied')) throw new Error('This enquiry has already been answered.');
        Object.assign(e, { status: 'replied', reply: reply.trim(), repliedAt: now, updatedAt: now });
      },
      async () => {
        await updateDoc(doc(fdb(), 'enquiries', id), { status: 'replied', reply: reply.trim(), repliedAt: now, updatedAt: now });
      }
    );
  },

  async addFarmRecord(input: { recordType: RecordType; cropId: string; date: string; amountPesewas: number; note: string }): Promise<void> {
    if (!Number.isSafeInteger(input.amountPesewas) || input.amountPesewas < 0) throw new Error('Amount must be GHS 0.00 or more.');
    const id = generateRandomId('rec');
    const now = nowISO();
    await mutate(
      ['farmer'],
      (s, me) => {
        s.records.unshift({ id, ownerUid: me.uid, ...input, createdAt: now });
      },
      async (me) => {
        await setDoc(doc(fdb(), 'farm_records', id), { id, ownerUid: me.uid, ...input, createdAt: now });
      }
    );
  },

  /* ---------- buyer ---------- */

  async sendEnquiry(listingId: string, message: string, quantityWanted: number): Promise<void> {
    if (message.trim().length < 5) throw new Error('Write a short message (at least 5 characters).');
    if (!Number.isSafeInteger(quantityWanted) || quantityWanted <= 0) throw new Error('Enter how many units you want.');
    const id = generateRandomId('enq');
    const now = nowISO();
    const row = (l: Listing, buyerUid: string): Enquiry => ({ id, listingId, farmerId: l.farmerId, buyerUid, message: message.trim(), quantityWanted, status: 'open', createdAt: now, updatedAt: now });
    await mutate(
      ['buyer'],
      (s, me) => {
        const l = must(s.listings.find((x) => x.id === listingId), 'Listing not found.');
        if (!canEnquire(l, s.farmers.find((f) => f.id === l.farmerId))) throw new Error('This listing is not open for enquiries.');
        s.enquiries.unshift(row(l, me.uid));
      },
      async (me) => {
        const l = must((await getDoc(doc(fdb(), 'produce_listings', listingId))).data() as Listing | undefined, 'Listing not found.');
        await setDoc(doc(fdb(), 'enquiries', id), row(l, me.uid));
      }
    );
  },

  async closeEnquiry(id: string): Promise<void> {
    const now = nowISO();
    await mutate(
      ['buyer', 'farmer'],
      (s, me) => {
        const e = must(s.enquiries.find((x) => x.id === id && (x.buyerUid === me.uid || x.farmerId === me.uid)), 'Enquiry not found.');
        if (!canMoveEnquiry(me.role === 'buyer' ? 'buyer' : 'farmer', e.status, 'closed')) throw new Error('This enquiry is already closed.');
        Object.assign(e, { status: 'closed', updatedAt: now });
      },
      async () => {
        await updateDoc(doc(fdb(), 'enquiries', id), { status: 'closed', updatedAt: now });
      }
    );
  },

  async toggleSaved(listingId: string): Promise<void> {
    await mutate(
      ['buyer'],
      (s, me) => {
        const id = `${me.uid}_${listingId}`;
        const i = s.saved.findIndex((x) => x.id === id);
        if (i >= 0) s.saved.splice(i, 1);
        else s.saved.push({ id, buyerUid: me.uid, listingId, createdAt: nowISO() });
      },
      async (me) => {
        const id = `${me.uid}_${listingId}`;
        const ref = doc(fdb(), 'saved_listings', id);
        if ((await getDoc(ref)).exists()) await deleteDoc(ref);
        else await setDoc(ref, { id, buyerUid: me.uid, listingId, createdAt: nowISO() });
      }
    );
  },

  /* ---------- staff ---------- */

  async moderateListing(id: string, to: 'hidden' | 'active' | 'expired', reason: string): Promise<void> {
    const now = nowISO();
    await mutate(
      ['moderator', 'administrator'],
      (s, me) => {
        const l = must(s.listings.find((x) => x.id === id), 'Listing not found.');
        if (!staffCanMove(l.status, to)) throw new Error('That change is not allowed for this listing.');
        Object.assign(l, { status: to, updatedAt: now });
        s.actions.unshift(audit(me.uid, `listing_${to}`, 'produce_listings', id, reason));
      },
      async (me) => {
        await updateDoc(doc(fdb(), 'produce_listings', id), { status: to, updatedAt: now });
        const a = audit(me.uid, `listing_${to}`, 'produce_listings', id, reason);
        await setDoc(doc(fdb(), 'moderation_actions', a.id), a);
      }
    );
  },

  /** Expires every active listing untouched for more than 14 days. Returns how many were expired. */
  async expireStaleListings(reason: string): Promise<number> {
    const snap = await this.loadSnapshot();
    const stale = staleListings(snap.listings, new Date());
    for (const l of stale) await this.moderateListing(l.id, 'expired', reason);
    return stale.length;
  },

  async decideFarmer(id: string, to: 'verified' | 'unverified' | 'suspended', reason: string): Promise<void> {
    const now = nowISO();
    await mutate(
      ['moderator', 'administrator'],
      (s, me) => {
        const f = must(s.farmers.find((x) => x.id === id), 'Farmer not found.');
        f.verificationStatus = to;
        f.updatedAt = now;
        s.actions.unshift(audit(me.uid, `farmer_${to}`, 'farmers', id, reason));
      },
      async (me) => {
        await updateDoc(doc(fdb(), 'farmers', id), { verificationStatus: to, updatedAt: now });
        const a = audit(me.uid, `farmer_${to}`, 'farmers', id, reason);
        await setDoc(doc(fdb(), 'moderation_actions', a.id), a);
      }
    );
  },

  async addMarketPrice(input: { cropId: string; region: string; market: string; unit: Unit; pricePesewas: number; sourceId: string; observedOn: string }): Promise<void> {
    if (!Number.isSafeInteger(input.pricePesewas) || input.pricePesewas <= 0) throw new Error('Enter a price above GHS 0.00.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.observedOn)) throw new Error('Choose the date the price was observed.');
    const id = generateRandomId('mp');
    const now = nowISO();
    await mutate(
      ['moderator', 'administrator'],
      (s, me) => {
        if (!s.sources.find((x) => x.id === input.sourceId)?.active) throw new Error('Choose an active price source.');
        s.prices.push({ id, ...input, createdBy: me.uid, createdAt: now });
      },
      async (me) => {
        await setDoc(doc(fdb(), 'market_prices', id), { id, ...input, createdBy: me.uid, createdAt: now });
      }
    );
  },

  async addCrop(name: string, defaultUnit: Unit): Promise<void> {
    if (name.trim().length < 2) throw new Error('Enter a crop name.');
    const id = `cr-${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    await mutate(
      ['administrator'],
      (s) => {
        if (s.crops.some((c) => c.id === id)) throw new Error('That crop already exists.');
        s.crops.push({ id, name: name.trim(), defaultUnit, active: true });
      },
      async () => {
        await setDoc(doc(fdb(), 'crops', id), { id, name: name.trim(), defaultUnit, active: true });
      }
    );
  },

  async setCropActive(id: string, active: boolean): Promise<void> {
    await mutate(
      ['administrator'],
      (s) => {
        must(s.crops.find((c) => c.id === id), 'Crop not found.').active = active;
      },
      async () => {
        await updateDoc(doc(fdb(), 'crops', id), { active });
      }
    );
  },

  async addPriceSource(name: string, kind: PriceSourceKind): Promise<void> {
    if (name.trim().length < 2) throw new Error('Enter a source name.');
    const id = generateRandomId('src');
    await mutate(
      ['administrator'],
      (s) => {
        s.sources.push({ id, name: name.trim(), kind, active: true });
      },
      async () => {
        await setDoc(doc(fdb(), 'price_sources', id), { id, name: name.trim(), kind, active: true });
      }
    );
  },

  async setSourceActive(id: string, active: boolean): Promise<void> {
    await mutate(
      ['administrator'],
      (s) => {
        must(s.sources.find((c) => c.id === id), 'Source not found.').active = active;
      },
      async () => {
        await updateDoc(doc(fdb(), 'price_sources', id), { active });
      }
    );
  },

  async setUserStatus(uid: string, status: 'active' | 'suspended', reason: string): Promise<void> {
    const now = nowISO();
    await mutate(
      ['administrator'],
      (s, me) => {
        if (uid === me.uid) throw new Error('You cannot suspend your own account.');
        const u = must(s.users.find((x) => x.uid === uid), 'User not found.');
        Object.assign(u, { status, updatedAt: now });
        const f = s.farmers.find((x) => x.id === uid);
        if (f && status === 'suspended') f.verificationStatus = 'suspended';
        s.actions.unshift(audit(me.uid, `user_${status}`, 'users', uid, reason));
      },
      async (me) => {
        await updateDoc(doc(fdb(), 'users', uid), { status, updatedAt: now });
        const fref = doc(fdb(), 'farmers', uid);
        if (status === 'suspended' && (await getDoc(fref)).exists()) await updateDoc(fref, { verificationStatus: 'suspended', updatedAt: now });
        const a = audit(me.uid, `user_${status}`, 'users', uid, reason);
        await setDoc(doc(fdb(), 'moderation_actions', a.id), a);
      }
    );
  }
};
