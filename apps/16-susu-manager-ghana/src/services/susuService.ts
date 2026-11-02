import {
  assertPositivePesewas,
  deterministicSubmissionId,
  generateRandomId,
  isValidGhanaPhone,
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
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { createSusuSeed, type SusuDataset } from '../data/seedData';
import { getReversedEntryIds } from '../domain/susuLedger';
import type {
  AuditLogEntry,
  ContributionRecord,
  PaymentReceiptLog,
  PayoutRecord,
  RecordChannel,
  SupportTicket,
  SusuFrequency,
  SusuGroup,
  SusuGroupMember,
  SusuGroupRole,
  SusuGroupSettings,
  SusuGroupType,
  SusuScheduleItem,
  UserProfile,
} from '../types';
import { getFirebaseConnection } from './firebaseClient';

const STORAGE_KEY = 'susu_manager_gh_v1_dataset';
const ACTIVE_UID_KEY = 'susu_manager_gh_v1_active_uid';

function loadLocal(): SusuDataset {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as SusuDataset;
  } catch {
    // ignore
  }
  const seed = createSusuSeed();
  saveLocal(seed);
  return seed;
}

function saveLocal(ds: SusuDataset): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ds));
  } catch {
    // ignore
  }
}

export interface SusuSnapshot {
  mode: 'firebase' | 'demo-local';
  currentUser: UserProfile | null;
  group: SusuGroup | null;
  membership: SusuGroupMember | null;
  members: SusuGroupMember[];
  schedules: SusuScheduleItem[];
  contributions: ContributionRecord[];
  payments: PaymentReceiptLog[];
  payouts: PayoutRecord[];
  settings: SusuGroupSettings | null;
  auditLogs: AuditLogEntry[];
  supportTickets: SupportTicket[];
  fetchedAt: string;
}

