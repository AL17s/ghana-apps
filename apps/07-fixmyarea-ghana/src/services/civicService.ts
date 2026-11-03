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
} from 'firebase/firestore';
import { generateRandomId, nowISO } from '@ghana-apps/core';
import {
  buildSupportVoteId,
  canRoleChangeOfficialStatus,
  canTransitionIssueStatus,
  isValidExternalPhotoUrl,
} from '../domain/civicWorkflow';
import {
  DEMO_CIVIC_USERS,
  SEED_AGENCIES,
  SEED_CATEGORIES,
  SEED_LOCATIONS,
  SEED_MODERATION_ACTIONS,
  SEED_PHOTO_LINKS,
  SEED_REPORTS,
  SEED_STATUS_UPDATES,
  SEED_SUPPORT_VOTES,
} from '../data/seedData';
import { getFirebaseBundle } from './firebaseClient';
import type {
  AssemblyLocation,
  CivicCategory,
  CivicModerationAction,
  CivicReportRecord,
  CivicUserProfile,
  OfficialIssueStatus,
  OfficialStatusUpdate,
  PhotoLinkRecord,
  PublicAgency,
  SupportVoteRecord,
} from '../types';

const STORAGE_KEY = 'fixmyarea_ghana_demo_state_v1';

interface LocalCivicState {
  activeDemoUid: string;
  users: Record<string, CivicUserProfile>;
  categories: CivicCategory[];
  locations: AssemblyLocation[];
  agencies: PublicAgency[];
  reports: CivicReportRecord[];
  photoLinks: PhotoLinkRecord[];
  supportVotes: SupportVoteRecord[];
  statusUpdates: OfficialStatusUpdate[];
  moderationActions: CivicModerationAction[];
}

function loadLocalCivicState(): LocalCivicState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as LocalCivicState;
  } catch {
    // ignore
  }
  const initial: LocalCivicState = {
    activeDemoUid: 'uid-res-kwabena',
    users: { ...DEMO_CIVIC_USERS },
    categories: [...SEED_CATEGORIES],
    locations: [...SEED_LOCATIONS],
    agencies: [...SEED_AGENCIES],
    reports: [...SEED_REPORTS],
    photoLinks: [...SEED_PHOTO_LINKS],
    supportVotes: [...SEED_SUPPORT_VOTES],
    statusUpdates: [...SEED_STATUS_UPDATES],
    moderationActions: [...SEED_MODERATION_ACTIONS],
  };
  saveLocalCivicState(initial);
  return initial;
}

