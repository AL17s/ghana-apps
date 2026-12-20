import { generateRandomId, nowISO } from '@ghana-apps/core';
import { collection, doc, getDoc, getDocs, limit, query, setDoc, updateDoc, where } from 'firebase/firestore';
import {
  SEED_ADDRESSES,
  SEED_SETTINGS,
  SEED_SHARED_SNAPSHOTS,
  SEED_SHARE_TOKENS,
  SEED_USERS
} from '../data/seedData';
import {
  buildSharedAddressSnapshot,
  generateUnguessableShareToken,
  isValidGhanaPostGps
} from '../domain/shareAddressEngine';
import {
  AddressRole,
  AddressSettings,
  SavedAddressRecord,
  ShareFieldSelection,
  ShareTokenMetadata,
  SharedAddressSnapshot,
  UserProfile
} from '../types';
import { getFirebaseBundle } from './firebaseClient';

export interface AddressSnapshot {
  dataMode: 'firebase' | 'local-demo';
  currentUser: UserProfile;
  addresses: SavedAddressRecord[];
  shareTokens: ShareTokenMetadata[];
  sharedSnapshots: Record<string, SharedAddressSnapshot>;
  settings: AddressSettings;
}

const STORAGE_KEY = 'deliveryaddress_gh_demo_v1';
const ROLE_UID: Record<AddressRole, string> = {
  individual_user: 'user-akua-01',
  business_user: 'biz-kofi-02',
  administrator: 'admin-yaa-01'
};

interface LocalState {
  activeRole: AddressRole;
  addresses: SavedAddressRecord[];
  shareTokens: ShareTokenMetadata[];
  sharedSnapshots: Record<string, SharedAddressSnapshot>;
  settings: AddressSettings;
}

function loadLocal(): LocalState {
  if (typeof window !== 'undefined') {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        return JSON.parse(raw) as LocalState;
      } catch {
        // reset
      }
    }
  }
  return {
    activeRole: 'individual_user',
    addresses: structuredClone(SEED_ADDRESSES),
    shareTokens: structuredClone(SEED_SHARE_TOKENS),
    sharedSnapshots: structuredClone(SEED_SHARED_SNAPSHOTS),
    settings: structuredClone(SEED_SETTINGS)
  };
}

function saveLocal(s: LocalState): void {
  if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

export const addressService = {
  async loadSnapshot(preferredRole?: AddressRole): Promise<AddressSnapshot> {
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      const uid = bundle.auth.currentUser.uid;
      const now = nowISO();
      const userSnap = await getDoc(doc(bundle.db, 'users', uid));
      const currentUser: UserProfile = userSnap.exists()
        ? (userSnap.data() as UserProfile)
        : {
            uid,
            email: bundle.auth.currentUser.email || '',
            displayName: bundle.auth.currentUser.displayName || 'Resident',
            role: 'individual_user',
            createdAt: now,
            updatedAt: now
          };
      if (!userSnap.exists()) await setDoc(doc(bundle.db, 'users', uid), currentUser);

      const [addrSnap, tokSnap] = await Promise.all([
        getDocs(query(collection(bundle.db, 'addresses'), where('ownerUid', '==', uid), limit(30))),
        getDocs(query(collection(bundle.db, 'share_tokens'), where('ownerUid', '==', uid), limit(30)))
      ]);
      return {
        dataMode: 'firebase',
        currentUser,
        addresses: addrSnap.docs.map((d) => d.data() as SavedAddressRecord),
        shareTokens: tokSnap.docs.map((d) => d.data() as ShareTokenMetadata),
        sharedSnapshots: {},
        settings: { ...SEED_SETTINGS, uid }
      };
    }

    const s = loadLocal();
    if (preferredRole && preferredRole !== s.activeRole) {
      s.activeRole = preferredRole;
      saveLocal(s);
    }
    const currentUser = SEED_USERS[ROLE_UID[s.activeRole]];
    // Administrators only handle abuse/support and never browse users' private saved addresses unnecessarily
    const isAdmin = currentUser.role === 'administrator';
    return {
      dataMode: 'local-demo',
      currentUser,
      addresses: isAdmin ? [] : s.addresses,
      shareTokens: isAdmin ? s.shareTokens : s.shareTokens,
      sharedSnapshots: s.sharedSnapshots,
      settings: s.settings
    };
  },

  async saveAddress(input: Omit<SavedAddressRecord, 'id' | 'updatedAt'> & { id?: string }): Promise<SavedAddressRecord> {
    if (!isValidGhanaPostGps(input.ghanaPostGps)) {
      throw new Error('GhanaPost GPS must follow format e.g. GA-183-8164.');
    }
    if (input.entrancePhotoLink && !/^https:\/\//.test(input.entrancePhotoLink.trim())) {
      throw new Error('Entrance photo URL must start with https://.');
    }
    const rec: SavedAddressRecord = {
      ...input,
      id: input.id ?? generateRandomId('addr'),
      ghanaPostGps: input.ghanaPostGps.trim().toUpperCase(),
      updatedAt: nowISO()
    };
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await setDoc(doc(bundle.db, 'addresses', rec.id), Object.fromEntries(Object.entries(rec).filter(([, v]) => v !== undefined)));
      return rec;
    }
    const s = loadLocal();
    s.addresses = [rec, ...s.addresses.filter((a) => a.id !== rec.id)];
    saveLocal(s);
    return rec;
  },

  async createShareLink(input: {
    ownerUid: string;
    address: SavedAddressRecord;
    selection: ShareFieldSelection;
    expiryHours: number;
  }): Promise<ShareTokenMetadata> {
    const token = generateUnguessableShareToken();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + Math.max(1, input.expiryHours) * 3_600_000).toISOString();
    const createdAt = now.toISOString();

    const snapshot = buildSharedAddressSnapshot({
      token,
      address: input.address,
      selection: input.selection,
      expiresAt,
      createdAt
    });
    const meta: ShareTokenMetadata = {
      token,
      ownerUid: input.ownerUid,
      addressId: input.address.id,
      addressLabel: input.address.label,
      expiresAt,
      revoked: false,
      createdAt
    };

    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await setDoc(doc(bundle.db, 'shared_addresses', token), snapshot);
      await setDoc(doc(bundle.db, 'share_tokens', token), meta);
      return meta;
    }
    const s = loadLocal();
    s.shareTokens.unshift(meta);
    s.sharedSnapshots[token] = snapshot;
    saveLocal(s);
    return meta;
  },

  async revokeShareLink(token: string): Promise<void> {
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await updateDoc(doc(bundle.db, 'share_tokens', token), { revoked: true });
      await updateDoc(doc(bundle.db, 'shared_addresses', token), { revoked: true });
      return;
    }
    const s = loadLocal();
    const t = s.shareTokens.find((x) => x.token === token);
    if (t) t.revoked = true;
    if (s.sharedSnapshots[token]) s.sharedSnapshots[token].revoked = true;
    saveLocal(s);
  },

  async fetchPublicSharedSnapshot(token: string): Promise<SharedAddressSnapshot | null> {
    const bundle = getFirebaseBundle();
    if (bundle) {
      const snap = await getDoc(doc(bundle.db, 'shared_addresses', token));
      return snap.exists() ? (snap.data() as SharedAddressSnapshot) : null;
    }
    const s = loadLocal();
    return s.sharedSnapshots[token] ?? null;
  }
};
