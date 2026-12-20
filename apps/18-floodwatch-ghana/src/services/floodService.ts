import { generateRandomId, nowISO } from '@ghana-apps/core';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import {
  EMERGENCY_CONTACTS,
  SEED_LOCATIONS,
  SEED_ROADS,
  SEED_USERS,
  buildSeedAlerts,
  buildSeedConfirmations,
  buildSeedOfficialUpdates,
  buildSeedReports
} from '../data/seedData';
import { isValidSafeHttpsUrl } from '../domain/floodConfidenceEngine';
import {
  EmergencyContact,
  FloodAlert,
  FloodConfirmation,
  FloodLocation,
  FloodReport,
  FloodRoad,
  FloodRole,
  OfficialFloodUpdate,
  SeverityLevel,
  UserProfile
} from '../types';
import { getFirebaseBundle } from './firebaseClient';

export interface FloodSnapshot {
  dataMode: 'firebase' | 'local-demo';
  currentUser: UserProfile;
  locations: FloodLocation[];
  roads: FloodRoad[];
  reports: FloodReport[];
  confirmations: FloodConfirmation[];
  officialUpdates: OfficialFloodUpdate[];
  alerts: FloodAlert[];
  emergencyContacts: EmergencyContact[];
}

const STORAGE_KEY = 'floodwatch_gh_demo_v1';
const ROLE_UID: Record<FloodRole, string> = {
  public_user: 'pub-flood',
  community_reporter: 'rep-kofi',
  verified_authority: 'auth-nadmo',
  moderator: 'mod-ama',
  administrator: 'adm-kwame'
};

interface LocalState {
  activeRole: FloodRole;
  reports: FloodReport[];
  confirmations: FloodConfirmation[];
  officialUpdates: OfficialFloodUpdate[];
  alerts: FloodAlert[];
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
  const now = Date.now();
  return {
    activeRole: 'community_reporter',
    reports: buildSeedReports(now),
    confirmations: buildSeedConfirmations(now),
    officialUpdates: buildSeedOfficialUpdates(now),
    alerts: buildSeedAlerts(now)
  };
}

function saveLocal(s: LocalState): void {
  if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

export const floodService = {
  async loadSnapshot(preferredRole?: FloodRole): Promise<FloodSnapshot> {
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
            displayName: bundle.auth.currentUser.displayName || 'Reporter',
            role: 'community_reporter',
            createdAt: now,
            updatedAt: now
          };
      if (!userSnap.exists()) await setDoc(doc(bundle.db, 'users', uid), currentUser);
    }
    const s = loadLocal();
    if (preferredRole && preferredRole !== s.activeRole) {
      s.activeRole = preferredRole;
      saveLocal(s);
    }
    const currentUser = SEED_USERS[ROLE_UID[s.activeRole]];
    const staff = currentUser.role === 'moderator' || currentUser.role === 'administrator';
    return {
      dataMode: 'local-demo',
      currentUser,
      locations: SEED_LOCATIONS,
      roads: SEED_ROADS,
      reports: staff ? s.reports : s.reports.filter((r) => r.moderationStatus === 'active'),
      confirmations: s.confirmations,
      officialUpdates: staff
        ? s.officialUpdates
        : s.officialUpdates.filter((u) => u.verificationStatus === 'verified'),
      alerts: s.alerts,
      emergencyContacts: EMERGENCY_CONTACTS
    };
  },

  async submitFloodReport(input: {
    user: UserProfile;
    road: FloodRoad;
    location: FloodLocation;
    severity: SeverityLevel;
    note: string;
    photoLink: string;
  }): Promise<FloodReport> {
    if (input.user.role === 'public_user') throw new Error('Sign in as a reporter to submit a flood hazard.');
    if (!isValidSafeHttpsUrl(input.photoLink)) {
      throw new Error('Photo evidence link must start with https://.');
    }
    const report: FloodReport = {
      id: generateRandomId('fr'),
      reporterUid: input.user.uid,
      locationId: input.location.id,
      locationName: input.location.name,
      roadId: input.road.id,
      roadName: input.road.name,
      severity: input.severity,
      note: input.note.trim(),
      photoLink: input.photoLink.trim() || undefined,
      aiConfidenceLabel: input.photoLink.trim() ? 'unverified' : undefined,
      reportedAt: nowISO(),
      moderationStatus: 'active'
    };
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await setDoc(doc(bundle.db, 'flood_reports', report.id), Object.fromEntries(Object.entries(report).filter(([, v]) => v !== undefined)));
      return report;
    }
    const s = loadLocal();
    s.reports.unshift(report);
    saveLocal(s);
    return report;
  },

  async addConfirmation(reportId: string, uid: string, kind: FloodConfirmation['kind'], note: string): Promise<void> {
    const id = `${reportId}_${uid}`;
    const conf: FloodConfirmation = { id, reportId, uid, kind, note: note.trim(), createdAt: nowISO() };
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await setDoc(doc(bundle.db, 'community_confirmations', id), conf);
      return;
    }
    const s = loadLocal();
    s.confirmations = [conf, ...s.confirmations.filter((c) => c.id !== id)];
    saveLocal(s);
  },

  async moderateReport(reportId: string, patch: Partial<Pick<FloodReport, 'moderationStatus' | 'severity'>>): Promise<void> {
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await updateDoc(doc(bundle.db, 'flood_reports', reportId), patch);
      return;
    }
    const s = loadLocal();
    const r = s.reports.find((x) => x.id === reportId);
    if (r) {
      Object.assign(r, patch);
      saveLocal(s);
    }
  }
};
