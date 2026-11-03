import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { generateRandomId, nowISO, todayAccraDate } from '@ghana-apps/core';
import {
  DEMO_MED_USERS,
  SEED_ALERTS,
  SEED_ALIASES,
  SEED_AVAILABILITY_LOGS,
  SEED_MEDICINES,
  SEED_PHARMACIES,
  SEED_PHARMACY_USERS,
  SEED_PRICES,
  SEED_SAVED_MEDICINES,
  SEED_VERIFICATIONS,
  createDynamicSeedInventory,
} from '../data/seedData';
import { getFirebaseBundle } from './firebaseClient';
import type {
  AvailabilityUpdateLog,
  IndicativePriceRecord,
  MedUserProfile,
  MedicineAliasRecord,
  MedicineRecord,
  PharmacyInventoryRecord,
  PharmacyRecord,
  PharmacyUserMembership,
  ReportedStockStatus,
  SavedMedicineRecord,
  StockAlertRequest,
  VerificationRecord,
} from '../types';

const STORAGE_KEY = 'medfind_ghana_demo_state_v1';

interface LocalMedState {
  activeDemoUid: string;
  users: Record<string, MedUserProfile>;
  medicines: MedicineRecord[];
  aliases: MedicineAliasRecord[];
  pharmacies: PharmacyRecord[];
  pharmacyUsers: PharmacyUserMembership[];
  inventory: PharmacyInventoryRecord[];
  prices: IndicativePriceRecord[];
  availabilityLogs: AvailabilityUpdateLog[];
  savedMedicines: SavedMedicineRecord[];
  alerts: StockAlertRequest[];
  verifications: VerificationRecord[];
}

function loadLocalMedState(): LocalMedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as LocalMedState;
  } catch {
    // ignore
  }
  const initial: LocalMedState = {
    activeDemoUid: 'uid-patient-adwoa',
    users: { ...DEMO_MED_USERS },
    medicines: [...SEED_MEDICINES],
    aliases: [...SEED_ALIASES],
    pharmacies: [...SEED_PHARMACIES],
    pharmacyUsers: [...SEED_PHARMACY_USERS],
    inventory: createDynamicSeedInventory(),
    prices: [...SEED_PRICES],
    availabilityLogs: [...SEED_AVAILABILITY_LOGS],
    savedMedicines: [...SEED_SAVED_MEDICINES],
    alerts: [...SEED_ALERTS],
    verifications: [...SEED_VERIFICATIONS],
  };
  saveLocalMedState(initial);
  return initial;
}

