import {
  assertNonNegativePesewas,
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
import {
  createEventContributeSeed,
  type EventContributeDataset,
} from '../data/seedData';
import {
  computeEventReconciliation,
  getReversedIds,
} from '../domain/eventReconciliation';
import type {
  AnnouncementRecord,
  AuditLogEntry,
  ContributionRecord,
  EventCategory,
  EventMember,
  EventMemberRole,
  EventOrganiser,
  EventRecord,
  EventSettings,
  ExpenseRecord,
  PaymentChannel,
  PaymentHistoryRecord,
  PledgeRecord,
  PublishedReportSnapshot,
  SupportTicket,
  UserProfile,
} from '../types';
import { getFirebaseConnection } from './firebaseClient';

const STORAGE_KEY = 'event_contribute_gh_v1_dataset';
const ACTIVE_UID_KEY = 'event_contribute_gh_v1_active_uid';

function loadLocal(): EventContributeDataset {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as EventContributeDataset;
  } catch {
    // ignore
  }
  const seed = createEventContributeSeed();
  saveLocal(seed);
  return seed;
}

function saveLocal(ds: EventContributeDataset): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ds));
  } catch {
    // ignore
  }
}

export interface EventSnapshot {
  mode: 'firebase' | 'demo-local';
  currentUser: UserProfile | null;
  event: EventRecord | null;
  membership: EventMember | null;
  members: EventMember[];
  organisers: EventOrganiser[];
  pledges: PledgeRecord[];
  contributions: ContributionRecord[];
  payments: PaymentHistoryRecord[];
  expenses: ExpenseRecord[];
  announcements: AnnouncementRecord[];
  reports: PublishedReportSnapshot[];
  settings: EventSettings | null;
  auditLogs: AuditLogEntry[];
  supportTickets: SupportTicket[];
  fetchedAt: string;
}

