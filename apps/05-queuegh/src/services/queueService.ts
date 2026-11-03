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
import { generateRandomId, nowISO } from '@ghana-apps/core';
import {
  buildCooldownReportId,
  getRemainingCooldownMinutes,
} from '../domain/queueWeighting';
import {
  DEMO_QUEUE_USERS,
  SEED_FAVOURITES,
  SEED_HISTORICAL_PATTERNS,
  SEED_INSTITUTIONS,
  SEED_LOCATIONS,
  SEED_MODERATION_ACTIONS,
  SEED_OFFICIAL_UPDATES,
  createDynamicSeedReports,
} from '../data/seedData';
import { getFirebaseBundle } from './firebaseClient';
import type {
  FacilityLocation,
  FavouriteLocationRecord,
  HistoricalWaitPattern,
  InstitutionRecord,
  ModerationActionRecord,
  OfficialBannerStatus,
  OfficialInstitutionUpdate,
  QueueLevel,
  QueueReportRecord,
  QueueUserProfile,
} from '../types';

const STORAGE_KEY = 'queuegh_demo_state_v1';

interface LocalQueueState {
  activeDemoUid: string;
  users: Record<string, QueueUserProfile>;
  institutions: InstitutionRecord[];
  locations: FacilityLocation[];
  reports: QueueReportRecord[];
  patterns: HistoricalWaitPattern[];
  officialUpdates: OfficialInstitutionUpdate[];
  favourites: FavouriteLocationRecord[];
  moderationActions: ModerationActionRecord[];
}

function loadLocalQueueState(): LocalQueueState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as LocalQueueState;
  } catch {
    // ignore storage errors
  }
  const initial: LocalQueueState = {
    activeDemoUid: 'uid-reporter-ama',
    users: { ...DEMO_QUEUE_USERS },
    institutions: [...SEED_INSTITUTIONS],
    locations: [...SEED_LOCATIONS],
    reports: createDynamicSeedReports(),
    patterns: [...SEED_HISTORICAL_PATTERNS],
    officialUpdates: [...SEED_OFFICIAL_UPDATES],
    favourites: [...SEED_FAVOURITES],
    moderationActions: [...SEED_MODERATION_ACTIONS],
  };
  saveLocalQueueState(initial);
  return initial;
}