function saveLocalMedState(state: LocalMedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export interface MedWorkspaceSnapshot {
  currentUser: MedUserProfile;
  isLiveFirebase: boolean;
  medicines: MedicineRecord[];
  aliases: MedicineAliasRecord[];
  pharmacies: PharmacyRecord[];
  myPharmacyMemberships: PharmacyUserMembership[];
  inventory: PharmacyInventoryRecord[];
  prices: IndicativePriceRecord[];
  availabilityLogs: AvailabilityUpdateLog[];
  savedMedicines: SavedMedicineRecord[];
  alerts: StockAlertRequest[];
  verifications: VerificationRecord[];
}

export function setDemoMedUser(uid: string): void {
  const s = loadLocalMedState();
  if (s.users[uid]) {
    s.activeDemoUid = uid;
    saveLocalMedState(s);
  }
}

export function resetDemoMedState(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export async function fetchMedWorkspace(authUid?: string | null): Promise<MedWorkspaceSnapshot> {
  const bundle = getFirebaseBundle();

  if (bundle.isConfigured && bundle.db && authUid) {
    const db = bundle.db;
    const userRef = doc(db, 'users', authUid);
    const userSnap = await getDoc(userRef);
    let profile: MedUserProfile;
    if (userSnap.exists()) {
      profile = userSnap.data() as MedUserProfile;
    } else {
      profile = {
        uid: authUid,
        displayName: 'Ghana Patient User',
        email: 'user@medfind.gh',
        role: 'public_user',
        city: 'Accra',
        createdAt: nowISO(),
      };
      await setDoc(userRef, profile);
    }

    const isMod = profile.role === 'admin' || profile.role === 'moderator';

    const [medSnaps, aliasSnaps, pharmSnaps, memSnaps, invSnaps, priceSnaps, savedSnaps, alertSnaps] =
      await Promise.all([
        getDocs(query(collection(db, 'medicines'), limit(60))),
        getDocs(query(collection(db, 'medicine_aliases'), limit(100))),
        getDocs(query(collection(db, 'pharmacies'), limit(50))),
        getDocs(query(collection(db, 'pharmacy_users'), where('uid', '==', authUid), limit(20))),
        getDocs(query(collection(db, 'inventory'), limit(100))),
        getDocs(query(collection(db, 'prices'), limit(100))),
        getDocs(query(collection(db, 'saved_medicines'), where('uid', '==', authUid), limit(40))),
        getDocs(query(collection(db, 'alerts'), where('uid', '==', authUid), limit(40))),
      ]);

    let verifications: VerificationRecord[] = [];
    if (isMod) {
      const verSnaps = await getDocs(query(collection(db, 'verification_records'), limit(50)));
      verifications = verSnaps.docs.map((d) => d.data() as VerificationRecord);
    }

    return {
      currentUser: profile,
      isLiveFirebase: true,
      medicines: medSnaps.docs.length
        ? medSnaps.docs.map((d) => d.data() as MedicineRecord)
        : SEED_MEDICINES,
      aliases: aliasSnaps.docs.length
        ? aliasSnaps.docs.map((d) => d.data() as MedicineAliasRecord)
        : SEED_ALIASES,
      pharmacies: pharmSnaps.docs.length
        ? pharmSnaps.docs.map((d) => d.data() as PharmacyRecord)
        : SEED_PHARMACIES,
      myPharmacyMemberships: memSnaps.docs.map((d) => d.data() as PharmacyUserMembership),
      inventory: invSnaps.docs.map((d) => d.data() as PharmacyInventoryRecord),
      prices: priceSnaps.docs.map((d) => d.data() as IndicativePriceRecord),
      availabilityLogs: [],
      savedMedicines: savedSnaps.docs.map((d) => d.data() as SavedMedicineRecord),
      alerts: alertSnaps.docs.map((d) => d.data() as StockAlertRequest),
      verifications,
    };
  }

  const state = loadLocalMedState();
  const currentUser = state.users[state.activeDemoUid] ?? DEMO_MED_USERS['uid-patient-adwoa'];
  const isMod = currentUser.role === 'admin' || currentUser.role === 'moderator';

  return {
    currentUser,
    isLiveFirebase: false,
    medicines: state.medicines,
    aliases: state.aliases,
    pharmacies: state.pharmacies,
    myPharmacyMemberships: state.pharmacyUsers.filter(
      (m) => m.uid === currentUser.uid && m.isActive,
    ),
    inventory: state.inventory,
    prices: state.prices,
    availabilityLogs: state.availabilityLogs,
    savedMedicines: state.savedMedicines.filter((s) => s.uid === currentUser.uid),
    alerts: state.alerts.filter((a) => a.uid === currentUser.uid),
    verifications: isMod ? state.verifications : [],
  };
}

export async function updatePharmacyStockAndPrice(
  actor: MedUserProfile,
  memberships: PharmacyUserMembership[],
  input: {
    pharmacyId: string;
    medicineId: string;
    reportedStatus: ReportedStockStatus;
    packUnitLabel: string;
    indicativePricePesewas: number;
    priceDate?: string;
  },
): Promise<void> {
  const isMod = actor.role === 'admin' || actor.role === 'moderator';
  const hasMembership = memberships.some(
    (m) => m.pharmacyId === input.pharmacyId && m.uid === actor.uid && m.isActive,
  );
  if (!isMod && !(actor.role === 'pharmacy_operator' && hasMembership)) {
    throw new Error('Unauthorized: you are not an active verified operator for this pharmacy.');
  }
  if (!Number.isInteger(input.indicativePricePesewas) || input.indicativePricePesewas <= 0) {
    throw new Error('Indicative price must be a positive integer in pesewas.');
  }

  const now = nowISO();
  const priceDate = input.priceDate || todayAccraDate();
  const docId = `${input.pharmacyId}_${input.medicineId}`;

  const invRecord: PharmacyInventoryRecord = {
    id: docId,
    pharmacyId: input.pharmacyId,
    medicineId: input.medicineId,
    reportedStatus: input.reportedStatus,
    packUnitLabel: input.packUnitLabel.trim() || 'Standard Pack',
    updatedByUid: actor.uid,
    lastReportedAt: now,
  };

  const priceRecord: IndicativePriceRecord = {
    id: docId,
    pharmacyId: input.pharmacyId,
    medicineId: input.medicineId,
    indicativePricePesewas: input.indicativePricePesewas,
    priceDate,
    packUnitLabel: invRecord.packUnitLabel,
    updatedByUid: actor.uid,
    updatedAt: now,
  };

  const logEntry: AvailabilityUpdateLog = {
    id: generateRandomId('upd'),
    pharmacyId: input.pharmacyId,
    medicineId: input.medicineId,
    reportedStatus: input.reportedStatus,
    indicativePricePesewas: input.indicativePricePesewas,
    priceDate,
    actorUid: actor.uid,
    createdAt: now,
  };

  const bundle = getFirebaseBundle();
  if (bundle.isConfigured && bundle.db) {
    await setDoc(doc(bundle.db, 'inventory', docId), invRecord);
    await setDoc(doc(bundle.db, 'prices', docId), priceRecord);
    await setDoc(doc(bundle.db, 'availability_updates', logEntry.id), logEntry);
    return;
  }

  const state = loadLocalMedState();
  state.inventory = [invRecord, ...state.inventory.filter((i) => i.id !== docId)];
  state.prices = [priceRecord, ...state.prices.filter((p) => p.id !== docId)];
  state.availabilityLogs = [logEntry, ...state.availabilityLogs];
  saveLocalMedState(state);
}

export async function toggleSavedMedicine(
  actor: MedUserProfile,
  medicineId: string,
): Promise<void> {
  const savedId = `${actor.uid}_${medicineId}`;
  const bundle = getFirebaseBundle();
  if (bundle.isConfigured && bundle.db) {
    const ref = doc(bundle.db, 'saved_medicines', savedId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, { id: savedId, uid: actor.uid, medicineId, createdAt: nowISO() });
    }
    return;
  }

  const state = loadLocalMedState();
  const exists = state.savedMedicines.some((s) => s.id === savedId);
  state.savedMedicines = exists
    ? state.savedMedicines.filter((s) => s.id !== savedId)
    : [...state.savedMedicines, { id: savedId, uid: actor.uid, medicineId, createdAt: nowISO() }];
  saveLocalMedState(state);
}

export async function createStockAlertRequest(
  actor: MedUserProfile,
  medicineId: string,
  preferredCity: string,
): Promise<void> {
  const alert: StockAlertRequest = {
    id: generateRandomId('alrt'),
    uid: actor.uid,
    medicineId,
    preferredCity: preferredCity.trim() || 'Accra',
    status: 'ACTIVE',
    createdAt: nowISO(),
  };

  const bundle = getFirebaseBundle();
  if (bundle.isConfigured && bundle.db) {
    await setDoc(doc(bundle.db, 'alerts', alert.id), alert);
    return;
  }
  const state = loadLocalMedState();
  state.alerts = [alert, ...state.alerts];
  saveLocalMedState(state);
}

export async function verifyPharmacyRecord(
  actor: MedUserProfile,
  pharmacyId: string,
  isVerified: boolean,
  notes: string,
): Promise<void> {
  if (actor.role !== 'admin' && actor.role !== 'moderator') {
    throw new Error('Moderator or administrator permissions required.');
  }
  const ver: VerificationRecord = {
    id: generateRandomId('ver'),
    actorUid: actor.uid,
    targetType: 'PHARMACY',
    targetId: pharmacyId,
    action: isVerified ? 'VERIFIED_PHARMACY' : 'SUSPENDED_VERIFICATION',
    notes: notes.trim() || 'Pharmacy Council Ghana verification update',
    createdAt: nowISO(),
  };

  const bundle = getFirebaseBundle();
  if (bundle.isConfigured && bundle.db) {
    await updateDoc(doc(bundle.db, 'pharmacies', pharmacyId), { isVerified });
    await setDoc(doc(bundle.db, 'verification_records', ver.id), ver);
    return;
  }
  const state = loadLocalMedState();
  state.pharmacies = state.pharmacies.map((p) =>
    p.id === pharmacyId ? { ...p, isVerified } : p,
  );
  state.verifications = [ver, ...state.verifications];
  saveLocalMedState(state);
}