export const susuService = {
  isFirebaseConfigured(): boolean {
    return getFirebaseConnection().configured;
  },

  switchDemoRole(uid: string): void {
    localStorage.setItem(ACTIVE_UID_KEY, uid);
  },

  resetDemoData(): void {
    saveLocal(createSusuSeed());
    localStorage.setItem(ACTIVE_UID_KEY, 'usr_ama_owner');
  },

  subscribeAuth(cb: (uid: string | null) => void): () => void {
    const conn = getFirebaseConnection();
    if (conn.configured && conn.auth) {
      return onAuthStateChanged(conn.auth, (u) => cb(u ? u.uid : null));
    }
    const uid = localStorage.getItem(ACTIVE_UID_KEY) ?? 'usr_ama_owner';
    cb(uid === 'signed_out' ? null : uid);
    return () => {};
  },

  async signInEmail(email: string, password: string): Promise<void> {
    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.auth) {
      const ds = loadLocal();
      const found = ds.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
      if (!found) {
        throw new Error('Demo account not found. Select a Susu demo role below or register.');
      }
      localStorage.setItem(ACTIVE_UID_KEY, found.uid);
      return;
    }
    await signInWithEmailAndPassword(conn.auth, email.trim(), password);
  },

  async registerEmail(fullName: string, email: string, password: string): Promise<void> {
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
        platformRole: 'user',
        activeGroupId: null,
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
      platformRole: 'user',
      activeGroupId: null,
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
        fullName: res.user.displayName || 'Susu Member',
        email: res.user.email || '',
        platformRole: 'user',
        activeGroupId: null,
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

  async loadSnapshot(uid: string | null): Promise<SusuSnapshot> {
    const fetchedAt = nowISO();
    const conn = getFirebaseConnection();

    const empty = (mode: 'firebase' | 'demo-local'): SusuSnapshot => ({
      mode,
      currentUser: null,
      group: null,
      membership: null,
      members: [],
      schedules: [],
      contributions: [],
      payments: [],
      payouts: [],
      settings: null,
      auditLogs: [],
      supportTickets: [],
      fetchedAt,
    });

    if (!uid) return empty(conn.configured ? 'firebase' : 'demo-local');

    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      const currentUser = ds.users.find((u) => u.uid === uid) ?? null;
      if (!currentUser) return empty('demo-local');

      if (currentUser.platformRole === 'admin') {
        return {
          ...empty('demo-local'),
          currentUser,
          supportTickets: ds.supportTickets,
          auditLogs: ds.auditLogs.filter((a) => a.groupId === null),
        };
      }

      const membership =
        ds.groupMembers.find(
          (m) =>
            m.uid === uid &&
            m.active &&
            (!currentUser.activeGroupId || m.groupId === currentUser.activeGroupId)
        ) ?? null;
      const grpId = membership?.groupId ?? null;
      const group = grpId ? ds.groups.find((g) => g.id === grpId) ?? null : null;

      return {
        mode: 'demo-local',
        currentUser,
        group,
        membership,
        members: grpId ? ds.groupMembers.filter((m) => m.groupId === grpId) : [],
        schedules: grpId ? ds.schedules.filter((s) => s.groupId === grpId) : [],
        contributions: grpId ? ds.contributions.filter((c) => c.groupId === grpId) : [],
        payments: grpId ? ds.payments.filter((p) => p.groupId === grpId) : [],
        payouts: grpId ? ds.payouts.filter((p) => p.groupId === grpId) : [],
        settings: grpId ? ds.settings.find((s) => s.groupId === grpId) ?? null : null,
        auditLogs: grpId ? ds.auditLogs.filter((a) => a.groupId === grpId) : [],
        supportTickets: ds.supportTickets.filter((t) => t.createdByUid === uid),
        fetchedAt,
      };
    }

    const db = conn.db;
    const uSnap = await getDoc(doc(db, 'users', uid));
    const currentUser = uSnap.exists() ? (uSnap.data() as UserProfile) : null;
    if (!currentUser) return empty('firebase');

    if (currentUser.platformRole === 'admin') {
      const [tSnap, aSnap] = await Promise.all([
        getDocs(query(collection(db, 'support_tickets'), limit(100))),
        getDocs(
          query(
            collection(db, 'audit_logs'),
            where('groupId', '==', null),
            orderBy('createdAt', 'desc'),
            limit(100)
          )
        ),
      ]);
      return {
        ...empty('firebase'),
        currentUser,
        supportTickets: tSnap.docs.map((d) => d.data() as SupportTicket),
        auditLogs: aSnap.docs.map((d) => d.data() as AuditLogEntry),
      };
    }

    let grpId = currentUser.activeGroupId;
    let membership: SusuGroupMember | null = null;
    if (grpId) {
      const mSnap = await getDoc(doc(db, 'group_members', `${grpId}_${uid}`));
      if (mSnap.exists() && (mSnap.data() as SusuGroupMember).active) {
        membership = mSnap.data() as SusuGroupMember;
      }
    }
    if (!membership) {
      const mList = await getDocs(
        query(collection(db, 'group_members'), where('uid', '==', uid), limit(5))
      );
      const active = mList.docs.map((d) => d.data() as SusuGroupMember).find((m) => m.active);
      if (active) {
        membership = active;
        grpId = active.groupId;
      }
    }
    if (!grpId || !membership) {
      return { ...empty('firebase'), currentUser };
    }

    const byGrp = (col: string, max = 300) =>
      getDocs(query(collection(db, col), where('groupId', '==', grpId), limit(max)));

    const [
      grpSnap,
      setSnap,
      memSnap,
      schSnap,
      cntSnap,
      paySnap,
      pyoSnap,
      audSnap,
      tktSnap,
    ] = await Promise.all([
      getDoc(doc(db, 'groups', grpId)),
      getDoc(doc(db, 'settings', grpId)),
      byGrp('group_members', 100),
      byGrp('schedules', 200),
      byGrp('contributions', 400),
      byGrp('payments', 400),
      byGrp('payouts', 200),
      byGrp('audit_logs', 150),
      getDocs(
        query(collection(db, 'support_tickets'), where('createdByUid', '==', uid), limit(30))
      ),
    ]);

    return {
      mode: 'firebase',
      currentUser,
      group: grpSnap.exists() ? (grpSnap.data() as SusuGroup) : null,
      membership,
      members: memSnap.docs.map((d) => d.data() as SusuGroupMember),
      schedules: schSnap.docs.map((d) => d.data() as SusuScheduleItem),
      contributions: cntSnap.docs.map((d) => d.data() as ContributionRecord),
      payments: paySnap.docs.map((d) => d.data() as PaymentReceiptLog),
      payouts: pyoSnap.docs.map((d) => d.data() as PayoutRecord),
      settings: setSnap.exists() ? (setSnap.data() as SusuGroupSettings) : null,
      auditLogs: audSnap.docs.map((d) => d.data() as AuditLogEntry),
      supportTickets: tktSnap.docs.map((d) => d.data() as SupportTicket),
      fetchedAt,
    };
  },

  async createOrUpdateGroup(params: {
    actor: UserProfile;
    existing: SusuGroup | null;
    name: string;
    groupType: SusuGroupType;
    location: string;
    cycleName: string;
    frequency: SusuFrequency;
    standardContributionPesewas: number;
    ownerPhone: string;
    custodyDisclaimerAccepted: boolean;
  }): Promise<void> {
    if (!params.custodyDisclaimerAccepted) {
      throw new Error(
        'You must confirm that SusuManager Ghana is strictly for record keeping and never holds or moves money.'
      );
    }
    if (params.name.trim().length < 3) throw new Error('Enter a Susu group name.');
    if (!params.location.trim()) throw new Error('Enter the market, community, or town.');
    if (!params.cycleName.trim()) throw new Error('Enter a cycle name (e.g. Q4 2026 Rotation).');
    assertPositivePesewas(params.standardContributionPesewas, 'Standard contribution');

    const now = nowISO();
    const conn = getFirebaseConnection();

    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      if (params.existing) {
        const idx = ds.groups.findIndex((g) => g.id === params.existing!.id);
        if (idx >= 0) {
          ds.groups[idx] = {
            ...ds.groups[idx],
            name: params.name.trim(),
            groupType: params.groupType,
            location: params.location.trim(),
            cycleName: params.cycleName.trim(),
            frequency: params.frequency,
            standardContributionPesewas: params.standardContributionPesewas,
            custodyDisclaimerAccepted: true,
            updatedAt: now,
          };
        }
      } else {
        const id = generateRandomId('grp');
        ds.groups.push({
          id,
          ownerUid: params.actor.uid,
          name: params.name.trim(),
          groupType: params.groupType,
          location: params.location.trim(),
          cycleName: params.cycleName.trim(),
          frequency: params.frequency,
          standardContributionPesewas: params.standardContributionPesewas,
          custodyDisclaimerAccepted: true,
          status: 'active',
          createdAt: now,
          updatedAt: now,
        });
        ds.groupMembers.push({
          id: `${id}_${params.actor.uid}`,
          groupId: id,
          uid: params.actor.uid,
          memberName: params.actor.fullName,
          phone: params.ownerPhone.trim() || '0244000000',
          memberEmail: params.actor.email,
          role: 'owner',
          rotationOrder: 1,
          active: true,
          addedByUid: params.actor.uid,
          createdAt: now,
          updatedAt: now,
        });
        ds.settings.push({
          groupId: id,
          allowMemberDirectoryView: true,
          gracePeriodDays: 2,
          nonCustodialBannerAck: true,
          updatedByUid: params.actor.uid,
          updatedAt: now,
        });
        ds.auditLogs.unshift({
          id: generateRandomId('aud'),
          actorUid: params.actor.uid,
          actorName: params.actor.fullName,
          groupId: id,
          action: 'GROUP_CREATED_NON_CUSTODIAL',
          targetId: id,
          details: `Created ${params.name.trim()} (record-keeping only)`,
          createdAt: now,
        });
        const u = ds.users.find((x) => x.uid === params.actor.uid);
        if (u) u.activeGroupId = id;
      }
      saveLocal(ds);
      return;
    }

    const db = conn.db;
    if (params.existing) {
      await updateDoc(doc(db, 'groups', params.existing.id), {
        name: params.name.trim(),
        groupType: params.groupType,
        location: params.location.trim(),
        cycleName: params.cycleName.trim(),
        frequency: params.frequency,
        standardContributionPesewas: params.standardContributionPesewas,
        custodyDisclaimerAccepted: true,
        updatedAt: now,
      });
      return;
    }

    const id = generateRandomId('grp');
    const audId = generateRandomId('aud');
    const batch = writeBatch(db);
    batch.set(doc(db, 'groups', id), {
      id,
      ownerUid: params.actor.uid,
      name: params.name.trim(),
      groupType: params.groupType,
      location: params.location.trim(),
      cycleName: params.cycleName.trim(),
      frequency: params.frequency,
      standardContributionPesewas: params.standardContributionPesewas,
      custodyDisclaimerAccepted: true,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    } satisfies SusuGroup);
    batch.set(doc(db, 'group_members', `${id}_${params.actor.uid}`), {
      id: `${id}_${params.actor.uid}`,
      groupId: id,
      uid: params.actor.uid,
      memberName: params.actor.fullName,
      phone: params.ownerPhone.trim() || '0244000000',
      memberEmail: params.actor.email,
      role: 'owner',
      rotationOrder: 1,
      active: true,
      addedByUid: params.actor.uid,
      createdAt: now,
      updatedAt: now,
    } satisfies SusuGroupMember);
    batch.set(doc(db, 'settings', id), {
      groupId: id,
      allowMemberDirectoryView: true,
      gracePeriodDays: 2,
      nonCustodialBannerAck: true,
      updatedByUid: params.actor.uid,
      updatedAt: now,
    } satisfies SusuGroupSettings);
    batch.set(doc(db, 'audit_logs', audId), {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      groupId: id,
      action: 'GROUP_CREATED_NON_CUSTODIAL',
      targetId: id,
      details: `Created ${params.name.trim()} (record-keeping only)`,
      createdAt: now,
    } satisfies AuditLogEntry);
    batch.update(doc(db, 'users', params.actor.uid), {
      activeGroupId: id,
      updatedAt: now,
    });
    await batch.commit();
  },

  async addMember(params: {
    actor: UserProfile;
    actorRole: SusuGroupRole;
    groupId: string;
    memberName: string;
    phone: string;
    memberEmail: string;
    linkedUid: string;
    role: SusuGroupRole;
    rotationOrder: number;
  }): Promise<void> {
    if (params.actorRole !== 'owner') {
      throw new Error('Only the Group Owner can add members or assign Susu roles.');
    }
    if (params.memberName.trim().length < 2) throw new Error('Enter member full name.');
    if (!isValidGhanaPhone(params.phone)) throw new Error('Enter a valid Ghana phone number.');
    if (!Number.isInteger(params.rotationOrder) || params.rotationOrder < 1) {
      throw new Error('Rotation slot order must be 1 or higher.');
    }

    const uid = params.linkedUid.trim() || null;
    if (!uid && params.role !== 'member') {
      throw new Error('Treasurer or Owner role requires a linked user UID.');
    }

    const now = nowISO();
    const id = uid
      ? `${params.groupId}_${uid}`
      : deterministicSubmissionId(`${params.groupId}_roster`, [
          params.memberName,
          params.phone,
        ]);

    const member: SusuGroupMember = {
      id,
      groupId: params.groupId,
      uid,
      memberName: params.memberName.trim(),
      phone: params.phone.trim(),
      memberEmail: params.memberEmail.trim().toLowerCase(),
      role: uid ? params.role : 'member',
      rotationOrder: params.rotationOrder,
      active: true,
      addedByUid: params.actor.uid,
      createdAt: now,
      updatedAt: now,
    };

    const audId = generateRandomId('aud');
    const audit: AuditLogEntry = {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      groupId: params.groupId,
      action: 'MEMBER_ADDED',
      targetId: id,
      details: `Added ${member.memberName} as ${member.role} (Slot #${member.rotationOrder})`,
      createdAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      if (ds.groupMembers.some((m) => m.id === id)) {
        throw new Error('This member is already in the Susu roster.');
      }
      ds.groupMembers.push(member);
      ds.auditLogs.unshift(audit);
      saveLocal(ds);
      return;
    }

    const batch = writeBatch(conn.db);
    batch.set(doc(conn.db, 'group_members', id), member);
    batch.set(doc(conn.db, 'audit_logs', audId), audit);
    await batch.commit();
  },

  async updateMemberRoleOrStatus(params: {
    actor: UserProfile;
    actorRole: SusuGroupRole;
    member: SusuGroupMember;
    role: SusuGroupRole;
    active: boolean;
  }): Promise<void> {
    if (params.actorRole !== 'owner') {
      throw new Error('Only the Group Owner can change member roles or archive members.');
    }
    if (!params.member.uid && params.role !== 'member') {
      throw new Error('Offline roster members without a linked login UID must keep the member role.');
    }
    const now = nowISO();
    const audId = generateRandomId('aud');
    const audit: AuditLogEntry = {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      groupId: params.member.groupId,
      action: 'MEMBER_UPDATED',
      targetId: params.member.id,
      details: `Updated ${params.member.memberName}: role=${params.role}, active=${params.active}`,
      createdAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      const idx = ds.groupMembers.findIndex((m) => m.id === params.member.id);
      if (idx >= 0) {
        ds.groupMembers[idx] = {
          ...ds.groupMembers[idx],
          role: params.role,
          active: params.active,
          updatedAt: now,
        };
        ds.auditLogs.unshift(audit);
        saveLocal(ds);
      }
      return;
    }

    const batch = writeBatch(conn.db);
    batch.update(doc(conn.db, 'group_members', params.member.id), {
      role: params.role,
      active: params.active,
      updatedAt: now,
    });
    batch.set(doc(conn.db, 'audit_logs', audId), audit);
    await batch.commit();
  },

  async addScheduleItem(params: {
    actor: UserProfile;
    actorRole: SusuGroupRole;
    groupId: string;
    scheduleType: 'CONTRIBUTION_PERIOD' | 'PAYOUT_TURN';
    periodCode: string;
    label: string;
    dueDate: string;
    expectedAmountPesewas: number;
    beneficiaryMember: SusuGroupMember | null;
    rotationOrder: number;
  }): Promise<void> {
    if (params.actorRole === 'member') {
      throw new Error('Only Group Owners and Treasurers can create contribution or payout schedules.');
    }
    if (!params.periodCode.trim() || !params.label.trim()) {
      throw new Error('Enter both period code (e.g. 2026-W45) and schedule label.');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(params.dueDate)) {
      throw new Error('Enter a valid due date (YYYY-MM-DD).');
    }
    assertPositivePesewas(params.expectedAmountPesewas, 'Scheduled amount');
    if (params.scheduleType === 'PAYOUT_TURN' && !params.beneficiaryMember) {
      throw new Error('Select the payout beneficiary member for this rotation turn.');
    }

    const now = nowISO();
    const id = deterministicSubmissionId('sch', [
      params.groupId,
      params.scheduleType,
      params.periodCode,
      params.beneficiaryMember?.id ?? 'all',
    ]);

    const item: SusuScheduleItem = {
      id,
      groupId: params.groupId,
      scheduleType: params.scheduleType,
      periodCode: params.periodCode.trim(),
      label: params.label.trim(),
      dueDate: params.dueDate,
      expectedAmountPesewas: params.expectedAmountPesewas,
      beneficiaryMemberId: params.beneficiaryMember?.id ?? null,
      beneficiaryName: params.beneficiaryMember?.memberName ?? null,
      rotationOrder: Math.max(1, Math.trunc(params.rotationOrder || 1)),
      status: 'scheduled',
      createdByUid: params.actor.uid,
      createdAt: now,
      updatedAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      if (ds.schedules.some((s) => s.id === id)) {
        throw new Error('A schedule item for this period and type already exists.');
      }
      ds.schedules.push(item);
      saveLocal(ds);
      return;
    }

    await setDoc(doc(conn.db, 'schedules', id), item);
  },

  async recordContribution(params: {
    actor: UserProfile;
    actorRole: SusuGroupRole;
    groupId: string;
    member: SusuGroupMember;
    schedule: SusuScheduleItem | null;
    periodCode: string;
    amountPesewas: number;
    method: RecordChannel;
    receiptRef: string;
    submissionKey: string;
  }): Promise<void> {
    if (params.actorRole === 'member') {
      throw new Error('Member viewers have read-only access. Only Owners and Treasurers record contributions.');
    }
    assertPositivePesewas(params.amountPesewas, 'Contribution amount');
    const periodCode = params.schedule?.periodCode || params.periodCode.trim();
    if (!periodCode) throw new Error('Select a contribution schedule or enter a period code.');

    const now = nowISO();
    const businessDate = todayAccraDate();
    const contribId = deterministicSubmissionId('cnt', [
      params.groupId,
      params.member.id,
      periodCode,
      String(params.amountPesewas),
      params.submissionKey,
    ]);
    const paymentId = `pay_${contribId}`;
    const audId = generateRandomId('aud');

    const contrib: ContributionRecord = {
      id: contribId,
      groupId: params.groupId,
      memberId: params.member.id,
      memberName: params.member.memberName,
      scheduleId: params.schedule?.id ?? null,
      periodCode,
      entryType: 'CONTRIBUTION',
      amountPesewas: params.amountPesewas,
      paymentId,
      method: params.method,
      receiptRef: params.receiptRef.trim() || 'EXTERNAL-RECEIPT',
      reversesEntryId: null,
      reversalReason: null,
      recordedByUid: params.actor.uid,
      recordedByName: params.actor.fullName,
      businessDate,
      createdAt: now,
    };

    const payment: PaymentReceiptLog = {
      id: paymentId,
      groupId: params.groupId,
      memberId: params.member.id,
      memberName: params.member.memberName,
      direction: 'INBOUND_RECORD',
      linkedLedgerId: contribId,
      amountPesewas: params.amountPesewas,
      channel: params.method,
      externalReference: contrib.receiptRef,
      recordedByUid: params.actor.uid,
      recordedByName: params.actor.fullName,
      businessDate,
      createdAt: now,
    };

    const audit: AuditLogEntry = {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      groupId: params.groupId,
      action: 'CONTRIBUTION_RECORDED',
      targetId: contribId,
      details: `Recorded external contribution ${params.amountPesewas}p for ${params.member.memberName} (${periodCode})`,
      createdAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      if (ds.contributions.some((c) => c.id === contribId)) {
        throw new Error('Duplicate contribution submission blocked.');
      }
      ds.contributions.unshift(contrib);
      ds.payments.unshift(payment);
      ds.auditLogs.unshift(audit);
      saveLocal(ds);
      return;
    }

    const batch = writeBatch(conn.db);
    batch.set(doc(conn.db, 'contributions', contribId), contrib);
    batch.set(doc(conn.db, 'payments', paymentId), payment);
    batch.set(doc(conn.db, 'audit_logs', audId), audit);
    await batch.commit();
  },

  async reverseContribution(params: {
    actor: UserProfile;
    actorRole: SusuGroupRole;
    original: ContributionRecord;
    allContributions: readonly ContributionRecord[];
    reason: string;
  }): Promise<void> {
    if (params.actorRole === 'member') {
      throw new Error('Only Group Owners and Treasurers can append reversing entries.');
    }
    if (params.original.entryType !== 'CONTRIBUTION') {
      throw new Error('Only an original contribution entry can be reversed.');
    }
    const reversedIds = getReversedEntryIds(params.allContributions);
    if (reversedIds.has(params.original.id)) {
      throw new Error('This contribution entry has already been reversed.');
    }
    if (params.reason.trim().length < 4) {
      throw new Error('Enter a clear audit reason (at least 4 characters) for the reversal.');
    }

    const now = nowISO();
    const businessDate = todayAccraDate();
    const revId = `rev_${params.original.id}`;
    const paymentId = `pay_${revId}`;
    const audId = generateRandomId('aud');

    const reversal: ContributionRecord = {
      id: revId,
      groupId: params.original.groupId,
      memberId: params.original.memberId,
      memberName: params.original.memberName,
      scheduleId: params.original.scheduleId,
      periodCode: params.original.periodCode,
      entryType: 'CONTRIBUTION_REVERSAL',
      amountPesewas: params.original.amountPesewas,
      paymentId,
      method: params.original.method,
      receiptRef: params.original.receiptRef,
      reversesEntryId: params.original.id,
      reversalReason: params.reason.trim(),
      recordedByUid: params.actor.uid,
      recordedByName: params.actor.fullName,
      businessDate,
      createdAt: now,
    };

    const payment: PaymentReceiptLog = {
      id: paymentId,
      groupId: params.original.groupId,
      memberId: params.original.memberId,
      memberName: params.original.memberName,
      direction: 'REVERSAL_RECORD',
      linkedLedgerId: revId,
      amountPesewas: params.original.amountPesewas,
      channel: params.original.method,
      externalReference: `REV:${params.original.id}`,
      recordedByUid: params.actor.uid,
      recordedByName: params.actor.fullName,
      businessDate,
      createdAt: now,
    };

    const audit: AuditLogEntry = {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      groupId: params.original.groupId,
      action: 'CONTRIBUTION_REVERSED',
      targetId: revId,
      details: `Reversed ${params.original.id} (${params.original.amountPesewas}p): ${params.reason.trim()}`,
      createdAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      ds.contributions.unshift(reversal);
      ds.payments.unshift(payment);
      ds.auditLogs.unshift(audit);
      saveLocal(ds);
      return;
    }

    const batch = writeBatch(conn.db);
    batch.set(doc(conn.db, 'contributions', revId), reversal);
    batch.set(doc(conn.db, 'payments', paymentId), payment);
    batch.set(doc(conn.db, 'audit_logs', audId), audit);
    await batch.commit();
  },

  async recordPayout(params: {
    actor: UserProfile;
    actorRole: SusuGroupRole;
    groupId: string;
    beneficiary: SusuGroupMember;
    schedule: SusuScheduleItem | null;
    amountPesewas: number;
    method: RecordChannel;
    witnessNote: string;
    submissionKey: string;
  }): Promise<void> {
    if (params.actorRole === 'member') {
      throw new Error('Only Group Owners and Treasurers can record external payouts.');
    }
    assertPositivePesewas(params.amountPesewas, 'Payout amount');
    if (params.witnessNote.trim().length < 3) {
      throw new Error('Enter external payout reference or witness note.');
    }

    const now = nowISO();
    const businessDate = todayAccraDate();
    const payoutId = deterministicSubmissionId('pyo', [
      params.groupId,
      params.beneficiary.id,
      String(params.amountPesewas),
      params.submissionKey,
    ]);
    const paymentId = `pay_${payoutId}`;
    const audId = generateRandomId('aud');

    const payout: PayoutRecord = {
      id: payoutId,
      groupId: params.groupId,
      beneficiaryMemberId: params.beneficiary.id,
      beneficiaryName: params.beneficiary.memberName,
      scheduleId: params.schedule?.id ?? null,
      entryType: 'PAYOUT',
      amountPesewas: params.amountPesewas,
      method: params.method,
      witnessNote: params.witnessNote.trim(),
      reversesEntryId: null,
      reversalReason: null,
      recordedByUid: params.actor.uid,
      recordedByName: params.actor.fullName,
      businessDate,
      createdAt: now,
    };

    const payment: PaymentReceiptLog = {
      id: paymentId,
      groupId: params.groupId,
      memberId: params.beneficiary.id,
      memberName: params.beneficiary.memberName,
      direction: 'OUTBOUND_RECORD',
      linkedLedgerId: payoutId,
      amountPesewas: params.amountPesewas,
      channel: params.method,
      externalReference: params.witnessNote.trim().slice(0, 120),
      recordedByUid: params.actor.uid,
      recordedByName: params.actor.fullName,
      businessDate,
      createdAt: now,
    };

    const audit: AuditLogEntry = {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      groupId: params.groupId,
      action: 'PAYOUT_RECORDED',
      targetId: payoutId,
      details: `Recorded external payout ${params.amountPesewas}p to ${params.beneficiary.memberName}`,
      createdAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      if (ds.payouts.some((p) => p.id === payoutId)) {
        throw new Error('Duplicate payout submission blocked.');
      }
      ds.payouts.unshift(payout);
      ds.payments.unshift(payment);
      if (params.schedule) {
        const s = ds.schedules.find((x) => x.id === params.schedule!.id);
        if (s) {
          s.status = 'completed';
          s.updatedAt = now;
        }
      }
      ds.auditLogs.unshift(audit);
      saveLocal(ds);
      return;
    }

    const batch = writeBatch(conn.db);
    batch.set(doc(conn.db, 'payouts', payoutId), payout);
    batch.set(doc(conn.db, 'payments', paymentId), payment);
    if (params.schedule) {
      batch.update(doc(conn.db, 'schedules', params.schedule.id), {
        status: 'completed',
        updatedAt: now,
      });
    }
    batch.set(doc(conn.db, 'audit_logs', audId), audit);
    await batch.commit();
  },

  async reversePayout(params: {
    actor: UserProfile;
    actorRole: SusuGroupRole;
    original: PayoutRecord;
    allPayouts: readonly PayoutRecord[];
    reason: string;
  }): Promise<void> {
    if (params.actorRole === 'member') {
      throw new Error('Only Group Owners and Treasurers can reverse payout entries.');
    }
    if (params.original.entryType !== 'PAYOUT') {
      throw new Error('Only an original payout entry can be reversed.');
    }
    if (getReversedEntryIds(params.allPayouts).has(params.original.id)) {
      throw new Error('This payout entry has already been reversed.');
    }
    if (params.reason.trim().length < 4) {
      throw new Error('Enter a clear audit reason (at least 4 characters) for the reversal.');
    }

    const now = nowISO();
    const businessDate = todayAccraDate();
    const revId = `rev_${params.original.id}`;
    const audId = generateRandomId('aud');

    const reversal: PayoutRecord = {
      id: revId,
      groupId: params.original.groupId,
      beneficiaryMemberId: params.original.beneficiaryMemberId,
      beneficiaryName: params.original.beneficiaryName,
      scheduleId: params.original.scheduleId,
      entryType: 'PAYOUT_REVERSAL',
      amountPesewas: params.original.amountPesewas,
      method: params.original.method,
      witnessNote: params.original.witnessNote,
      reversesEntryId: params.original.id,
      reversalReason: params.reason.trim(),
      recordedByUid: params.actor.uid,
      recordedByName: params.actor.fullName,
      businessDate,
      createdAt: now,
    };

    const audit: AuditLogEntry = {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      groupId: params.original.groupId,
      action: 'PAYOUT_REVERSED',
      targetId: revId,
      details: `Reversed payout ${params.original.id}: ${params.reason.trim()}`,
      createdAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      ds.payouts.unshift(reversal);
      ds.auditLogs.unshift(audit);
      saveLocal(ds);
      return;
    }

    const batch = writeBatch(conn.db);
    batch.set(doc(conn.db, 'payouts', revId), reversal);
    batch.set(doc(conn.db, 'audit_logs', audId), audit);
    await batch.commit();
  },

  async updateSettings(params: {
    actor: UserProfile;
    actorRole: SusuGroupRole;
    groupId: string;
    gracePeriodDays: number;
    allowMemberDirectoryView: boolean;
  }): Promise<void> {
    if (params.actorRole !== 'owner') {
      throw new Error('Only the Group Owner can update group settings.');
    }
    if (!Number.isInteger(params.gracePeriodDays) || params.gracePeriodDays < 0 || params.gracePeriodDays > 90) {
      throw new Error('Grace period must be between 0 and 90 days.');
    }
    const now = nowISO();
    const record: SusuGroupSettings = {
      groupId: params.groupId,
      allowMemberDirectoryView: params.allowMemberDirectoryView,
      gracePeriodDays: params.gracePeriodDays,
      nonCustodialBannerAck: true,
      updatedByUid: params.actor.uid,
      updatedAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      const idx = ds.settings.findIndex((s) => s.groupId === params.groupId);
      if (idx >= 0) ds.settings[idx] = record;
      else ds.settings.push(record);
      saveLocal(ds);
      return;
    }

    await setDoc(doc(conn.db, 'settings', params.groupId), record);
  },

  async createSupportTicket(params: {
    actor: UserProfile;
    groupName: string;
    subject: string;
    message: string;
  }): Promise<void> {
    if (params.subject.trim().length < 3 || params.message.trim().length < 5) {
      throw new Error('Enter both a subject and detailed support message.');
    }
    const now = nowISO();
    const id = generateRandomId('tkt');
    const ticket: SupportTicket = {
      id,
      createdByUid: params.actor.uid,
      groupName: params.groupName.trim() || 'Unassigned Susu Group',
      subject: params.subject.trim(),
      message: params.message.trim(),
      status: 'open',
      resolutionNote: '',
      createdAt: now,
      updatedAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      ds.supportTickets.unshift(ticket);
      saveLocal(ds);
      return;
    }

    await setDoc(doc(conn.db, 'support_tickets', id), ticket);
  },

  async resolveSupportTicket(params: {
    actor: UserProfile;
    ticket: SupportTicket;
    status: 'in_review' | 'resolved';
    resolutionNote: string;
  }): Promise<void> {
    if (params.actor.platformRole !== 'admin') {
      throw new Error('Only Platform Administrators can moderate support tickets.');
    }
    const now = nowISO();
    const audId = generateRandomId('aud');
    const audit: AuditLogEntry = {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      groupId: null,
      action: `TICKET_${params.status.toUpperCase()}`,
      targetId: params.ticket.id,
      details: params.resolutionNote.trim() || 'Reviewed by platform support',
      createdAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      const idx = ds.supportTickets.findIndex((t) => t.id === params.ticket.id);
      if (idx >= 0) {
        ds.supportTickets[idx] = {
          ...ds.supportTickets[idx],
          status: params.status,
          resolutionNote: params.resolutionNote.trim(),
          updatedAt: now,
        };
        ds.auditLogs.unshift(audit);
        saveLocal(ds);
      }
      return;
    }

    const batch = writeBatch(conn.db);
    batch.update(doc(conn.db, 'support_tickets', params.ticket.id), {
      status: params.status,
      resolutionNote: params.resolutionNote.trim(),
      updatedAt: now,
    });
    batch.set(doc(conn.db, 'audit_logs', audId), audit);
    await batch.commit();
  },
};