function saveLocalCivicState(state: LocalCivicState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export interface CivicWorkspaceSnapshot {
  currentUser: CivicUserProfile;
  isLiveFirebase: boolean;
  categories: CivicCategory[];
  locations: AssemblyLocation[];
  agencies: PublicAgency[];
  reports: CivicReportRecord[];
  photoLinks: PhotoLinkRecord[];
  supportVotes: SupportVoteRecord[];
  statusUpdates: OfficialStatusUpdate[];
  moderationActions: CivicModerationAction[];
}

export function setDemoCivicUser(uid: string): void {
  const s = loadLocalCivicState();
  if (s.users[uid]) {
    s.activeDemoUid = uid;
    saveLocalCivicState(s);
  }
}

export function resetDemoCivicState(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export async function fetchCivicWorkspace(authUid?: string | null): Promise<CivicWorkspaceSnapshot> {
  const bundle = getFirebaseBundle();

  if (bundle.isConfigured && bundle.db && authUid) {
    const db = bundle.db;
    const userRef = doc(db, 'users', authUid);
    const userSnap = await getDoc(userRef);
    let profile: CivicUserProfile;
    if (userSnap.exists()) {
      profile = userSnap.data() as CivicUserProfile;
    } else {
      profile = {
        uid: authUid,
        displayName: 'Ghana Civic Resident',
        email: 'resident@fixmyarea.gh',
        role: 'resident',
        assemblyCode: 'AMA',
        createdAt: nowISO(),
      };
      await setDoc(userRef, profile);
    }

    const isOfficial = canRoleChangeOfficialStatus(profile.role);

    const [catSnaps, locSnaps, agSnaps, repSnaps, photoSnaps, voteSnaps, stSnaps] =
      await Promise.all([
        getDocs(query(collection(db, 'categories'), limit(30))),
        getDocs(query(collection(db, 'locations'), limit(40))),
        getDocs(query(collection(db, 'agencies'), limit(30))),
        getDocs(query(collection(db, 'reports'), limit(80))),
        getDocs(query(collection(db, 'photo_links'), limit(80))),
        getDocs(query(collection(db, 'support_votes'), limit(200))),
        getDocs(query(collection(db, 'status_updates'), limit(100))),
      ]);

    let moderationActions: CivicModerationAction[] = [];
    if (isOfficial) {
      const modSnaps = await getDocs(query(collection(db, 'moderation_actions'), limit(50)));
      moderationActions = modSnaps.docs.map((d) => d.data() as CivicModerationAction);
    }

    return {
      currentUser: profile,
      isLiveFirebase: true,
      categories: catSnaps.docs.length
        ? catSnaps.docs.map((d) => d.data() as CivicCategory)
        : SEED_CATEGORIES,
      locations: locSnaps.docs.length
        ? locSnaps.docs.map((d) => d.data() as AssemblyLocation)
        : SEED_LOCATIONS,
      agencies: agSnaps.docs.length
        ? agSnaps.docs.map((d) => d.data() as PublicAgency)
        : SEED_AGENCIES,
      reports: repSnaps.docs.map((d) => d.data() as CivicReportRecord),
      photoLinks: photoSnaps.docs.map((d) => d.data() as PhotoLinkRecord),
      supportVotes: voteSnaps.docs.map((d) => d.data() as SupportVoteRecord),
      statusUpdates: stSnaps.docs.map((d) => d.data() as OfficialStatusUpdate),
      moderationActions,
    };
  }

  const state = loadLocalCivicState();
  const currentUser = state.users[state.activeDemoUid] ?? DEMO_CIVIC_USERS['uid-res-kwabena'];
  const isOfficial = canRoleChangeOfficialStatus(currentUser.role);

  return {
    currentUser,
    isLiveFirebase: false,
    categories: state.categories,
    locations: state.locations,
    agencies: state.agencies,
    reports: state.reports,
    photoLinks: state.photoLinks,
    supportVotes: state.supportVotes,
    statusUpdates: state.statusUpdates,
    moderationActions: isOfficial ? state.moderationActions : [],
  };
}

export async function createCivicIssueReport(
  actor: CivicUserProfile,
  location: AssemblyLocation,
  input: {
    categoryId: string;
    approximateArea: string;
    publicLandmark: string;
    title: string;
    description: string;
    photoUrl: string;
  },
): Promise<CivicReportRecord> {
  if (!isValidExternalPhotoUrl(input.photoUrl)) {
    throw new Error('Optional photo reference must be an external https:// URL (no Storage uploads).');
  }
  const now = nowISO();
  const report: CivicReportRecord = {
    id: generateRandomId('rep'),
    categoryId: input.categoryId,
    locationId: location.id,
    assemblyCode: location.assemblyCode,
    approximateArea: input.approximateArea.trim(),
    publicLandmark: input.publicLandmark.trim(),
    title: input.title.trim(),
    description: input.description.trim(),
    reporterUid: actor.uid,
    officialStatus: 'SUBMITTED',
    assignedAgencyId: '',
    duplicateOfReportId: '',
    resolutionSummary: '',
    estimatedRepairCostPesewas: 0,
    createdAt: now,
    updatedAt: now,
  };

  const photoTrim = input.photoUrl.trim();
  const photoLink: PhotoLinkRecord | null = photoTrim
    ? {
        id: generateRandomId('ph'),
        reportId: report.id,
        uploaderUid: actor.uid,
        photoUrl: photoTrim,
        caption: 'External https:// evidence link',
        createdAt: now,
      }
    : null;

  const bundle = getFirebaseBundle();
  if (bundle.isConfigured && bundle.db) {
    await setDoc(doc(bundle.db, 'reports', report.id), report);
    if (photoLink) {
      await setDoc(doc(bundle.db, 'photo_links', photoLink.id), photoLink);
    }
    return report;
  }

  const state = loadLocalCivicState();
  state.reports = [report, ...state.reports];
  if (photoLink) state.photoLinks = [photoLink, ...state.photoLinks];
  saveLocalCivicState(state);
  return report;
}

export async function toggleSupportIssueVote(
  actor: CivicUserProfile,
  reportId: string,
): Promise<void> {
  const voteId = buildSupportVoteId(reportId, actor.uid);
  const bundle = getFirebaseBundle();

  if (bundle.isConfigured && bundle.db) {
    const ref = doc(bundle.db, 'support_votes', voteId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, {
        id: voteId,
        reportId,
        uid: actor.uid,
        createdAt: nowISO(),
      });
    }
    return;
  }

  const state = loadLocalCivicState();
  const exists = state.supportVotes.some((v) => v.id === voteId);
  state.supportVotes = exists
    ? state.supportVotes.filter((v) => v.id !== voteId)
    : [...state.supportVotes, { id: voteId, reportId, uid: actor.uid, createdAt: nowISO() }];
  saveLocalCivicState(state);
}

export async function transitionOfficialIssueStatus(
  actor: CivicUserProfile,
  report: CivicReportRecord,
  input: {
    nextStatus: OfficialIssueStatus;
    assignedAgencyId: string;
    publicNote: string;
    estimatedRepairCostPesewas: number;
    duplicateOfReportId?: string;
  },
): Promise<void> {
  if (!canRoleChangeOfficialStatus(actor.role)) {
    throw new Error('Only municipal officers, community moderators, or admins may change official status.');
  }
  if (!canTransitionIssueStatus(report.officialStatus, input.nextStatus)) {
    throw new Error(`Invalid workflow transition from ${report.officialStatus} to ${input.nextStatus}.`);
  }

  const now = nowISO();
  const costInt = Math.max(0, Math.round(input.estimatedRepairCostPesewas));

  const statusUpdate: OfficialStatusUpdate = {
    id: generateRandomId('st'),
    reportId: report.id,
    previousStatus: report.officialStatus,
    nextStatus: input.nextStatus,
    actorUid: actor.uid,
    actorRoleTitle: `${actor.assemblyCode || 'MMDA'} ${actor.role.replace(/_/g, ' ')}`,
    publicNote: input.publicNote.trim(),
    createdAt: now,
  };

  const bundle = getFirebaseBundle();
  if (bundle.isConfigured && bundle.db) {
    await updateDoc(doc(bundle.db, 'reports', report.id), {
      officialStatus: input.nextStatus,
      assignedAgencyId: input.assignedAgencyId,
      duplicateOfReportId: input.duplicateOfReportId ?? '',
      resolutionSummary: input.publicNote.trim(),
      estimatedRepairCostPesewas: costInt,
      updatedAt: now,
    });
    await setDoc(doc(bundle.db, 'status_updates', statusUpdate.id), statusUpdate);
    return;
  }

  const state = loadLocalCivicState();
  state.reports = state.reports.map((r) =>
    r.id === report.id
      ? {
          ...r,
          officialStatus: input.nextStatus,
          assignedAgencyId: input.assignedAgencyId,
          duplicateOfReportId: input.duplicateOfReportId ?? '',
          resolutionSummary: input.publicNote.trim(),
          estimatedRepairCostPesewas: costInt,
          updatedAt: now,
        }
      : r,
  );
  state.statusUpdates = [statusUpdate, ...state.statusUpdates];
  saveLocalCivicState(state);
}
