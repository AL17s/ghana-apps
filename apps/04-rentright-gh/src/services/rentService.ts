import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  or,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { generateRandomId, nowISO } from '@ghana-apps/core';
import {
  canTransitionMaintenanceStatus,
  canUserAccessTenancy,
} from '../domain/rentCoverageEngine';
import {
  DEMO_USERS,
  SEED_GUIDES,
  SEED_MAINTENANCE,
  SEED_MODERATION_LOGS,
  SEED_PROPERTIES,
  SEED_REMINDERS,
  SEED_RENT_PAYMENTS,
  SEED_TENANCIES,
} from '../data/seedData';
import { getFirebaseBundle } from './firebaseClient';
import type {
  InformationalGuide,
  MaintenanceCategory,
  MaintenanceRequest,
  MaintenanceStatus,
  MaintenanceUrgency,
  ModerationLogEntry,
  PaymentChannel,
  PropertyListing,
  RentExpiryReminder,
  RentPaymentRecord,
  RentUserProfile,
  TenancyRecord,
} from '../types';

const STORAGE_KEY = 'rentright_gh_demo_state_v1';

interface LocalState {
  activeDemoUid: string;
  users: Record<string, RentUserProfile>;
  properties: PropertyListing[];
  tenancies: TenancyRecord[];
  payments: RentPaymentRecord[];
  maintenance: MaintenanceRequest[];
  reminders: RentExpiryReminder[];
  guides: InformationalGuide[];
  moderationLogs: ModerationLogEntry[];
}

function loadLocalState(): LocalState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as LocalState;
    }
  } catch {
    // ignore storage parse failure
  }
  return {
    activeDemoUid: 'uid-tenant-akosua',
    users: { ...DEMO_USERS },
    properties: [...SEED_PROPERTIES],
    tenancies: [...SEED_TENANCIES],
    payments: [...SEED_RENT_PAYMENTS],
    maintenance: [...SEED_MAINTENANCE],
    reminders: [...SEED_REMINDERS],
    guides: [...SEED_GUIDES],
    moderationLogs: [...SEED_MODERATION_LOGS],
  };
}

