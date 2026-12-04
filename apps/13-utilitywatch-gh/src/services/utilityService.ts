import { generateRandomId, nowISO } from '@ghana-apps/core';
import { collection, doc, getDoc, getDocs, limit, orderBy, query, setDoc, updateDoc, where } from 'firebase/firestore';
import {
  SEED_LOCATIONS,
  SEED_MODERATION_ACTIONS,
  SEED_PROVIDERS,
  SEED_USERS,
  buildSeedOfficialUpdates,
  buildSeedReports
} from '../data/seedData';
import { clusterKeyFor, deterministicReportId } from '../domain/outageClustering';
import {
  AreaLocation,
  ClusterReview,
  ModerationAction,
  OfficialKind,
  OfficialUpdate,
  ProviderRecord,
  ReportKind,
  UserProfile,
  UtilityReport,
  UtilityRole,
  UtilityType
} from '../types';
import { getFirebaseBundle } from './firebaseClient';

export interface UtilitySnapshot {
  dataMode: 'firebase' | 'local-demo';
  currentUser: UserProfile;
  locations: AreaLocation[];
  providers: ProviderRecord[];
  reports: UtilityReport[];
  officialUpdates: OfficialUpdate[];
  clusterReviews: ClusterReview[];
  moderationActions: ModerationAction[];
}

const STORAGE_KEY = 'utilitywatch_gh_demo_v1';
const ROLE_UID: Record<UtilityRole, string> = {
  public_user: 'pub-guest',
  community_reporter: 'rep-akua',
  provider: 'prov-ecg-accra',
  moderator: 'mod-yaw',
  administrator: 'admin-efia'
};

interface LocalState {
  activeRole: UtilityRole;
  homeLocationId: string;
  providers: ProviderRecord[];
  reports: UtilityReport[];
  officialUpdates: OfficialUpdate[];
  clusterReviews: ClusterReview[];
  moderationActions: ModerationAction[];
}

export function isStaff(role: UtilityRole): boolean {
  return role === 'moderator' || role === 'administrator';
}

function loadLocal(): LocalState {
  if (typeof window !== 'undefined') {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        return JSON.parse(raw) as LocalState;
      } catch {
        // fall through to fresh seed
      }
    }
  }
  const now = Date.now();
  return {
    activeRole: 'community_reporter',
    homeLocationId: 'loc-madina',
    providers: structuredClone(SEED_PROVIDERS),
    reports: buildSeedReports(now),
    officialUpdates: buildSeedOfficialUpdates(now),
    clusterReviews: [],
    moderationActions: structuredClone(SEED_MODERATION_ACTIONS)
  };
}

