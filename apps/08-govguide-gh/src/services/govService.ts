import {
  collection,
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
import { canPublishServiceGuide } from '../domain/govGuideEngine';
import {
  DEMO_GOV_USERS,
  SEED_SAVED_CHECKLISTS,
  SEED_SERVICES,
  SEED_SERVICE_FEES,
  SEED_SERVICE_OFFICES,
  SEED_SUGGESTIONS,
  SEED_VERIFICATION_LOGS,
} from '../data/seedData';
import { getFirebaseBundle } from './firebaseClient';
import type {
  ChangeSuggestionRecord,
  GovUserProfile,
  PublicServiceGuide,
  SavedChecklistRecord,
  ServiceFeeTier,
  ServiceOfficeRecord,
  VerificationLogEntry,
} from '../types';

const STORAGE_KEY = 'govguide_gh_demo_state_v1';

interface LocalGovState {
  activeDemoUid: string;
  users: Record<string, GovUserProfile>;
  services: PublicServiceGuide[];
  fees: ServiceFeeTier[];
  offices: ServiceOfficeRecord[];
  checklists: SavedChecklistRecord[];
  suggestions: ChangeSuggestionRecord[];
  verificationLogs: VerificationLogEntry[];
}

function loadLocalGovState(): LocalGovState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as LocalGovState;
  } catch {
    // ignore
  }
  const initial: LocalGovState = {
    activeDemoUid: 'uid-cit-afua',
    users: { ...DEMO_GOV_USERS },
    services: [...SEED_SERVICES],
    fees: [...SEED_SERVICE_FEES],
    offices: [...SEED_SERVICE_OFFICES],
    checklists: [...SEED_SAVED_CHECKLISTS],
    suggestions: [...SEED_SUGGESTIONS],
    verificationLogs: [...SEED_VERIFICATION_LOGS],
  };
  saveLocalGovState(initial);
  return initial;
}