function saveLocalState(state: LocalState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export interface RentWorkspaceSnapshot {
  currentUser: RentUserProfile;
  isLiveFirebase: boolean;
  properties: PropertyListing[];
  tenancies: TenancyRecord[];
  payments: RentPaymentRecord[];
  maintenance: MaintenanceRequest[];
  reminders: RentExpiryReminder[];
  guides: InformationalGuide[];
  moderationLogs: ModerationLogEntry[];
}

export function setDemoActiveUser(uid: string): void {
  const state = loadLocalState();
  if (state.users[uid]) {
    state.activeDemoUid = uid;
    saveLocalState(state);
  }
}

export function resetDemoWorkspace(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export async function fetchRentWorkspace(authUid?: string | null): Promise<RentWorkspaceSnapshot> {
  const bundle = getFirebaseBundle();

  if (bundle.isConfigured && bundle.db && authUid) {
    const db = bundle.db;
    const userRef = doc(db, 'users', authUid);
    const userSnap = await getDoc(userRef);
    let profile: RentUserProfile;
    if (userSnap.exists()) {
      profile = userSnap.data() as RentUserProfile;
    } else {
      profile = {
        uid: authUid,
        displayName: 'Ghana Rental Member',
        email: 'member@rentright.gh',
        role: 'tenant',
        city: 'Accra',
        createdAt: nowISO(),
      };
      await setDoc(userRef, profile);
    }

    const isMod = profile.role === 'admin' || profile.role === 'moderator';

    const propQuery = isMod
      ? query(collection(db, 'properties'), limit(50))
      : query(
          collection(db, 'properties'),
          or(
            where('moderationStatus', '==', 'APPROVED'),
            where('ownerUid', '==', authUid),
            where('managerUid', '==', authUid),
          ),
          limit(50),
        );

    const participantFilter = or(
      where('landlordUid', '==', authUid),
      where('tenantUid', '==', authUid),
      where('managerUid', '==', authUid),
    );

    const [propSnaps, tenSnaps, paySnaps, mntSnaps, remSnaps, guideSnaps] = await Promise.all([
      getDocs(propQuery),
      getDocs(query(collection(db, 'tenancies'), participantFilter, limit(50))),
      getDocs(query(collection(db, 'rent_payments'), participantFilter, limit(100))),
      getDocs(query(collection(db, 'maintenance_requests'), participantFilter, limit(50))),
      getDocs(query(collection(db, 'rent_reminders'), participantFilter, limit(50))),
      getDocs(query(collection(db, 'informational_guides'), limit(25))),
    ]);

    let moderationLogs: ModerationLogEntry[] = [];
    if (isMod) {
      const logSnaps = await getDocs(query(collection(db, 'moderation_logs'), limit(50)));
      moderationLogs = logSnaps.docs.map((d) => d.data() as ModerationLogEntry);
    }

    return {
      currentUser: profile,
      isLiveFirebase: true,
      properties: propSnaps.docs.map((d) => d.data() as PropertyListing),
      tenancies: tenSnaps.docs.map((d) => d.data() as TenancyRecord),
      payments: paySnaps.docs.map((d) => d.data() as RentPaymentRecord),
      maintenance: mntSnaps.docs.map((d) => d.data() as MaintenanceRequest),
      reminders: remSnaps.docs.map((d) => d.data() as RentExpiryReminder),
      guides: guideSnaps.docs.length
        ? guideSnaps.docs.map((d) => d.data() as InformationalGuide)
        : SEED_GUIDES,
      moderationLogs,
    };
  }

  // Local Demo Mode — enforces exact same Tri-Party Isolation!
  const state = loadLocalState();
  const currentUser = state.users[state.activeDemoUid] ?? DEMO_USERS['uid-tenant-akosua'];
  const isMod = currentUser.role === 'admin' || currentUser.role === 'moderator';

  const visibleProperties = state.properties.filter(
    (p) =>
      isMod ||
      (p.isPublicListing && p.moderationStatus === 'APPROVED') ||
      p.ownerUid === currentUser.uid ||
      (p.managerUid && p.managerUid === currentUser.uid),
  );

  // Strict tri-party isolation: even admin CANNOT see private tenancies unless named as participant
  const visibleTenancies = state.tenancies.filter((t) => canUserAccessTenancy(currentUser.uid, t));
  const visiblePayments = state.payments.filter((p) => canUserAccessTenancy(currentUser.uid, p));
  const visibleMaintenance = state.maintenance.filter((m) =>
    canUserAccessTenancy(currentUser.uid, m),
  );
  const visibleReminders = state.reminders.filter((r) => canUserAccessTenancy(currentUser.uid, r));

  return {
    currentUser,
    isLiveFirebase: false,
    properties: visibleProperties,
    tenancies: visibleTenancies,
    payments: visiblePayments,
    maintenance: visibleMaintenance,
    reminders: visibleReminders,
    guides: state.guides,
    moderationLogs: isMod ? state.moderationLogs : [],
  };
}

export async function createPropertyRecord(
  actor: RentUserProfile,
  input: {
    title: string;
    neighbourhood: string;
    city: string;
    landmarkDirections: string;
    unitCount: number;
    monthlyAskPesewas: number;
    managerUid: string;
    isPublicListing: boolean;
  },
): Promise<PropertyListing> {
  if (input.monthlyAskPesewas <= 0 || !Number.isInteger(input.monthlyAskPesewas)) {
    throw new Error('Monthly asking rent must be a positive integer in pesewas.');
  }
  const record: PropertyListing = {
    id: generateRandomId('prop'),
    ownerUid: actor.uid,
    managerUid: input.managerUid.trim(),
    title: input.title.trim(),
    neighbourhood: input.neighbourhood.trim(),
    city: input.city.trim(),
    landmarkDirections: input.landmarkDirections.trim(),
    unitCount: Math.max(1, Math.floor(input.unitCount)),
    monthlyAskPesewas: input.monthlyAskPesewas,
    isPublicListing: input.isPublicListing,
    moderationStatus: input.isPublicListing ? 'PENDING' : 'APPROVED',
    createdAt: nowISO(),
  };

  const bundle = getFirebaseBundle();
  if (bundle.isConfigured && bundle.db) {
    await setDoc(doc(bundle.db, 'properties', record.id), record);
    return record;
  }

  const state = loadLocalState();
  state.properties = [record, ...state.properties];
  saveLocalState(state);
  return record;
}

export async function createTenancyRecord(
  actor: RentUserProfile,
  input: {
    propertyId: string;
    propertyTitle: string;
    unitLabel: string;
    landlordUid: string;
    landlordName: string;
    tenantUid: string;
    tenantName: string;
    managerUid: string;
    managerName: string;
    startDate: string;
    agreedMonthlyRentPesewas: number;
    advanceMonthsAgreed: number;
    securityDepositPesewas: number;
    keyTermsSummary: string;
  },
): Promise<TenancyRecord> {
  if (actor.uid !== input.landlordUid && actor.uid !== input.managerUid) {
    throw new Error('Only the landlord or assigned property manager can create a tenancy.');
  }
  if (!Number.isInteger(input.agreedMonthlyRentPesewas) || input.agreedMonthlyRentPesewas <= 0) {
    throw new Error('Agreed monthly rent must be positive integer pesewas.');
  }

  const record: TenancyRecord = {
    id: generateRandomId('ten'),
    propertyId: input.propertyId,
    propertyTitle: input.propertyTitle.trim(),
    unitLabel: input.unitLabel.trim(),
    landlordUid: input.landlordUid.trim(),
    landlordName: input.landlordName.trim(),
    tenantUid: input.tenantUid.trim(),
    tenantName: input.tenantName.trim(),
    managerUid: input.managerUid.trim(),
    managerName: input.managerName.trim(),
    startDate: input.startDate,
    agreedMonthlyRentPesewas: input.agreedMonthlyRentPesewas,
    advanceMonthsAgreed: Math.max(1, Math.min(60, Math.floor(input.advanceMonthsAgreed))),
    securityDepositPesewas: Math.max(0, Math.floor(input.securityDepositPesewas)),
    keyTermsSummary: input.keyTermsSummary.trim(),
    status: 'ACTIVE',
    createdAt: nowISO(),
  };

  const bundle = getFirebaseBundle();
  if (bundle.isConfigured && bundle.db) {
    await setDoc(doc(bundle.db, 'tenancies', record.id), record);
    return record;
  }

  const state = loadLocalState();
  state.tenancies = [record, ...state.tenancies];
  saveLocalState(state);
  return record;
}

export async function recordDatedRentPayment(
  actor: RentUserProfile,
  tenancy: TenancyRecord,
  input: {
    amountPesewas: number;
    paymentDate: string;
    channel: PaymentChannel;
    receiptReference: string;
    note: string;
  },
): Promise<RentPaymentRecord> {
  if (!canUserAccessTenancy(actor.uid, tenancy)) {
    throw new Error('Access denied: you are not a participant on this tenancy.');
  }
  if (!Number.isInteger(input.amountPesewas) || input.amountPesewas <= 0) {
    throw new Error('Payment amount must be greater than GHS 0.00.');
  }

  const payment: RentPaymentRecord = {
    id: generateRandomId('pay'),
    tenancyId: tenancy.id,
    landlordUid: tenancy.landlordUid,
    tenantUid: tenancy.tenantUid,
    managerUid: tenancy.managerUid,
    amountPesewas: input.amountPesewas,
    paymentDate: input.paymentDate,
    channel: input.channel,
    receiptReference: input.receiptReference.trim(),
    recordedByUid: actor.uid,
    verifiedByCounterparty: false,
    note: input.note.trim(),
    createdAt: nowISO(),
  };

  const bundle = getFirebaseBundle();
  if (bundle.isConfigured && bundle.db) {
    await setDoc(doc(bundle.db, 'rent_payments', payment.id), payment);
    return payment;
  }

  const state = loadLocalState();
  const isDuplicate = state.payments.some(
    (p) =>
      p.tenancyId === payment.tenancyId &&
      p.receiptReference.toLowerCase() === payment.receiptReference.toLowerCase() &&
      payment.receiptReference.length > 0,
  );
  if (isDuplicate) {
    throw new Error('A payment with this exact receipt reference is already recorded.');
  }
  state.payments = [payment, ...state.payments];
  saveLocalState(state);
  return payment;
}

export async function verifyRentPaymentCounterparty(
  actor: RentUserProfile,
  payment: RentPaymentRecord,
): Promise<void> {
  if (!canUserAccessTenancy(actor.uid, payment)) {
    throw new Error('Unauthorized tenancy participant.');
  }
  if (payment.recordedByUid === actor.uid) {
    throw new Error('Counterparty verification must be performed by another tenancy party.');
  }

  const bundle = getFirebaseBundle();
  if (bundle.isConfigured && bundle.db) {
    await updateDoc(doc(bundle.db, 'rent_payments', payment.id), {
      verifiedByCounterparty: true,
    });
    return;
  }

  const state = loadLocalState();
  state.payments = state.payments.map((p) =>
    p.id === payment.id ? { ...p, verifiedByCounterparty: true } : p,
  );
  saveLocalState(state);
}

export async function submitMaintenanceIssue(
  actor: RentUserProfile,
  tenancy: TenancyRecord,
  input: {
    title: string;
    category: MaintenanceCategory;
    urgency: MaintenanceUrgency;
    description: string;
    photoReferenceUrl: string;
    estimatedCostPesewas: number;
  },
): Promise<MaintenanceRequest> {
  if (!canUserAccessTenancy(actor.uid, tenancy)) {
    throw new Error('Access denied: you are not a participant on this tenancy.');
  }
  const now = nowISO();
  const req: MaintenanceRequest = {
    id: generateRandomId('mnt'),
    tenancyId: tenancy.id,
    propertyTitle: tenancy.propertyTitle,
    unitLabel: tenancy.unitLabel,
    landlordUid: tenancy.landlordUid,
    tenantUid: tenancy.tenantUid,
    managerUid: tenancy.managerUid,
    title: input.title.trim(),
    category: input.category,
    urgency: input.urgency,
    description: input.description.trim(),
    photoReferenceUrl: input.photoReferenceUrl.trim(),
    estimatedCostPesewas: Math.max(0, Math.floor(input.estimatedCostPesewas)),
    status: 'OPEN',
    statusHistory: [
      {
        status: 'OPEN',
        actorUid: actor.uid,
        timestamp: now,
        note: 'Initial maintenance request submitted.',
      },
    ],
    createdByUid: actor.uid,
    createdAt: now,
    updatedAt: now,
  };

  const bundle = getFirebaseBundle();
  if (bundle.isConfigured && bundle.db) {
    await setDoc(doc(bundle.db, 'maintenance_requests', req.id), req);
    return req;
  }

  const state = loadLocalState();
  state.maintenance = [req, ...state.maintenance];
  saveLocalState(state);
  return req;
}

export async function advanceMaintenanceStatus(
  actor: RentUserProfile,
  request: MaintenanceRequest,
  nextStatus: MaintenanceStatus,
  note: string,
): Promise<void> {
  if (!canUserAccessTenancy(actor.uid, request)) {
    throw new Error('Unauthorized tenancy participant.');
  }
  if (!canTransitionMaintenanceStatus(request.status, nextStatus)) {
    throw new Error(`Invalid status transition from ${request.status} to ${nextStatus}.`);
  }

  const now = nowISO();
  const updatedHistory = [
    ...request.statusHistory,
    {
      status: nextStatus,
      actorUid: actor.uid,
      timestamp: now,
      note: note.trim() || `Status updated to ${nextStatus}`,
    },
  ];

  const bundle = getFirebaseBundle();
  if (bundle.isConfigured && bundle.db) {
    await updateDoc(doc(bundle.db, 'maintenance_requests', request.id), {
      status: nextStatus,
      statusHistory: updatedHistory,
      updatedAt: now,
    });
    return;
  }

  const state = loadLocalState();
  state.maintenance = state.maintenance.map((m) =>
    m.id === request.id
      ? { ...m, status: nextStatus, statusHistory: updatedHistory, updatedAt: now }
      : m,
  );
  saveLocalState(state);
}

export async function createExpiryReminder(
  actor: RentUserProfile,
  tenancy: TenancyRecord,
  triggerDaysBeforeExpiry: number,
  channelNote: string,
): Promise<RentExpiryReminder> {
  if (!canUserAccessTenancy(actor.uid, tenancy)) {
    throw new Error('Unauthorized tenancy participant.');
  }
  const rem: RentExpiryReminder = {
    id: generateRandomId('rem'),
    tenancyId: tenancy.id,
    landlordUid: tenancy.landlordUid,
    tenantUid: tenancy.tenantUid,
    managerUid: tenancy.managerUid,
    triggerDaysBeforeExpiry: Math.max(7, Math.min(180, Math.floor(triggerDaysBeforeExpiry))),
    channelNote: channelNote.trim(),
    acknowledgedByTenant: actor.uid === tenancy.tenantUid,
    createdAt: nowISO(),
  };

  const bundle = getFirebaseBundle();
  if (bundle.isConfigured && bundle.db) {
    await setDoc(doc(bundle.db, 'rent_reminders', rem.id), rem);
    return rem;
  }

  const state = loadLocalState();
  state.reminders = [rem, ...state.reminders];
  saveLocalState(state);
  return rem;
}

export async function acknowledgeExpiryReminder(
  actor: RentUserProfile,
  reminder: RentExpiryReminder,
): Promise<void> {
  if (!canUserAccessTenancy(actor.uid, reminder)) {
    throw new Error('Unauthorized tenancy participant.');
  }
  const bundle = getFirebaseBundle();
  if (bundle.isConfigured && bundle.db) {
    await updateDoc(doc(bundle.db, 'rent_reminders', reminder.id), {
      acknowledgedByTenant: true,
    });
    return;
  }
  const state = loadLocalState();
  state.reminders = state.reminders.map((r) =>
    r.id === reminder.id ? { ...r, acknowledgedByTenant: true } : r,
  );
  saveLocalState(state);
}

export async function moderatePropertyListing(
  actor: RentUserProfile,
  propertyId: string,
  moderationStatus: 'APPROVED' | 'ARCHIVED',
  reason: string,
): Promise<void> {
  if (actor.role !== 'admin' && actor.role !== 'moderator') {
    throw new Error('Only moderators or administrators can moderate public directory listings.');
  }
  const logEntry: ModerationLogEntry = {
    id: generateRandomId('mod'),
    actorUid: actor.uid,
    targetType: 'PROPERTY',
    targetId: propertyId,
    action: moderationStatus === 'APPROVED' ? 'APPROVED_LISTING' : 'ARCHIVED_LISTING',
    reason: reason.trim() || 'Directory compliance review',
    createdAt: nowISO(),
  };

  const bundle = getFirebaseBundle();
  if (bundle.isConfigured && bundle.db) {
    await updateDoc(doc(bundle.db, 'properties', propertyId), { moderationStatus });
    await setDoc(doc(bundle.db, 'moderation_logs', logEntry.id), logEntry);
    return;
  }

  const state = loadLocalState();
  state.properties = state.properties.map((p) =>
    p.id === propertyId ? { ...p, moderationStatus } : p,
  );
  state.moderationLogs = [logEntry, ...state.moderationLogs];
  saveLocalState(state);
}