export const eventService = {
  isFirebaseConfigured(): boolean {
    return getFirebaseConnection().configured;
  },

  switchDemoRole(uid: string): void {
    localStorage.setItem(ACTIVE_UID_KEY, uid);
  },

  resetDemoData(): void {
    saveLocal(createEventContributeSeed());
    localStorage.setItem(ACTIVE_UID_KEY, 'usr_abusuapanyin_owner');
  },

  subscribeAuth(cb: (uid: string | null) => void): () => void {
    const conn = getFirebaseConnection();
    if (conn.configured && conn.auth) {
      return onAuthStateChanged(conn.auth, (u) => cb(u ? u.uid : null));
    }
    const uid = localStorage.getItem(ACTIVE_UID_KEY) ?? 'usr_abusuapanyin_owner';
    cb(uid === 'signed_out' ? null : uid);
    return () => {};
  },

  async signInEmail(email: string, password: string): Promise<void> {
    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.auth) {
      const ds = loadLocal();
      const found = ds.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
      if (!found) {
        throw new Error('Demo account not found. Choose an EventContribute role below or register.');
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
        activeEventId: null,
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
      activeEventId: null,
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
        fullName: res.user.displayName || 'Event Member',
        email: res.user.email || '',
        platformRole: 'user',
        activeEventId: null,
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

  async loadSnapshot(uid: string | null): Promise<EventSnapshot> {
    const fetchedAt = nowISO();
    const conn = getFirebaseConnection();

    const empty = (mode: 'firebase' | 'demo-local'): EventSnapshot => ({
      mode,
      currentUser: null,
      event: null,
      membership: null,
      members: [],
      organisers: [],
      pledges: [],
      contributions: [],
      payments: [],
      expenses: [],
      announcements: [],
      reports: [],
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
          auditLogs: ds.auditLogs.filter((a) => a.eventId === null),
        };
      }

      const membership =
        ds.eventMembers.find(
          (m) =>
            m.uid === uid &&
            m.active &&
            (!currentUser.activeEventId || m.eventId === currentUser.activeEventId)
        ) ?? null;
      const evtId = membership?.eventId ?? null;
      const event = evtId ? ds.events.find((e) => e.id === evtId) ?? null : null;
      const isCommittee =
        membership?.role === 'owner' ||
        membership?.role === 'treasurer' ||
        membership?.role === 'organiser';

      return {
        mode: 'demo-local',
        currentUser,
        event,
        membership,
        members: evtId ? ds.eventMembers.filter((m) => m.eventId === evtId) : [],
        organisers: evtId ? ds.organisers.filter((o) => o.eventId === evtId) : [],
        pledges: evtId ? ds.pledges.filter((p) => p.eventId === evtId) : [],
        contributions: evtId ? ds.contributions.filter((c) => c.eventId === evtId) : [],
        payments: evtId ? ds.payments.filter((p) => p.eventId === evtId) : [],
        expenses: evtId ? ds.expenses.filter((e) => e.eventId === evtId) : [],
        announcements: evtId
          ? ds.announcements.filter(
              (a) =>
                a.eventId === evtId && (a.audience === 'ALL_MEMBERS' || isCommittee)
            )
          : [],
        reports: evtId ? ds.reports.filter((r) => r.eventId === evtId) : [],
        settings: evtId ? ds.settings.find((s) => s.eventId === evtId) ?? null : null,
        auditLogs: evtId ? ds.auditLogs.filter((a) => a.eventId === evtId) : [],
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
            where('eventId', '==', null),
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

    let evtId = currentUser.activeEventId;
    let membership: EventMember | null = null;
    if (evtId) {
      const mSnap = await getDoc(doc(db, 'event_members', `${evtId}_${uid}`));
      if (mSnap.exists() && (mSnap.data() as EventMember).active) {
        membership = mSnap.data() as EventMember;
      }
    }
    if (!membership) {
      const mList = await getDocs(
        query(collection(db, 'event_members'), where('uid', '==', uid), limit(5))
      );
      const active = mList.docs.map((d) => d.data() as EventMember).find((m) => m.active);
      if (active) {
        membership = active;
        evtId = active.eventId;
      }
    }
    if (!evtId || !membership) {
      return { ...empty('firebase'), currentUser };
    }

    const isCommittee =
      membership.role === 'owner' ||
      membership.role === 'treasurer' ||
      membership.role === 'organiser';

    const byEvt = (col: string, max = 300) =>
      getDocs(query(collection(db, col), where('eventId', '==', evtId), limit(max)));

    const annQuery = isCommittee
      ? byEvt('announcements', 100)
      : getDocs(
          query(
            collection(db, 'announcements'),
            where('eventId', '==', evtId),
            where('audience', '==', 'ALL_MEMBERS'),
            limit(100)
          )
        );

    const [
      evtSnap,
      setSnap,
      memSnap,
      orgSnap,
      plgSnap,
      cntSnap,
      paySnap,
      expSnap,
      annSnap,
      repSnap,
      audSnap,
      tktSnap,
    ] = await Promise.all([
      getDoc(doc(db, 'events', evtId)),
      getDoc(doc(db, 'settings', evtId)),
      byEvt('event_members', 200),
      byEvt('organisers', 50),
      byEvt('pledges', 300),
      byEvt('contributions', 400),
      byEvt('payments', 400),
      byEvt('expenses', 300),
      annQuery,
      byEvt('reports', 50),
      byEvt('audit_logs', 150),
      getDocs(
        query(collection(db, 'support_tickets'), where('createdByUid', '==', uid), limit(30))
      ),
    ]);

    return {
      mode: 'firebase',
      currentUser,
      event: evtSnap.exists() ? (evtSnap.data() as EventRecord) : null,
      membership,
      members: memSnap.docs.map((d) => d.data() as EventMember),
      organisers: orgSnap.docs.map((d) => d.data() as EventOrganiser),
      pledges: plgSnap.docs.map((d) => d.data() as PledgeRecord),
      contributions: cntSnap.docs.map((d) => d.data() as ContributionRecord),
      payments: paySnap.docs.map((d) => d.data() as PaymentHistoryRecord),
      expenses: expSnap.docs.map((d) => d.data() as ExpenseRecord),
      announcements: annSnap.docs.map((d) => d.data() as AnnouncementRecord),
      reports: repSnap.docs.map((d) => d.data() as PublishedReportSnapshot),
      settings: setSnap.exists() ? (setSnap.data() as EventSettings) : null,
      auditLogs: audSnap.docs.map((d) => d.data() as AuditLogEntry),
      supportTickets: tktSnap.docs.map((d) => d.data() as SupportTicket),
      fetchedAt,
    };
  },

  async createOrUpdateEvent(params: {
    actor: UserProfile;
    existing: EventRecord | null;
    title: string;
    eventCategory: EventCategory;
    location: string;
    eventDate: string;
    honoreeOrTheme: string;
    defaultExpectedPerMemberPesewas: number;
    targetBudgetPesewas: number;
    ownerPhone: string;
    ownerBranch: string;
  }): Promise<void> {
    if (params.title.trim().length < 3) throw new Error('Enter a dignified event title.');
    if (!params.location.trim()) throw new Error('Enter the venue, town, or church location.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(params.eventDate)) throw new Error('Enter event date (YYYY-MM-DD).');
    assertNonNegativePesewas(params.defaultExpectedPerMemberPesewas, 'Default member levy');
    assertNonNegativePesewas(params.targetBudgetPesewas, 'Target budget');

    const now = nowISO();
    const conn = getFirebaseConnection();

    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      if (params.existing) {
        const idx = ds.events.findIndex((e) => e.id === params.existing!.id);
        if (idx >= 0) {
          ds.events[idx] = {
            ...ds.events[idx],
            title: params.title.trim(),
            eventCategory: params.eventCategory,
            location: params.location.trim(),
            eventDate: params.eventDate,
            honoreeOrTheme: params.honoreeOrTheme.trim(),
            defaultExpectedPerMemberPesewas: params.defaultExpectedPerMemberPesewas,
            targetBudgetPesewas: params.targetBudgetPesewas,
            updatedAt: now,
          };
        }
      } else {
        const id = generateRandomId('evt');
        ds.events.push({
          id,
          ownerUid: params.actor.uid,
          title: params.title.trim(),
          eventCategory: params.eventCategory,
          location: params.location.trim(),
          eventDate: params.eventDate,
          honoreeOrTheme: params.honoreeOrTheme.trim() || 'Community Gathering',
          defaultExpectedPerMemberPesewas: params.defaultExpectedPerMemberPesewas,
          targetBudgetPesewas: params.targetBudgetPesewas,
          status: 'active',
          createdAt: now,
          updatedAt: now,
        });
        ds.eventMembers.push({
          id: `${id}_${params.actor.uid}`,
          eventId: id,
          uid: params.actor.uid,
          fullName: params.actor.fullName,
          phone: params.ownerPhone.trim() || '0244000000',
          memberEmail: params.actor.email,
          familyOrGroupBranch: params.ownerBranch.trim() || 'Committee Chair',
          role: 'owner',
          expectedContributionPesewas: params.defaultExpectedPerMemberPesewas,
          active: true,
          addedByUid: params.actor.uid,
          createdAt: now,
          updatedAt: now,
        });
        ds.organisers.push({
          id: `${id}_${params.actor.uid}`,
          eventId: id,
          uid: params.actor.uid,
          fullName: params.actor.fullName,
          committeeRole: 'Committee Chair',
          role: 'owner',
          active: true,
          assignedByUid: params.actor.uid,
          createdAt: now,
          updatedAt: now,
        });
        ds.settings.push({
          eventId: id,
          aiWordingEnabled: false,
          showDonorAmountsToViewers: true,
          defaultAcknowledgementPrefix: 'Medaase paa for standing with us',
          updatedByUid: params.actor.uid,
          updatedAt: now,
        });
        ds.auditLogs.unshift({
          id: generateRandomId('aud'),
          actorUid: params.actor.uid,
          actorName: params.actor.fullName,
          eventId: id,
          action: 'EVENT_CREATED',
          targetId: id,
          details: `Created event "${params.title.trim()}"`,
          createdAt: now,
        });
        const u = ds.users.find((x) => x.uid === params.actor.uid);
        if (u) u.activeEventId = id;
      }
      saveLocal(ds);
      return;
    }

    const db = conn.db;
    if (params.existing) {
      await updateDoc(doc(db, 'events', params.existing.id), {
        title: params.title.trim(),
        eventCategory: params.eventCategory,
        location: params.location.trim(),
        eventDate: params.eventDate,
        honoreeOrTheme: params.honoreeOrTheme.trim(),
        defaultExpectedPerMemberPesewas: params.defaultExpectedPerMemberPesewas,
        targetBudgetPesewas: params.targetBudgetPesewas,
        updatedAt: now,
      });
      return;
    }

    const id = generateRandomId('evt');
    const audId = generateRandomId('aud');
    const batch = writeBatch(db);
    batch.set(doc(db, 'events', id), {
      id,
      ownerUid: params.actor.uid,
      title: params.title.trim(),
      eventCategory: params.eventCategory,
      location: params.location.trim(),
      eventDate: params.eventDate,
      honoreeOrTheme: params.honoreeOrTheme.trim() || 'Community Gathering',
      defaultExpectedPerMemberPesewas: params.defaultExpectedPerMemberPesewas,
      targetBudgetPesewas: params.targetBudgetPesewas,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    } satisfies EventRecord);
    batch.set(doc(db, 'event_members', `${id}_${params.actor.uid}`), {
      id: `${id}_${params.actor.uid}`,
      eventId: id,
      uid: params.actor.uid,
      fullName: params.actor.fullName,
      phone: params.ownerPhone.trim() || '0244000000',
      memberEmail: params.actor.email,
      familyOrGroupBranch: params.ownerBranch.trim() || 'Committee Chair',
      role: 'owner',
      expectedContributionPesewas: params.defaultExpectedPerMemberPesewas,
      active: true,
      addedByUid: params.actor.uid,
      createdAt: now,
      updatedAt: now,
    } satisfies EventMember);
    batch.set(doc(db, 'organisers', `${id}_${params.actor.uid}`), {
      id: `${id}_${params.actor.uid}`,
      eventId: id,
      uid: params.actor.uid,
      fullName: params.actor.fullName,
      committeeRole: 'Committee Chair',
      role: 'owner',
      active: true,
      assignedByUid: params.actor.uid,
      createdAt: now,
      updatedAt: now,
    } satisfies EventOrganiser);
    batch.set(doc(db, 'settings', id), {
      eventId: id,
      aiWordingEnabled: false,
      showDonorAmountsToViewers: true,
      defaultAcknowledgementPrefix: 'Medaase paa for standing with us',
      updatedByUid: params.actor.uid,
      updatedAt: now,
    } satisfies EventSettings);
    batch.set(doc(db, 'audit_logs', audId), {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      eventId: id,
      action: 'EVENT_CREATED',
      targetId: id,
      details: `Created event "${params.title.trim()}"`,
      createdAt: now,
    } satisfies AuditLogEntry);
    batch.update(doc(db, 'users', params.actor.uid), {
      activeEventId: id,
      updatedAt: now,
    });
    await batch.commit();
  },

  async addMember(params: {
    actor: UserProfile;
    actorRole: EventMemberRole;
    eventId: string;
    fullName: string;
    phone: string;
    memberEmail: string;
    linkedUid: string;
    familyOrGroupBranch: string;
    role: EventMemberRole;
    committeeRoleTitle: string;
    expectedContributionPesewas: number;
  }): Promise<void> {
    if (params.actorRole === 'viewer') {
      throw new Error('Member viewers have read-only access.');
    }
    if (params.role !== 'viewer' && params.actorRole !== 'owner') {
      throw new Error('Only the Event Owner can assign Treasurer or Organiser officer roles.');
    }
    if (params.fullName.trim().length < 2) throw new Error('Enter member full name.');
    if (!isValidGhanaPhone(params.phone)) throw new Error('Enter a valid Ghana phone number.');
    assertNonNegativePesewas(params.expectedContributionPesewas, 'Expected contribution');

    const uid = params.linkedUid.trim() || null;
    if (!uid && params.role !== 'viewer') {
      throw new Error('Assigning Treasurer or Organiser requires a linked user UID.');
    }

    const now = nowISO();
    const id = uid
      ? `${params.eventId}_${uid}`
      : deterministicSubmissionId(`${params.eventId}_roster`, [params.fullName, params.phone]);

    const member: EventMember = {
      id,
      eventId: params.eventId,
      uid,
      fullName: params.fullName.trim(),
      phone: params.phone.trim(),
      memberEmail: params.memberEmail.trim().toLowerCase(),
      familyOrGroupBranch: params.familyOrGroupBranch.trim() || 'General Family / Fellowship',
      role: uid ? params.role : 'viewer',
      expectedContributionPesewas: params.expectedContributionPesewas,
      active: true,
      addedByUid: params.actor.uid,
      createdAt: now,
      updatedAt: now,
    };

    const orgRecord: EventOrganiser | null =
      uid && (member.role === 'treasurer' || member.role === 'organiser')
        ? {
            id: `${params.eventId}_${uid}`,
            eventId: params.eventId,
            uid,
            fullName: member.fullName,
            committeeRole: params.committeeRoleTitle.trim() || `Committee ${member.role}`,
            role: member.role,
            active: true,
            assignedByUid: params.actor.uid,
            createdAt: now,
            updatedAt: now,
          }
        : null;

    const audId = generateRandomId('aud');
    const audit: AuditLogEntry = {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      eventId: params.eventId,
      action: 'MEMBER_ADDED',
      targetId: id,
      details: `Added ${member.fullName} (${member.role}, expected ${member.expectedContributionPesewas}p)`,
      createdAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      if (ds.eventMembers.some((m) => m.id === id)) {
        throw new Error('This member is already registered for the event.');
      }
      ds.eventMembers.push(member);
      if (orgRecord) ds.organisers.push(orgRecord);
      ds.auditLogs.unshift(audit);
      saveLocal(ds);
      return;
    }

    const batch = writeBatch(conn.db);
    batch.set(doc(conn.db, 'event_members', id), member);
    if (orgRecord) batch.set(doc(conn.db, 'organisers', orgRecord.id), orgRecord);
    batch.set(doc(conn.db, 'audit_logs', audId), audit);
    await batch.commit();
  },

  async recordPledge(params: {
    actor: UserProfile;
    actorRole: EventMemberRole;
    eventId: string;
    member: EventMember | null;
    externalName: string;
    externalPhone: string;
    amountPesewas: number;
    dueDate: string;
    note: string;
    submissionKey: string;
  }): Promise<void> {
    if (params.actorRole === 'viewer') {
      throw new Error('Only Committee Officers (Owner, Treasurer, Organiser) can record pledges.');
    }
    assertPositivePesewas(params.amountPesewas, 'Pledged amount');
    const contributorName = params.member?.fullName || params.externalName.trim();
    if (contributorName.length < 2) throw new Error('Select a member or enter external pledger name.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(params.dueDate)) throw new Error('Enter pledge due date (YYYY-MM-DD).');

    const now = nowISO();
    const businessDate = todayAccraDate();
    const id = deterministicSubmissionId('plg', [
      params.eventId,
      contributorName,
      String(params.amountPesewas),
      params.submissionKey,
    ]);
    const audId = generateRandomId('aud');

    const pledge: PledgeRecord = {
      id,
      eventId: params.eventId,
      memberId: params.member?.id ?? null,
      contributorName,
      contributorPhone: params.member?.phone || params.externalPhone.trim(),
      entryType: 'PLEDGE',
      amountPesewas: params.amountPesewas,
      dueDate: params.dueDate,
      note: params.note.trim(),
      reversesEntryId: null,
      reversalReason: null,
      recordedByUid: params.actor.uid,
      recordedByName: params.actor.fullName,
      businessDate,
      createdAt: now,
    };

    const audit: AuditLogEntry = {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      eventId: params.eventId,
      action: 'PLEDGE_PROMISED_RECORDED',
      targetId: id,
      details: `Recorded promised pledge ${params.amountPesewas}p by ${contributorName}`,
      createdAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      if (ds.pledges.some((p) => p.id === id)) throw new Error('Duplicate pledge submission blocked.');
      ds.pledges.unshift(pledge);
      ds.auditLogs.unshift(audit);
      saveLocal(ds);
      return;
    }

    const batch = writeBatch(conn.db);
    batch.set(doc(conn.db, 'pledges', id), pledge);
    batch.set(doc(conn.db, 'audit_logs', audId), audit);
    await batch.commit();
  },

  async reversePledge(params: {
    actor: UserProfile;
    actorRole: EventMemberRole;
    original: PledgeRecord;
    allPledges: readonly PledgeRecord[];
    reason: string;
  }): Promise<void> {
    if (params.actorRole === 'viewer') {
      throw new Error('Only Committee Officers can append pledge reversals.');
    }
    if (getReversedIds(params.allPledges).has(params.original.id)) {
      throw new Error('This pledge has already been reversed.');
    }
    if (params.reason.trim().length < 4) throw new Error('Enter a clear audit reason.');

    const now = nowISO();
    const revId = `rev_${params.original.id}`;
    const audId = generateRandomId('aud');
    const rev: PledgeRecord = {
      ...params.original,
      id: revId,
      entryType: 'PLEDGE_REVERSAL',
      reversesEntryId: params.original.id,
      reversalReason: params.reason.trim(),
      recordedByUid: params.actor.uid,
      recordedByName: params.actor.fullName,
      businessDate: todayAccraDate(),
      createdAt: now,
    };
    const audit: AuditLogEntry = {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      eventId: params.original.eventId,
      action: 'PLEDGE_REVERSED',
      targetId: revId,
      details: `Reversed pledge ${params.original.id}: ${params.reason.trim()}`,
      createdAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      ds.pledges.unshift(rev);
      ds.auditLogs.unshift(audit);
      saveLocal(ds);
      return;
    }

    const batch = writeBatch(conn.db);
    batch.set(doc(conn.db, 'pledges', revId), rev);
    batch.set(doc(conn.db, 'audit_logs', audId), audit);
    await batch.commit();
  },

  async recordContribution(params: {
    actor: UserProfile;
    actorRole: EventMemberRole;
    eventId: string;
    member: EventMember | null;
    sympathiserName: string;
    sympathiserPhone: string;
    linkedPledgeId: string | null;
    amountPesewas: number;
    channel: PaymentChannel;
    receiptNumber: string;
    acknowledgementNote: string;
    submissionKey: string;
  }): Promise<ContributionRecord> {
    if (params.actorRole !== 'owner' && params.actorRole !== 'treasurer') {
      throw new Error('Only the Event Owner or Treasurer can record received cash/MoMo contributions.');
    }
    assertPositivePesewas(params.amountPesewas, 'Contribution amount');
    const contributorName = params.member?.fullName || params.sympathiserName.trim();
    if (contributorName.length < 2) {
      throw new Error('Select a member or enter the sympathiser / donor name.');
    }
    const receiptNumber =
      params.receiptNumber.trim() || `EC-${String(Date.now()).slice(-6)}`;

    const now = nowISO();
    const businessDate = todayAccraDate();
    const id = deterministicSubmissionId('cnt', [
      params.eventId,
      contributorName,
      String(params.amountPesewas),
      params.submissionKey,
    ]);
    const paymentId = `pay_${id}`;
    const audId = generateRandomId('aud');

    const contrib: ContributionRecord = {
      id,
      eventId: params.eventId,
      memberId: params.member?.id ?? null,
      contributorName,
      contributorPhone: params.member?.phone || params.sympathiserPhone.trim(),
      linkedPledgeId: params.linkedPledgeId || null,
      entryType: 'CONTRIBUTION',
      amountPesewas: params.amountPesewas,
      paymentId,
      channel: params.channel,
      receiptNumber,
      acknowledgementNote: params.acknowledgementNote.trim(),
      reversesEntryId: null,
      reversalReason: null,
      recordedByUid: params.actor.uid,
      recordedByName: params.actor.fullName,
      businessDate,
      createdAt: now,
    };

    const payment: PaymentHistoryRecord = {
      id: paymentId,
      eventId: params.eventId,
      direction: 'INBOUND',
      linkedRecordId: id,
      partyName: contributorName,
      amountPesewas: params.amountPesewas,
      channel: params.channel,
      referenceCode: receiptNumber,
      recordedByUid: params.actor.uid,
      recordedByName: params.actor.fullName,
      businessDate,
      createdAt: now,
    };

    const audit: AuditLogEntry = {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      eventId: params.eventId,
      action: 'CONTRIBUTION_RECEIVED_RECORDED',
      targetId: id,
      details: `Received ${params.amountPesewas}p from ${contributorName} (${receiptNumber})`,
      createdAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      if (ds.contributions.some((c) => c.id === id)) {
        throw new Error('Duplicate contribution submission blocked.');
      }
      ds.contributions.unshift(contrib);
      ds.payments.unshift(payment);
      ds.auditLogs.unshift(audit);
      saveLocal(ds);
      return contrib;
    }

    const batch = writeBatch(conn.db);
    batch.set(doc(conn.db, 'contributions', id), contrib);
    batch.set(doc(conn.db, 'payments', paymentId), payment);
    batch.set(doc(conn.db, 'audit_logs', audId), audit);
    await batch.commit();
    return contrib;
  },

  async reverseContribution(params: {
    actor: UserProfile;
    actorRole: EventMemberRole;
    original: ContributionRecord;
    allContributions: readonly ContributionRecord[];
    reason: string;
  }): Promise<void> {
    if (params.actorRole !== 'owner' && params.actorRole !== 'treasurer') {
      throw new Error('Only the Event Owner or Treasurer can reverse received contributions.');
    }
    if (getReversedIds(params.allContributions).has(params.original.id)) {
      throw new Error('This contribution entry has already been reversed.');
    }
    if (params.reason.trim().length < 4) throw new Error('Enter a clear audit reason.');

    const now = nowISO();
    const businessDate = todayAccraDate();
    const revId = `rev_${params.original.id}`;
    const paymentId = `pay_${revId}`;
    const audId = generateRandomId('aud');

    const rev: ContributionRecord = {
      ...params.original,
      id: revId,
      entryType: 'CONTRIBUTION_REVERSAL',
      paymentId,
      reversesEntryId: params.original.id,
      reversalReason: params.reason.trim(),
      recordedByUid: params.actor.uid,
      recordedByName: params.actor.fullName,
      businessDate,
      createdAt: now,
    };

    const payment: PaymentHistoryRecord = {
      id: paymentId,
      eventId: params.original.eventId,
      direction: 'REVERSAL',
      linkedRecordId: revId,
      partyName: params.original.contributorName,
      amountPesewas: params.original.amountPesewas,
      channel: params.original.channel,
      referenceCode: `REV:${params.original.receiptNumber}`,
      recordedByUid: params.actor.uid,
      recordedByName: params.actor.fullName,
      businessDate,
      createdAt: now,
    };

    const audit: AuditLogEntry = {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      eventId: params.original.eventId,
      action: 'CONTRIBUTION_REVERSED',
      targetId: revId,
      details: `Reversed ${params.original.id}: ${params.reason.trim()}`,
      createdAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      ds.contributions.unshift(rev);
      ds.payments.unshift(payment);
      ds.auditLogs.unshift(audit);
      saveLocal(ds);
      return;
    }

    const batch = writeBatch(conn.db);
    batch.set(doc(conn.db, 'contributions', revId), rev);
    batch.set(doc(conn.db, 'payments', paymentId), payment);
    batch.set(doc(conn.db, 'audit_logs', audId), audit);
    await batch.commit();
  },

  async recordExpense(params: {
    actor: UserProfile;
    actorRole: EventMemberRole;
    eventId: string;
    category: string;
    vendorName: string;
    amountPesewas: number;
    channel: PaymentChannel;
    receiptRef: string;
    submissionKey: string;
  }): Promise<void> {
    if (params.actorRole !== 'owner' && params.actorRole !== 'treasurer') {
      throw new Error('Only the Event Owner or Treasurer can record event expenses.');
    }
    assertPositivePesewas(params.amountPesewas, 'Expense amount');
    if (params.vendorName.trim().length < 2) throw new Error('Enter vendor or payee name.');

    const now = nowISO();
    const businessDate = todayAccraDate();
    const id = deterministicSubmissionId('exp', [
      params.eventId,
      params.vendorName,
      String(params.amountPesewas),
      params.submissionKey,
    ]);
    const payId = `pay_${id}`;
    const audId = generateRandomId('aud');

    const expense: ExpenseRecord = {
      id,
      eventId: params.eventId,
      category: params.category.trim(),
      vendorName: params.vendorName.trim(),
      entryType: 'EXPENSE',
      amountPesewas: params.amountPesewas,
      channel: params.channel,
      receiptRef: params.receiptRef.trim() || 'EXP-VOUCHER',
      reversesEntryId: null,
      reversalReason: null,
      recordedByUid: params.actor.uid,
      recordedByName: params.actor.fullName,
      businessDate,
      createdAt: now,
    };

    const payment: PaymentHistoryRecord = {
      id: payId,
      eventId: params.eventId,
      direction: 'OUTBOUND',
      linkedRecordId: id,
      partyName: params.vendorName.trim(),
      amountPesewas: params.amountPesewas,
      channel: params.channel,
      referenceCode: expense.receiptRef,
      recordedByUid: params.actor.uid,
      recordedByName: params.actor.fullName,
      businessDate,
      createdAt: now,
    };

    const audit: AuditLogEntry = {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      eventId: params.eventId,
      action: 'EXPENSE_RECORDED',
      targetId: id,
      details: `Disbursed ${params.amountPesewas}p to ${params.vendorName.trim()} (${params.category.trim()})`,
      createdAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      if (ds.expenses.some((e) => e.id === id)) throw new Error('Duplicate expense blocked.');
      ds.expenses.unshift(expense);
      ds.payments.unshift(payment);
      ds.auditLogs.unshift(audit);
      saveLocal(ds);
      return;
    }

    const batch = writeBatch(conn.db);
    batch.set(doc(conn.db, 'expenses', id), expense);
    batch.set(doc(conn.db, 'payments', payId), payment);
    batch.set(doc(conn.db, 'audit_logs', audId), audit);
    await batch.commit();
  },

  async reverseExpense(params: {
    actor: UserProfile;
    actorRole: EventMemberRole;
    original: ExpenseRecord;
    allExpenses: readonly ExpenseRecord[];
    reason: string;
  }): Promise<void> {
    if (params.actorRole !== 'owner' && params.actorRole !== 'treasurer') {
      throw new Error('Only the Event Owner or Treasurer can reverse expenses.');
    }
    if (getReversedIds(params.allExpenses).has(params.original.id)) {
      throw new Error('This expense has already been reversed.');
    }
    if (params.reason.trim().length < 4) throw new Error('Enter a clear audit reason.');

    const now = nowISO();
    const revId = `rev_${params.original.id}`;
    const audId = generateRandomId('aud');
    const rev: ExpenseRecord = {
      ...params.original,
      id: revId,
      entryType: 'EXPENSE_REVERSAL',
      reversesEntryId: params.original.id,
      reversalReason: params.reason.trim(),
      recordedByUid: params.actor.uid,
      recordedByName: params.actor.fullName,
      businessDate: todayAccraDate(),
      createdAt: now,
    };
    const audit: AuditLogEntry = {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      eventId: params.original.eventId,
      action: 'EXPENSE_REVERSED',
      targetId: revId,
      details: `Reversed expense ${params.original.id}: ${params.reason.trim()}`,
      createdAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      ds.expenses.unshift(rev);
      ds.auditLogs.unshift(audit);
      saveLocal(ds);
      return;
    }

    const batch = writeBatch(conn.db);
    batch.set(doc(conn.db, 'expenses', revId), rev);
    batch.set(doc(conn.db, 'audit_logs', audId), audit);
    await batch.commit();
  },

  async postAnnouncement(params: {
    actor: UserProfile;
    actorRole: EventMemberRole;
    eventId: string;
    title: string;
    body: string;
    audience: 'ALL_MEMBERS' | 'COMMITTEE_ONLY';
    pinned: boolean;
  }): Promise<void> {
    if (params.actorRole === 'viewer') {
      throw new Error('Only Committee Officers can post event announcements.');
    }
    if (params.title.trim().length < 3 || params.body.trim().length < 5) {
      throw new Error('Enter announcement title and message.');
    }
    const now = nowISO();
    const id = generateRandomId('ann');
    const ann: AnnouncementRecord = {
      id,
      eventId: params.eventId,
      title: params.title.trim(),
      body: params.body.trim(),
      audience: params.audience,
      pinned: params.pinned,
      postedByUid: params.actor.uid,
      postedByName: params.actor.fullName,
      createdAt: now,
      updatedAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      ds.announcements.unshift(ann);
      saveLocal(ds);
      return;
    }

    await setDoc(doc(conn.db, 'announcements', id), ann);
  },

  async publishReportSnapshot(params: {
    actor: UserProfile;
    actorRole: EventMemberRole;
    eventId: string;
    reportTitle: string;
    members: readonly EventMember[];
    pledges: readonly PledgeRecord[];
    contributions: readonly ContributionRecord[];
    expenses: readonly ExpenseRecord[];
  }): Promise<void> {
    if (params.actorRole !== 'owner' && params.actorRole !== 'treasurer') {
      throw new Error('Only the Event Owner or Treasurer can publish reconciliation snapshots.');
    }
    const asOfDate = todayAccraDate();
    const recon = computeEventReconciliation({
      members: params.members,
      pledges: params.pledges,
      contributions: params.contributions,
      expenses: params.expenses,
      referenceDateYmd: asOfDate,
    });
    const now = nowISO();
    const id = generateRandomId('rep');
    const audId = generateRandomId('aud');

    const report: PublishedReportSnapshot = {
      id,
      eventId: params.eventId,
      reportTitle: params.reportTitle.trim() || `Committee Reconciliation (${asOfDate})`,
      asOfDate,
      expectedTotalPesewas: recon.expectedTotalPesewas,
      pledgedNetPesewas: recon.pledgedNetPesewas,
      receivedNetPesewas: recon.receivedNetPesewas,
      outstandingTotalPesewas: recon.outstandingTotalPesewas,
      expensesNetPesewas: recon.expensesNetPesewas,
      remainingBalancePesewas: recon.remainingBalancePesewas,
      publishedByUid: params.actor.uid,
      publishedByName: params.actor.fullName,
      createdAt: now,
    };

    const audit: AuditLogEntry = {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      eventId: params.eventId,
      action: 'REPORT_SNAPSHOT_PUBLISHED',
      targetId: id,
      details: `Published "${report.reportTitle}" (Remaining ${recon.remainingBalancePesewas}p)`,
      createdAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      ds.reports.unshift(report);
      ds.auditLogs.unshift(audit);
      saveLocal(ds);
      return;
    }

    const batch = writeBatch(conn.db);
    batch.set(doc(conn.db, 'reports', id), report);
    batch.set(doc(conn.db, 'audit_logs', audId), audit);
    await batch.commit();
  },

  async updateSettings(params: {
    actor: UserProfile;
    actorRole: EventMemberRole;
    eventId: string;
    aiWordingEnabled: boolean;
    showDonorAmountsToViewers: boolean;
    defaultAcknowledgementPrefix: string;
  }): Promise<void> {
    if (params.actorRole !== 'owner') {
      throw new Error('Only the Event Owner can update event settings.');
    }
    const now = nowISO();
    const record: EventSettings = {
      eventId: params.eventId,
      aiWordingEnabled: params.aiWordingEnabled,
      showDonorAmountsToViewers: params.showDonorAmountsToViewers,
      defaultAcknowledgementPrefix: params.defaultAcknowledgementPrefix.trim(),
      updatedByUid: params.actor.uid,
      updatedAt: now,
    };

    const conn = getFirebaseConnection();
    if (!conn.configured || !conn.db) {
      const ds = loadLocal();
      const idx = ds.settings.findIndex((s) => s.eventId === params.eventId);
      if (idx >= 0) ds.settings[idx] = record;
      else ds.settings.push(record);
      saveLocal(ds);
      return;
    }

    await setDoc(doc(conn.db, 'settings', params.eventId), record);
  },

  async createSupportTicket(params: {
    actor: UserProfile;
    eventTitle: string;
    subject: string;
    message: string;
  }): Promise<void> {
    if (params.subject.trim().length < 3 || params.message.trim().length < 5) {
      throw new Error('Enter both subject and message.');
    }
    const now = nowISO();
    const id = generateRandomId('tkt');
    const ticket: SupportTicket = {
      id,
      createdByUid: params.actor.uid,
      eventTitle: params.eventTitle.trim() || 'General Event Inquiry',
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
      throw new Error('Only Platform Administrators can resolve support tickets.');
    }
    const now = nowISO();
    const audId = generateRandomId('aud');
    const audit: AuditLogEntry = {
      id: audId,
      actorUid: params.actor.uid,
      actorName: params.actor.fullName,
      eventId: null,
      action: `TICKET_${params.status.toUpperCase()}`,
      targetId: params.ticket.id,
      details: params.resolutionNote.trim() || 'Resolved by support',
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