function saveLocal(s: LocalState): void {
  if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

function action(actorUid: string, actionType: string, targetCollection: string, targetId: string, reason: string): ModerationAction {
  return { id: generateRandomId('modact'), actorUid, actionType, targetCollection, targetId, reason, createdAt: nowISO() };
}

export const utilityService = {
  resetDemo(): void {
    if (typeof window !== 'undefined') window.localStorage.removeItem(STORAGE_KEY);
  },

  async loadSnapshot(preferredRole?: UtilityRole): Promise<UtilitySnapshot> {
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
            displayName: bundle.auth.currentUser.displayName || 'Community reporter',
            role: 'community_reporter',
            createdAt: now,
            updatedAt: now
          };
      if (!userSnap.exists()) await setDoc(doc(bundle.db, 'users', uid), currentUser);

      const since = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
      const staff = isStaff(currentUser.role);
      const [locSnap, provSnap, repSnap, updSnap] = await Promise.all([
        getDocs(query(collection(bundle.db, 'locations'), limit(100))),
        getDocs(query(collection(bundle.db, 'providers'), limit(50))),
        getDocs(
          query(
            collection(bundle.db, 'utility_reports'),
            where('status', '==', 'active'),
            where('reportedAt', '>=', since),
            orderBy('reportedAt', 'desc'),
            limit(200)
          )
        ),
        getDocs(
          staff
            ? query(collection(bundle.db, 'official_updates'), orderBy('publishedAt', 'desc'), limit(50))
            : query(
                collection(bundle.db, 'official_updates'),
                where('verificationStatus', '==', 'verified'),
                orderBy('publishedAt', 'desc'),
                limit(30)
              )
        )
      ]);
      let clusterReviews: ClusterReview[] = [];
      let moderationActions: ModerationAction[] = [];
      if (staff) {
        const [crSnap, maSnap] = await Promise.all([
          getDocs(query(collection(bundle.db, 'outage_clusters'), limit(100))),
          getDocs(query(collection(bundle.db, 'moderation_actions'), orderBy('createdAt', 'desc'), limit(50)))
        ]);
        clusterReviews = crSnap.docs.map((d) => d.data() as ClusterReview);
        moderationActions = maSnap.docs.map((d) => d.data() as ModerationAction);
      }
      return {
        dataMode: 'firebase',
        currentUser,
        locations: locSnap.docs.map((d) => d.data() as AreaLocation),
        providers: provSnap.docs.map((d) => d.data() as ProviderRecord),
        reports: repSnap.docs.map((d) => d.data() as UtilityReport),
        officialUpdates: updSnap.docs.map((d) => d.data() as OfficialUpdate),
        clusterReviews,
        moderationActions
      };
    }

    const s = loadLocal();
    if (preferredRole && preferredRole !== s.activeRole) {
      s.activeRole = preferredRole;
      saveLocal(s);
    }
    const base = SEED_USERS[ROLE_UID[s.activeRole]];
    const currentUser: UserProfile = { ...base, homeLocationId: s.homeLocationId };
    const staff = isStaff(currentUser.role);
    return {
      dataMode: 'local-demo',
      currentUser,
      locations: SEED_LOCATIONS,
      providers: s.providers,
      reports: staff ? s.reports : s.reports.filter((r) => r.status === 'active'),
      officialUpdates: staff
        ? s.officialUpdates
        : s.officialUpdates.filter((u) => u.verificationStatus === 'verified' || u.submittedByUid === currentUser.uid),
      clusterReviews: staff ? s.clusterReviews : [],
      moderationActions: staff ? s.moderationActions : []
    };
  },

  async setHomeLocation(user: UserProfile, locationId: string): Promise<void> {
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await updateDoc(doc(bundle.db, 'users', user.uid), { homeLocationId: locationId, updatedAt: nowISO() });
      return;
    }
    const s = loadLocal();
    s.homeLocationId = locationId;
    saveLocal(s);
  },

  async submitReport(input: {
    user: UserProfile;
    utilityType: UtilityType;
    kind: ReportKind;
    location: AreaLocation;
    note: string;
  }): Promise<UtilityReport> {
    if (input.user.role === 'public_user') throw new Error('Sign in as a community reporter to submit a report.');
    const note = input.note.trim();
    if (note.length > 280) throw new Error('Keep the note under 280 characters.');
    const reportedAt = nowISO();
    const baseId = deterministicReportId(input.user.uid, input.utilityType, input.location.cellId, reportedAt);
    const report: UtilityReport = {
      id: input.kind === 'restored' ? `${baseId}_r` : baseId,
      reporterUid: input.user.uid,
      utilityType: input.utilityType,
      kind: input.kind,
      locationId: input.location.id,
      areaName: input.location.name,
      cellId: input.location.cellId,
      note,
      reportedAt,
      status: 'active'
    };

    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      const ref = doc(bundle.db, 'utility_reports', report.id);
      if ((await getDoc(ref)).exists()) {
        throw new Error('You already reported this in the last 30 minutes. Thank you — one report per person keeps counts honest.');
      }
      await setDoc(ref, report);
      return report;
    }
    const s = loadLocal();
    if (s.reports.some((r) => r.id === report.id)) {
      throw new Error('You already reported this in the last 30 minutes. Thank you — one report per person keeps counts honest.');
    }
    s.reports.unshift(report);
    saveLocal(s);
    return report;
  },

  async submitOfficialUpdate(input: {
    user: UserProfile;
    provider: ProviderRecord;
    kind: OfficialKind;
    location: AreaLocation;
    message: string;
  }): Promise<OfficialUpdate> {
    if (input.user.role !== 'provider' && !isStaff(input.user.role)) {
      throw new Error('Only provider accounts or staff can submit official updates.');
    }
    const message = input.message.trim();
    if (message.length < 10 || message.length > 500) throw new Error('Message must be 10–500 characters.');
    const now = nowISO();
    const update: OfficialUpdate = {
      id: generateRandomId('upd'),
      providerId: input.provider.id,
      providerName: input.provider.name,
      utilityType: input.provider.utilityType,
      kind: input.kind,
      areaName: input.location.name,
      cellIds: [input.location.cellId],
      message,
      submittedByUid: input.user.uid,
      verificationStatus: 'pending',
      publishedAt: now,
      updatedAt: now
    };
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await setDoc(doc(bundle.db, 'official_updates', update.id), update);
      return update;
    }
    const s = loadLocal();
    s.officialUpdates.unshift(update);
    saveLocal(s);
    return update;
  },

  async verifyOfficialUpdate(update: OfficialUpdate, decision: 'verified' | 'rejected', actor: UserProfile, reason: string): Promise<void> {
    if (!isStaff(actor.role)) throw new Error('Only moderators can verify provider updates.');
    const now = nowISO();
    const act = action(actor.uid, decision === 'verified' ? 'VERIFY_OFFICIAL_UPDATE' : 'REJECT_OFFICIAL_UPDATE', 'official_updates', update.id, reason);
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await updateDoc(doc(bundle.db, 'official_updates', update.id), { verificationStatus: decision, verifiedByUid: actor.uid, updatedAt: now });
      await setDoc(doc(bundle.db, 'moderation_actions', act.id), act);
      return;
    }
    const s = loadLocal();
    const u = s.officialUpdates.find((x) => x.id === update.id);
    if (u) {
      u.verificationStatus = decision;
      u.verifiedByUid = actor.uid;
      u.updatedAt = now;
    }
    s.moderationActions.unshift(act);
    saveLocal(s);
  },

  async setReportStatus(report: UtilityReport, status: 'active' | 'hidden', actor: UserProfile, reason: string): Promise<void> {
    if (!isStaff(actor.role)) throw new Error('Only moderators can moderate reports.');
    const act = action(actor.uid, status === 'hidden' ? 'HIDE_REPORT' : 'RESTORE_REPORT', 'utility_reports', report.id, reason);
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await updateDoc(doc(bundle.db, 'utility_reports', report.id), { status });
      await setDoc(doc(bundle.db, 'moderation_actions', act.id), act);
      return;
    }
    const s = loadLocal();
    const r = s.reports.find((x) => x.id === report.id);
    if (r) r.status = status;
    s.moderationActions.unshift(act);
    saveLocal(s);
  },

  async reviewCluster(
    utilityType: UtilityType,
    cellId: string,
    reviewStatus: ClusterReview['reviewStatus'],
    note: string,
    actor: UserProfile
  ): Promise<void> {
    if (!isStaff(actor.role)) throw new Error('Only moderators can review clusters.');
    const review: ClusterReview = {
      clusterKey: clusterKeyFor(utilityType, cellId),
      utilityType,
      cellId,
      reviewStatus,
      note: note.trim(),
      reviewedByUid: actor.uid,
      reviewedAt: nowISO()
    };
    const act = action(actor.uid, 'REVIEW_CLUSTER', 'outage_clusters', review.clusterKey, `${reviewStatus}: ${review.note}`);
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await setDoc(doc(bundle.db, 'outage_clusters', review.clusterKey), review);
      await setDoc(doc(bundle.db, 'moderation_actions', act.id), act);
      return;
    }
    const s = loadLocal();
    s.clusterReviews = [review, ...s.clusterReviews.filter((c) => c.clusterKey !== review.clusterKey)];
    s.moderationActions.unshift(act);
    saveLocal(s);
  },

  async toggleProvider(provider: ProviderRecord, actor: UserProfile): Promise<void> {
    if (actor.role !== 'administrator') throw new Error('Only administrators manage provider records.');
    const act = action(actor.uid, provider.active ? 'DEACTIVATE_PROVIDER' : 'ACTIVATE_PROVIDER', 'providers', provider.id, provider.name);
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await updateDoc(doc(bundle.db, 'providers', provider.id), { active: !provider.active });
      await setDoc(doc(bundle.db, 'moderation_actions', act.id), act);
      return;
    }
    const s = loadLocal();
    const p = s.providers.find((x) => x.id === provider.id);
    if (p) p.active = !p.active;
    s.moderationActions.unshift(act);
    saveLocal(s);
  }
};