function saveLocalQueueState(state: LocalQueueState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export interface QueueWorkspaceSnapshot {
  currentUser: QueueUserProfile;
  isLiveFirebase: boolean;
  institutions: InstitutionRecord[];
  locations: FacilityLocation[];
  reports: QueueReportRecord[];
  patterns: HistoricalWaitPattern[];
  officialUpdates: OfficialInstitutionUpdate[];
  favourites: FavouriteLocationRecord[];
  moderationActions: ModerationActionRecord[];
}

export function setDemoQueueUser(uid: string): void {
  const s = loadLocalQueueState();
  if (s.users[uid]) {
    s.activeDemoUid = uid;
    saveLocalQueueState(s);
  }
}

export function resetDemoQueueState(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export async function fetchQueueWorkspace(authUid?: string | null): Promise<QueueWorkspaceSnapshot> {
  const bundle = getFirebaseBundle();

  if (bundle.isConfigured && bundle.db && authUid) {
    const db = bundle.db;
    const userRef = doc(db, 'users', authUid);
    const userSnap = await getDoc(userRef);
    let profile: QueueUserProfile;
    if (userSnap.exists()) {
      profile = userSnap.data() as QueueUserProfile;
    } else {
      profile = {
        uid: authUid,
        displayName: 'Ghana Queue Reporter',
        email: 'reporter@queuegh.org',
        role: 'community_reporter',
        assignedInstitutionId: '',
        city: 'Accra',
        createdAt: nowISO(),
      };
      await setDoc(userRef, profile);
    }

    const isMod = profile.role === 'admin' || profile.role === 'moderator';

    const [instSnaps, locSnaps, repSnaps, patSnaps, offSnaps, favSnaps] = await Promise.all([
      getDocs(query(collection(db, 'institutions'), limit(50))),
      getDocs(query(collection(db, 'locations'), limit(50))),
      getDocs(query(collection(db, 'queue_reports'), limit(100))),
      getDocs(query(collection(db, 'historical_wait_times'), limit(80))),
      getDocs(query(collection(db, 'official_updates'), limit(40))),
      getDocs(query(collection(db, 'favourites'), where('uid', '==', authUid), limit(40))),
    ]);

    let moderationActions: ModerationActionRecord[] = [];
    if (isMod) {
      const modSnaps = await getDocs(query(collection(db, 'moderation_actions'), limit(50)));
      moderationActions = modSnaps.docs.map((d) => d.data() as ModerationActionRecord);
    }

    return {
      currentUser: profile,
      isLiveFirebase: true,
      institutions: instSnaps.docs.length
        ? instSnaps.docs.map((d) => d.data() as InstitutionRecord)
        : SEED_INSTITUTIONS,
      locations: locSnaps.docs.length
        ? locSnaps.docs.map((d) => d.data() as FacilityLocation)
        : SEED_LOCATIONS,
      reports: repSnaps.docs.map((d) => d.data() as QueueReportRecord),
      patterns: patSnaps.docs.length
        ? patSnaps.docs.map((d) => d.data() as HistoricalWaitPattern)
        : SEED_HISTORICAL_PATTERNS,
      officialUpdates: offSnaps.docs.map((d) => d.data() as OfficialInstitutionUpdate),
      favourites: favSnaps.docs.map((d) => d.data() as FavouriteLocationRecord),
      moderationActions,
    };
  }

  const state = loadLocalQueueState();
  const currentUser = state.users[state.activeDemoUid] ?? DEMO_QUEUE_USERS['uid-reporter-ama'];
  const isMod = currentUser.role === 'admin' || currentUser.role === 'moderator';

  return {
    currentUser,
    isLiveFirebase: false,
    institutions: state.institutions,
    locations: state.locations,
    reports: state.reports,
    patterns: state.patterns,
    officialUpdates: state.officialUpdates,
    favourites: state.favourites.filter((f) => f.uid === currentUser.uid),
    moderationActions: isMod ? state.moderationActions : [],
  };
}

export async function submitCommunityQueueReport(
  actor: QueueUserProfile,
  location: FacilityLocation,
  existingReports: QueueReportRecord[],
  input: {
    queueLevel: QueueLevel;
    observedWaitMinutes: number;
    peopleAheadEstimate: number;
    serviceDesk: string;
  },
): Promise<QueueReportRecord> {
  const nowMs = Date.now();
  const remainingMin = getRemainingCooldownMinutes(
    existingReports,
    actor.uid,
    location.id,
    nowMs,
  );
  if (remainingMin > 0) {
    throw new Error(
      `Cooldown active: please wait ${remainingMin} minute(s) before submitting another report for ${location.branchName}.`,
    );
  }

  const waitInt = Math.round(input.observedWaitMinutes);
  if (waitInt < 0 || waitInt > 480) {
    throw new Error('Observed waiting time must be between 0 and 480 minutes.');
  }
  const aheadInt = Math.max(0, Math.min(500, Math.round(input.peopleAheadEstimate)));

  const { id, cooldownBucket } = buildCooldownReportId(actor.uid, location.id, nowMs);
  const handleParts = actor.displayName.trim().split(/\s+/);
  const reporterHandle =
    handleParts.length > 1
      ? `${handleParts[0]} ${handleParts[1][0]}.`
      : handleParts[0] || 'Reporter';

  const record: QueueReportRecord = {
    id,
    locationId: location.id,
    institutionId: location.institutionId,
    reporterUid: actor.uid,
    reporterHandle,
    queueLevel: input.queueLevel,
    observedWaitMinutes: waitInt,
    peopleAheadEstimate: aheadInt,
    serviceDesk: input.serviceDesk.trim() || location.serviceDesks[0] || 'Main Service Hall',
    isUnofficialCommunityReport: true,
    moderationStatus: 'ACTIVE',
    cooldownBucket,
    createdAt: new Date(nowMs).toISOString(),
  };

  const bundle = getFirebaseBundle();
  if (bundle.isConfigured && bundle.db) {
    await setDoc(doc(bundle.db, 'queue_reports', record.id), record);
    return record;
  }

  const state = loadLocalQueueState();
  if (state.reports.some((r) => r.id === record.id)) {
    throw new Error('You have already reported this facility during the current 30-minute window.');
  }
  state.reports = [record, ...state.reports];
  saveLocalQueueState(state);
  return record;
}

export async function toggleFavouriteFacility(
  actor: QueueUserProfile,
  locationId: string,
): Promise<void> {
  const favId = `${actor.uid}_${locationId}`;
  const bundle = getFirebaseBundle();

  if (bundle.isConfigured && bundle.db) {
    const ref = doc(bundle.db, 'favourites', favId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, {
        id: favId,
        uid: actor.uid,
        locationId,
        createdAt: nowISO(),
      });
    }
    return;
  }

  const state = loadLocalQueueState();
  const exists = state.favourites.some((f) => f.id === favId);
  state.favourites = exists
    ? state.favourites.filter((f) => f.id !== favId)
    : [
        ...state.favourites,
        { id: favId, uid: actor.uid, locationId, createdAt: nowISO() },
      ];
  saveLocalQueueState(state);
}

export async function publishOfficialInstitutionUpdate(
  actor: QueueUserProfile,
  location: FacilityLocation,
  input: {
    authorTitle: string;
    statusBanner: OfficialBannerStatus;
    message: string;
  },
): Promise<OfficialInstitutionUpdate> {
  const isMod = actor.role === 'admin' || actor.role === 'moderator';
  const isVerifiedOp =
    actor.role === 'institution_operator' &&
    actor.assignedInstitutionId === location.institutionId;

  if (!isMod && !isVerifiedOp) {
    throw new Error(
      'Only a verified institution operator for this facility or a QueueGH moderator can post official updates.',
    );
  }

  const update: OfficialInstitutionUpdate = {
    id: generateRandomId('off'),
    locationId: location.id,
    institutionId: location.institutionId,
    authorUid: actor.uid,
    authorTitle: input.authorTitle.trim() || 'Service Desk Officer',
    statusBanner: input.statusBanner,
    message: input.message.trim(),
    isOfficialInstitutionUpdate: true,
    activeUntil: new Date(Date.now() + 12 * 3600_000).toISOString(),
    createdAt: nowISO(),
  };

  const bundle = getFirebaseBundle();
  if (bundle.isConfigured && bundle.db) {
    await setDoc(doc(bundle.db, 'official_updates', update.id), update);
    return update;
  }

  const state = loadLocalQueueState();
  state.officialUpdates = [update, ...state.officialUpdates];
  saveLocalQueueState(state);
  return update;
}

export async function moderateQueueReport(
  actor: QueueUserProfile,
  reportId: string,
  moderationStatus: 'ACTIVE' | 'FLAGGED' | 'ARCHIVED',
  reason: string,
): Promise<void> {
  if (actor.role !== 'admin' && actor.role !== 'moderator') {
    throw new Error('Moderator or administrator permissions required.');
  }

  const actionEntry: ModerationActionRecord = {
    id: generateRandomId('modq'),
    actorUid: actor.uid,
    targetType: 'REPORT',
    targetId: reportId,
    action: `SET_${moderationStatus}`,
    reason: reason.trim() || 'Queue moderation review',
    createdAt: nowISO(),
  };

  const bundle = getFirebaseBundle();
  if (bundle.isConfigured && bundle.db) {
    await updateDoc(doc(bundle.db, 'queue_reports', reportId), { moderationStatus });
    await setDoc(doc(bundle.db, 'moderation_actions', actionEntry.id), actionEntry);
    return;
  }

  const state = loadLocalQueueState();
  state.reports = state.reports.map((r) =>
    r.id === reportId ? { ...r, moderationStatus } : r,
  );
  state.moderationActions = [actionEntry, ...state.moderationActions];
  saveLocalQueueState(state);
}
