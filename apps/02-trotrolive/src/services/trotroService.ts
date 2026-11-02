import {
  assertPositivePesewas,
  deterministicSubmissionId,
  generateRandomId,
  nowISO,
  todayAccraDate,
} from '@ghana-apps/core';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { createTrotroSeed, type TrotroDataset } from '../data/seedData';
import type {
  AuditLogEntry,
  FareRecord,
  FareReportRecord,
  ModeratorRecord,
  ReportStatus,
  RouteConditionReport,
  RouteConditionType,
  RouteSegmentRecord,
  RouteStopRecord,
  SavedRouteRecord,
  StationRecord,
  TrotroRouteRecord,
  UserProfile,
} from '../types';
import { getFirebaseConnection } from './firebaseClient';

const STORAGE_KEY = 'trotrolive_gh_v1_dataset';
const ACTIVE_UID_KEY = 'trotrolive_gh_v1_active_uid';

function loadLocal(): TrotroDataset {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as TrotroDataset;
  } catch {
    // ignore
  }
  const seed = createTrotroSeed();
  saveLocal(seed);
  return seed;
}

function saveLocal(ds: TrotroDataset): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ds));
  } catch {
    // ignore
  }
}

export interface TrotroSnapshot {
  mode: 'firebase' | 'demo-local';
  currentUser: UserProfile | null;
  isModeratorOrAdmin: boolean;
  stations: StationRecord[];
  routes: TrotroRouteRecord[];
  segments: RouteSegmentRecord[];
  stops: RouteStopRecord[];
  fares: FareRecord[];
  fareReports: FareReportRecord[];
  routeReports: RouteConditionReport[];
  savedRoutes: SavedRouteRecord[];
  moderators: ModeratorRecord[];
  auditLogs: AuditLogEntry[];
  fetchedAt: string;
}