function saveLocalGovState(state: LocalGovState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export interface GovWorkspaceSnapshot {
  currentUser: GovUserProfile;
  isLiveFirebase: boolean;
  services: PublicServiceGuide[];
  fees: ServiceFeeTier[];
  offices: ServiceOfficeRecord[];
  checklists: SavedChecklistRecord[];
  suggestions: ChangeSuggestionRecord[];
  verificationLogs: VerificationLogEntry[];
}

export function setDemoGovUser(uid: string): void {
  const s = loadLocalGovState();
  if (s.users[uid]) {
    s.activeDemoUid = uid;
    saveLocalGovState(s);
  }
}

export function resetDemoGovState(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export function isStaffRole(role: GovUserProfile['role']): boolean {
  return role === 'editor' || role === 'content_reviewer' || role === 'admin';
}

export async function fetchGovWorkspace(authUid?: string | null): Promise<GovWorkspaceSnapshot> {
  const bundle = getFirebaseBundle();

  if (bundle.isConfigured && bundle.db && authUid) {
    const db = bundle.db;
    const userRef = doc(db, 'users', authUid);
    const userSnap = await getDoc(userRef);
    let profile: GovUserProfile;
    if (userSnap.exists()) {
      profile = userSnap.data() as GovUserProfile;
    } else {
      profile = {
        uid: authUid,
        displayName: 'Ghana Citizen',
        email: 'citizen@govguide.gh',
        role: 'citizen',
        city: 'Accra',
        createdAt: nowISO(),
      };
      await setDoc(userRef, profile);
    }

    const staff = isStaffRole(profile.role);
    const svcQuery = staff
      ? query(collection(db, 'services'), limit(60))
      : query(
          collection(db, 'services'),
          where('isPublished', '==', true),
          where('verificationStatus', '==', 'VERIFIED'),
          limit(60),
        );

    const [svcSnaps, feeSnaps, offSnaps, chkSnaps, logSnaps] = await Promise.all([
      getDocs(svcQuery),
      getDocs(query(collection(db, 'service_fees'), limit(100))),
      getDocs(query(collection(db, 'service_offices'), limit(100))),
      getDocs(query(collection(db, 'saved_checklists'), where('uid', '==', authUid), limit(40))),
      getDocs(query(collection(db, 'verification_logs'), limit(50))),
    ]);

    let suggestions: ChangeSuggestionRecord[] = [];
    if (staff) {
      const sugSnaps = await getDocs(query(collection(db, 'change_suggestions'), limit(50)));
      suggestions = sugSnaps.docs.map((d) => d.data() as ChangeSuggestionRecord);
    }

    return {
      currentUser: profile,
      isLiveFirebase: true,
      services: svcSnaps.docs.length
        ? svcSnaps.docs.map((d) => d.data() as PublicServiceGuide)
        : SEED_SERVICES.filter((s) => staff || (s.isPublished && s.verificationStatus === 'VERIFIED')),
      fees: feeSnaps.docs.length
        ? feeSnaps.docs.map((d) => d.data() as ServiceFeeTier)
        : SEED_SERVICE_FEES,
      offices: offSnaps.docs.length
        ? offSnaps.docs.map((d) => d.data() as ServiceOfficeRecord)
        : SEED_SERVICE_OFFICES,
      checklists: chkSnaps.docs.map((d) => d.data() as SavedChecklistRecord),
      suggestions,
      verificationLogs: logSnaps.docs.length
        ? logSnaps.docs.map((d) => d.data() as VerificationLogEntry)
        : SEED_VERIFICATION_LOGS,
    };
  }

  const state = loadLocalGovState();
  const currentUser = state.users[state.activeDemoUid] ?? DEMO_GOV_USERS['uid-cit-afua'];
  const staff = isStaffRole(currentUser.role);

  return {
    currentUser,
    isLiveFirebase: false,
    services: state.services.filter(
      (s) => staff || (s.isPublished && s.verificationStatus === 'VERIFIED'),
    ),
    fees: state.fees,
    offices: state.offices,
    checklists: state.checklists.filter((c) => c.uid === currentUser.uid),
    suggestions: staff
      ? state.suggestions
      : state.suggestions.filter((sg) => sg.submitterUid === currentUser.uid),
    verificationLogs: state.verificationLogs,
  };
}

export async function toggleChecklistRequirement(
  actor: GovUserProfile,
  serviceId: string,
  requirementText: string,
): Promise<void> {
  const id = `${actor.uid}_${serviceId}`;
  const state = loadLocalGovState();
  const existing = state.checklists.find((c) => c.id === id);
  const nextItems = existing
    ? existing.completedItems.includes(requirementText)
      ? existing.completedItems.filter((x) => x !== requirementText)
      : [...existing.completedItems, requirementText]
    : [requirementText];

  const record: SavedChecklistRecord = {
    id,
    uid: actor.uid,
    serviceId,
    completedItems: nextItems,
    updatedAt: nowISO(),
  };

  const bundle = getFirebaseBundle();
  if (bundle.isConfigured && bundle.db) {
    await setDoc(doc(bundle.db, 'saved_checklists', id), record);
    return;
  }

  state.checklists = [record, ...state.checklists.filter((c) => c.id !== id)];
  saveLocalGovState(state);
}

export async function submitChangeSuggestion(
  actor: GovUserProfile,
  serviceId: string,
  note: string,
  officialReferenceUrl: string,
): Promise<void> {
  const rec: ChangeSuggestionRecord = {
    id: generateRandomId('sug'),
    serviceId,
    submitterUid: actor.uid,
    note: note.trim(),
    officialReferenceUrl: officialReferenceUrl.trim(),
    status: 'OPEN',
    createdAt: nowISO(),
  };

  const bundle = getFirebaseBundle();
  if (bundle.isConfigured && bundle.db) {
    await setDoc(doc(bundle.db, 'change_suggestions', rec.id), rec);
    return;
  }

  const state = loadLocalGovState();
  state.suggestions = [rec, ...state.suggestions];
  saveLocalGovState(state);
}

export async function verifyAndPublishGuide(
  actor: GovUserProfile,
  guide: PublicServiceGuide,
  sourceCitation: string,
): Promise<void> {
  if (actor.role !== 'content_reviewer' && actor.role !== 'admin') {
    throw new Error('Only content reviewers or administrators can verify and publish guides.');
  }
  const verifiedDate = todayAccraDate();
  const updated: PublicServiceGuide = {
    ...guide,
    sourceCitation: sourceCitation.trim(),
    lastVerifiedDate: verifiedDate,
    verificationStatus: 'VERIFIED',
    isPublished: true,
    updatedAt: nowISO(),
  };

  if (!canPublishServiceGuide(updated)) {
    throw new Error('Cannot publish without a valid official source citation and verified date.');
  }

  const logEntry: VerificationLogEntry = {
    id: generateRandomId('vlog'),
    actorUid: actor.uid,
    serviceId: guide.id,
    action: 'PUBLISHED_VERIFIED_GUIDE',
    sourceCitation: updated.sourceCitation,
    verifiedDate,
    createdAt: nowISO(),
  };

  const bundle = getFirebaseBundle();
  if (bundle.isConfigured && bundle.db) {
    await updateDoc(doc(bundle.db, 'services', guide.id), {
      sourceCitation: updated.sourceCitation,
      lastVerifiedDate: verifiedDate,
      verificationStatus: 'VERIFIED',
      isPublished: true,
      updatedAt: updated.updatedAt,
    });
    await setDoc(doc(bundle.db, 'verification_logs', logEntry.id), logEntry);
    return;
  }

  const state = loadLocalGovState();
  state.services = state.services.map((s) => (s.id === guide.id ? updated : s));
  state.verificationLogs = [logEntry, ...state.verificationLogs];
  saveLocalGovState(state);
}