export const trotroService = {
  isFirebaseConfigured(): boolean {
    return getFirebaseConnection().configured;
  },

  switchDemoRole(uid: string): void {
    localStorage.setItem(ACTIVE_UID_KEY, uid);
  },

  resetDemoData(): void {
    saveLocal(createTrotroSeed());
    localStorage.setItem(ACTIVE_UID_KEY, 'usr_kweku_passenger');
  },

  subscribeAuth(cb: (uid: string | null) => void): () => void {
    const conn = getFirebaseConnection();
    if (conn.configured && conn.auth) {
      return onAuthStateChanged(conn.auth, (u) => cb(u ? u.uid : null));
    }
    const uid = localStorage.getItem(ACTIVE_UID_KEY) ?? 'usr_kweku_passenger';
    cb(uid === 'signed_out' ? null : uid);
    return () => {};
  },

  async signInEmail(email: string, password: string): Promise<void> {
    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.auth) {
      const ds = loadLocal();
      const found = ds.users.find(
        (u) => u.email.toLowerCase() === email.trim().toLowerCase()
      );
      if (!found) {
        throw new Error('Demo commuter account not found. Select a demo role or register.');
      }
      localStorage.setItem(ACTIVE_UID_KEY, found.uid);
      return;
    }
    await signInWithEmailAndPassword(conn.auth, email.trim(), password);
  },

  async registerEmail(
    fullName: string,
    email: string,
    password: string,
    homeCorridor: string
  ): Promise<void> {
    if (fullName.trim().length < 2) throw new Error('Enter your full name.');
    const conn = getFirebaseConnection();
    const now = nowISO();
    if (!conn.configured || !conn.auth || !conn.db) {
      const ds = loadLocal();
      const uid = generateRandomId('usr');
      ds.users.push({
        uid,
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        role: 'passenger',
        homeCorridor: homeCorridor.trim() || 'Greater Accra',
        createdAt: now,
      });
      saveLocal(ds);
      localStorage.setItem(ACTIVE_UID_KEY, uid);
      return;
    }
    const cred = await createUserWithEmailAndPassword(conn.auth, email.trim(), password);
    await setDoc(doc(conn.db, 'users', cred.user.uid), {
      uid: cred.user.uid,
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      role: 'passenger',
      homeCorridor: homeCorridor.trim() || 'Greater Accra',
      createdAt: now,
    } satisfies UserProfile);
  },

  async signInGoogle(): Promise<void> {
    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.auth || !conn.db) {
      throw new Error('Configure Firebase Spark keys in .env to enable Google Sign-In.');
    }
    const res = await signInWithPopup(conn.auth, new GoogleAuthProvider());
    const ref = doc(conn.db, 'users', res.user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: res.user.uid,
        fullName: res.user.displayName || 'Ghana Commuter',
        email: res.user.email || '',
        role: 'passenger',
        homeCorridor: 'Greater Accra',
        createdAt: nowISO(),
      } satisfies UserProfile);
    }
  },

  async signOutUser(): Promise<void> {
    const conn = getFirebaseConnection();
    if (conn.configured && conn.auth) {
      await signOut(conn.auth);
      return;
    }
    localStorage.setItem(ACTIVE_UID_KEY, 'signed_out');
  },

  async loadSnapshot(uid: string | null): Promise<TrotroSnapshot> {
    const fetchedAt = nowISO();
    const conn = getFirebaseConnection();

    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      const currentUser = uid ? ds.users.find((u) => u.uid === uid) ?? null : null;
      const modDoc = uid ? ds.moderators.find((m) => m.uid === uid && m.active) : undefined;
      const isModeratorOrAdmin =
        Boolean(modDoc) ||
        currentUser?.role === 'moderator' ||
        currentUser?.role === 'admin';

      return {
        mode: 'demo-local',
        currentUser,
        isModeratorOrAdmin,
        stations: ds.stations,
        routes: ds.routes,
        segments: ds.segments,
        stops: ds.stops,
        fares: ds.fares,
        fareReports: ds.fareReports,
        routeReports: ds.routeReports,
        savedRoutes: uid ? ds.savedRoutes.filter((s) => s.uid === uid) : [],
        moderators: isModeratorOrAdmin ? ds.moderators : [],
        auditLogs: isModeratorOrAdmin ? ds.auditLogs : [],
        fetchedAt,
      };
    }

    if (!uid) {
      return {
        mode: 'firebase',
        currentUser: null,
        isModeratorOrAdmin: false,
        stations: [],
        routes: [],
        segments: [],
        stops: [],
        fares: [],
        fareReports: [],
        routeReports: [],
        savedRoutes: [],
        moderators: [],
        auditLogs: [],
        fetchedAt,
      };
    }

    const db = conn.db;
    const [uSnap, modSnap] = await Promise.all([
      getDoc(doc(db, 'users', uid)),
      getDoc(doc(db, 'moderators', uid)),
    ]);
    const currentUser = uSnap.exists() ? (uSnap.data() as UserProfile) : null;
    const modRecord = modSnap.exists() ? (modSnap.data() as ModeratorRecord) : null;
    const isModeratorOrAdmin =
      Boolean(modRecord?.active) || currentUser?.role === 'admin';

    const [
      stnSnap,
      rteSnap,
      segSnap,
      stpSnap,
      freSnap,
      frpSnap,
      rrpSnap,
      savSnap,
      modsSnap,
      audSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, 'stations'), limit(150))),
      getDocs(query(collection(db, 'routes'), limit(150))),
      getDocs(query(collection(db, 'route_segments'), limit(300))),
      getDocs(query(collection(db, 'route_stops'), limit(400))),
      getDocs(query(collection(db, 'fares'), limit(200))),
      getDocs(query(collection(db, 'fare_reports'), orderBy('createdAt', 'desc'), limit(100))),
      getDocs(query(collection(db, 'route_reports'), orderBy('createdAt', 'desc'), limit(100))),
      getDocs(query(collection(db, 'saved_routes'), where('uid', '==', uid), limit(50))),
      isModeratorOrAdmin
        ? getDocs(query(collection(db, 'moderators'), limit(50)))
        : Promise.resolve(null),
      isModeratorOrAdmin
        ? getDocs(query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(100)))
        : Promise.resolve(null),
    ]);

    return {
      mode: 'firebase',
      currentUser,
      isModeratorOrAdmin,
      stations: stnSnap.docs.map((d) => d.data() as StationRecord),
      routes: rteSnap.docs.map((d) => d.data() as TrotroRouteRecord),
      segments: segSnap.docs.map((d) => d.data() as RouteSegmentRecord),
      stops: stpSnap.docs.map((d) => d.data() as RouteStopRecord),
      fares: freSnap.docs.map((d) => d.data() as FareRecord),
      fareReports: frpSnap.docs.map((d) => d.data() as FareReportRecord),
      routeReports: rrpSnap.docs.map((d) => d.data() as RouteConditionReport),
      savedRoutes: savSnap.docs.map((d) => d.data() as SavedRouteRecord),
      moderators: modsSnap ? modsSnap.docs.map((d) => d.data() as ModeratorRecord) : [],
      auditLogs: audSnap ? audSnap.docs.map((d) => d.data() as AuditLogEntry) : [],
      fetchedAt,
    };
  },

  async submitFareReport(params: {
    actor: UserProfile;
    route: TrotroRouteRecord;
    reportedPesewas: number;
    mateNote: string;
    submissionKey: string;
  }): Promise<void> {
    assertPositivePesewas(params.reportedPesewas, 'Reported fare');
    if (params.reportedPesewas > 50000) {
      throw new Error('Reported urban trotro fare exceeds plausible GHS 500.00 ceiling.');
    }
    if (params.mateNote.trim().length < 4) {
      throw new Error('Add a short boarding note (e.g. bay, union sticker, or time of day).');
    }

    const now = nowISO();
    const businessDate = todayAccraDate();
    const id = deterministicSubmissionId('frp', [
      params.actor.uid,
      params.route.id,
      String(params.reportedPesewas),
      params.submissionKey,
    ]);

    const report: FareReportRecord = {
      id,
      routeId: params.route.id,
      originStationId: params.route.originStationId,
      destinationStationId: params.route.destinationStationId,
      reportedPesewas: params.reportedPesewas,
      mateNote: params.mateNote.trim(),
      status: 'pending_review',
      reporterUid: params.actor.uid,
      reporterName: params.actor.fullName,
      moderationNote: '',
      businessDate,
      createdAt: now,
      reviewedAt: null,
      reviewedByUid: null,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      if (ds.fareReports.some((r) => r.id === id)) {
        throw new Error('Duplicate fare report already submitted.');
      }
      ds.fareReports.unshift(report);
      saveLocal(ds);
      return;
    }

    await setDoc(doc(conn.db, 'fare_reports', id), report);
  },

  async submitRouteConditionReport(params: {
    actor: UserProfile;
    routeId: string;
    stationId: string | null;
    reportType: RouteConditionType;
    summary: string;
    submissionKey: string;
  }): Promise<void> {
    if (!params.routeId) throw new Error('Select the affected route.');
    if (params.summary.trim().length < 6) {
      throw new Error('Describe the route condition clearly for other commuters.');
    }

    const now = nowISO();
    const id = deterministicSubmissionId('rrp', [
      params.actor.uid,
      params.routeId,
      params.reportType,
      params.submissionKey,
    ]);

    const report: RouteConditionReport = {
      id,
      routeId: params.routeId,
      stationId: params.stationId || null,
      reportType: params.reportType,
      summary: params.summary.trim(),
      status: 'pending_review',
      reporterUid: params.actor.uid,
      reporterName: params.actor.fullName,
      moderationNote: '',
      createdAt: now,
      reviewedAt: null,
      reviewedByUid: null,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      if (ds.routeReports.some((r) => r.id === id)) {
        throw new Error('Duplicate condition report already submitted.');
      }
      ds.routeReports.unshift(report);
      saveLocal(ds);
      return;
    }

    await setDoc(doc(conn.db, 'route_reports', id), report);
  },

  async toggleSavedRoute(params: {
    actor: UserProfile;
    label: string;
    originStationId: string;
    destinationStationId: string;
    preferredRouteId: string | null;
  }): Promise<'saved' | 'removed'> {
    if (params.originStationId === params.destinationStationId) {
      throw new Error('Origin and destination stations must be different.');
    }
    const id = `${params.actor.uid}_${params.originStationId}_${params.destinationStationId}`;
    const conn = getFirebaseConnection();

    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      const idx = ds.savedRoutes.findIndex((s) => s.id === id);
      if (idx >= 0) {
        ds.savedRoutes.splice(idx, 1);
        saveLocal(ds);
        return 'removed';
      }
      ds.savedRoutes.unshift({
        id,
        uid: params.actor.uid,
        label: params.label.trim() || 'Saved Commute',
        originStationId: params.originStationId,
        destinationStationId: params.destinationStationId,
        preferredRouteId: params.preferredRouteId,
        createdAt: nowISO(),
      });
      saveLocal(ds);
      return 'saved';
    }

    const ref = doc(conn.db, 'saved_routes', id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await deleteDoc(ref);
      return 'removed';
    }
    await setDoc(ref, {
      id,
      uid: params.actor.uid,
      label: params.label.trim() || 'Saved Commute',
      originStationId: params.originStationId,
      destinationStationId: params.destinationStationId,
      preferredRouteId: params.preferredRouteId,
      createdAt: nowISO(),
    } satisfies SavedRouteRecord);
    return 'saved';
  },

  async moderateFareReport(params: {
    actor: UserProfile;
    isModeratorOrAdmin: boolean;
    report: FareReportRecord;
    nextStatus: 'verified' | 'disputed';
    moderationNote: string;
    promoteOfficialFare: boolean;
  }): Promise<void> {
    if (!params.isModeratorOrAdmin) {
      throw new Error('Only verified Moderators or Administrators can review fare reports.');
    }
    const now = nowISO();
    const today = todayAccraDate();
    const audId = generateRandomId('aud');
    const newFareId =
      params.nextStatus === 'verified' && params.promoteOfficialFare
        ? `fre_${params.report.routeId}_${today.replace(/-/g, '')}`
        : null;

    const audit: AuditLogEntry = {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      action: `FARE_REPORT_${params.nextStatus.toUpperCase()}`,
      targetCollection: 'fare_reports',
      targetId: params.report.id,
      details: `${params.moderationNote.trim() || 'Reviewed fare report'} (${params.report.reportedPesewas}p)`,
      createdAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      const idx = ds.fareReports.findIndex((r) => r.id === params.report.id);
      if (idx >= 0) {
        ds.fareReports[idx] = {
          ...ds.fareReports[idx],
          status: params.nextStatus,
          moderationNote: params.moderationNote.trim() || 'Reviewed by moderator',
          reviewedAt: now,
          reviewedByUid: params.actor.uid,
        };
      }
      if (newFareId) {
        ds.fares.unshift({
          id: newFareId,
          routeId: params.report.routeId,
          originStationId: params.report.originStationId,
          destinationStationId: params.report.destinationStationId,
          amountPesewas: params.report.reportedPesewas,
          effectiveFrom: today,
          source: 'MODERATOR_VERIFIED',
          active: true,
          verifiedAt: now,
          verifiedByUid: params.actor.uid,
        });
      }
      ds.auditLogs.unshift(audit);
      saveLocal(ds);
      return;
    }

    const batch = writeBatch(conn.db);
    batch.update(doc(conn.db, 'fare_reports', params.report.id), {
      status: params.nextStatus,
      moderationNote: params.moderationNote.trim() || 'Reviewed by moderator',
      reviewedAt: now,
      reviewedByUid: params.actor.uid,
    });
    if (newFareId) {
      batch.set(doc(conn.db, 'fares', newFareId), {
        id: newFareId,
        routeId: params.report.routeId,
        originStationId: params.report.originStationId,
        destinationStationId: params.report.destinationStationId,
        amountPesewas: params.report.reportedPesewas,
        effectiveFrom: today,
        source: 'MODERATOR_VERIFIED',
        active: true,
        verifiedAt: now,
        verifiedByUid: params.actor.uid,
      } satisfies FareRecord);
    }
    batch.set(doc(conn.db, 'audit_logs', audId), audit);
    await batch.commit();
  },

  async moderateRouteReport(params: {
    actor: UserProfile;
    isModeratorOrAdmin: boolean;
    report: RouteConditionReport;
    nextStatus: ReportStatus;
    moderationNote: string;
  }): Promise<void> {
    if (!params.isModeratorOrAdmin) {
      throw new Error('Only Moderators or Administrators can review route condition reports.');
    }
    const now = nowISO();
    const audId = generateRandomId('aud');
    const audit: AuditLogEntry = {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      action: `ROUTE_REPORT_${params.nextStatus.toUpperCase()}`,
      targetCollection: 'route_reports',
      targetId: params.report.id,
      details: params.moderationNote.trim() || `Marked ${params.nextStatus}`,
      createdAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      const idx = ds.routeReports.findIndex((r) => r.id === params.report.id);
      if (idx >= 0) {
        ds.routeReports[idx] = {
          ...ds.routeReports[idx],
          status: params.nextStatus,
          moderationNote: params.moderationNote.trim() || 'Reviewed by moderator',
          reviewedAt: now,
          reviewedByUid: params.actor.uid,
        };
      }
      ds.auditLogs.unshift(audit);
      saveLocal(ds);
      return;
    }

    const batch = writeBatch(conn.db);
    batch.update(doc(conn.db, 'route_reports', params.report.id), {
      status: params.nextStatus,
      moderationNote: params.moderationNote.trim() || 'Reviewed by moderator',
      reviewedAt: now,
      reviewedByUid: params.actor.uid,
    });
    batch.set(doc(conn.db, 'audit_logs', audId), audit);
    await batch.commit();
  },

  async createStationAndRouteAdmin(params: {
    actor: UserProfile;
    isModeratorOrAdmin: boolean;
    stationName: string;
    localCallName: string;
    corridor: string;
    landmark: string;
    latitude: number;
    longitude: number;
  }): Promise<void> {
    if (!params.isModeratorOrAdmin) {
      throw new Error('Only Moderators or Administrators can add stations.');
    }
    if (params.stationName.trim().length < 3 || params.landmark.trim().length < 3) {
      throw new Error('Enter station name and local landmark.');
    }
    const now = nowISO();
    const id = generateRandomId('stn');
    const audId = generateRandomId('aud');

    const station: StationRecord = {
      id,
      name: params.stationName.trim(),
      localCallName: params.localCallName.trim() || params.stationName.trim(),
      corridor: params.corridor.trim(),
      landmark: params.landmark.trim(),
      latitude: params.latitude,
      longitude: params.longitude,
      covered: true,
      active: true,
      lastVerifiedAt: now,
      updatedByUid: params.actor.uid,
    };

    const audit: AuditLogEntry = {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      action: 'STATION_CREATED',
      targetCollection: 'stations',
      targetId: id,
      details: `Added station "${station.name}" (${station.corridor})`,
      createdAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      ds.stations.push(station);
      ds.auditLogs.unshift(audit);
      saveLocal(ds);
      return;
    }

    const batch = writeBatch(conn.db);
    batch.set(doc(conn.db, 'stations', id), station);
    batch.set(doc(conn.db, 'audit_logs', audId), audit);
    await batch.commit();
  },

  async createRouteWithEffectiveFareAdmin(params: {
    actor: UserProfile;
    isModeratorOrAdmin: boolean;
    code: string;
    mateCallOut: string;
    origin: StationRecord;
    destination: StationRecord;
    unionName: string;
    estimatedMinutes: number;
    farePesewas: number;
  }): Promise<void> {
    if (!params.isModeratorOrAdmin) {
      throw new Error('Only Moderators or Administrators can add official routes and fares.');
    }
    if (params.origin.id === params.destination.id) {
      throw new Error('Origin and destination stations must differ.');
    }
    assertPositivePesewas(params.farePesewas, 'Effective fare');
    const now = nowISO();
    const today = todayAccraDate();
    const routeId = generateRandomId('rte');
    const stop1Id = `${routeId}_stp_1`;
    const stop2Id = `${routeId}_stp_2`;
    const segId = `${routeId}_seg_1`;
    const fareId = `fre_${routeId}`;
    const audId = generateRandomId('aud');

    const route: TrotroRouteRecord = {
      id: routeId,
      code: params.code.trim().toUpperCase() || 'ACC-NEW',
      name: `${params.origin.name} -> ${params.destination.name}`,
      mateCallOut: params.mateCallOut.trim() || `${params.destination.localCallName}!`,
      originStationId: params.origin.id,
      destinationStationId: params.destination.id,
      corridor: params.origin.corridor,
      unionName: params.unionName.trim() || 'GPRTU Greater Accra',
      estimatedMinutes: Math.max(5, Math.round(params.estimatedMinutes)),
      active: true,
      lastVerifiedAt: now,
      updatedByUid: params.actor.uid,
    };

    const stop1: RouteStopRecord = {
      id: stop1Id,
      routeId,
      stationId: params.origin.id,
      stopOrder: 1,
      stopName: params.origin.name,
      alightLandmark: params.origin.landmark,
      isTransferHub: true,
    };
    const stop2: RouteStopRecord = {
      id: stop2Id,
      routeId,
      stationId: params.destination.id,
      stopOrder: 2,
      stopName: params.destination.name,
      alightLandmark: params.destination.landmark,
      isTransferHub: true,
    };
    const seg: RouteSegmentRecord = {
      id: segId,
      routeId,
      sequence: 1,
      fromStationId: params.origin.id,
      toStationId: params.destination.id,
      distanceKm: 8.5,
      typicalMinutes: route.estimatedMinutes,
      roadVia: params.origin.corridor,
    };
    const fare: FareRecord = {
      id: fareId,
      routeId,
      originStationId: params.origin.id,
      destinationStationId: params.destination.id,
      amountPesewas: params.farePesewas,
      effectiveFrom: today,
      source: 'MODERATOR_VERIFIED',
      active: true,
      verifiedAt: now,
      verifiedByUid: params.actor.uid,
    };
    const audit: AuditLogEntry = {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      action: 'ROUTE_AND_FARE_PUBLISHED',
      targetCollection: 'routes',
      targetId: routeId,
      details: `Published ${route.code}: ${route.name} (${params.farePesewas}p)`,
      createdAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      ds.routes.push(route);
      ds.stops.push(stop1, stop2);
      ds.segments.push(seg);
      ds.fares.push(fare);
      ds.auditLogs.unshift(audit);
      saveLocal(ds);
      return;
    }

    const batch = writeBatch(conn.db);
    batch.set(doc(conn.db, 'routes', routeId), route);
    batch.set(doc(conn.db, 'route_stops', stop1Id), stop1);
    batch.set(doc(conn.db, 'route_stops', stop2Id), stop2);
    batch.set(doc(conn.db, 'route_segments', segId), seg);
    batch.set(doc(conn.db, 'fares', fareId), fare);
    batch.set(doc(conn.db, 'audit_logs', audId), audit);
    await batch.commit();
  },
};
