import { generateRandomId, nowISO, todayAccraDate } from '@ghana-apps/core';
import { collection, doc, getDoc, getDocs, limit, query, setDoc, updateDoc, where } from 'firebase/firestore';
import {
  SEED_ANNOUNCEMENTS,
  SEED_ASSIGNMENTS,
  SEED_ATTENDANCE,
  SEED_AUDIT_LOGS,
  SEED_CLASSES,
  SEED_CLASS_MEMBERSHIPS,
  SEED_FEES,
  SEED_PARENTS,
  SEED_PARENT_LINKS,
  SEED_PAYMENTS,
  SEED_RESULTS,
  SEED_SCHOOLS,
  SEED_SCHOOL_MEMBERS,
  SEED_STUDENTS,
  SEED_TEACHERS,
  SEED_TIMETABLE,
  SEED_USERS
} from '../data/seedData';
import { computeGesGrade, filterStudentsForRole } from '../domain/schoolLedger';
import {
  AnnouncementItem,
  AssignmentItem,
  AttendanceRecord,
  AttendanceStatus,
  ClassMembership,
  FeePaymentRecord,
  FeeSchedule,
  ParentRecord,
  ParentStudentLink,
  SchoolAuditLog,
  SchoolClass,
  SchoolLinkRole,
  SchoolMember,
  SchoolRecord,
  StudentRecord,
  TeacherRecord,
  TermResultRecord,
  TimetableSlot,
  UserProfile
} from '../types';
import { getFirebaseBundle } from './firebaseClient';

export interface SchoolSnapshot {
  dataMode: 'firebase' | 'local-demo';
  currentUser: UserProfile;
  schools: SchoolRecord[];
  schoolMembers: SchoolMember[];
  classes: SchoolClass[];
  classMemberships: ClassMembership[];
  teachers: TeacherRecord[];
  parents: ParentRecord[];
  parentLinks: ParentStudentLink[];
  visibleStudents: StudentRecord[];
  attendance: AttendanceRecord[];
  fees: FeeSchedule[];
  payments: FeePaymentRecord[];
  results: TermResultRecord[];
  assignments: AssignmentItem[];
  announcements: AnnouncementItem[];
  timetable: TimetableSlot[];
  auditLogs: SchoolAuditLog[];
}

const STORAGE_KEY = 'schoollink_gh_demo_state_v1';
const ROLE_UID: Record<SchoolLinkRole, string> = {
  school_admin: 'sadmin-mrs-quaye',
  teacher: 'tch-mr-mensah',
  parent: 'par-maame-efua',
  student: 'stu-kwadwo-01',
  platform_admin: 'plat-admin-01'
};

interface LocalState {
  activeRole: SchoolLinkRole;
  schools: SchoolRecord[];
  schoolMembers: SchoolMember[];
  classes: SchoolClass[];
  classMemberships: ClassMembership[];
  students: StudentRecord[];
  parentLinks: ParentStudentLink[];
  attendance: AttendanceRecord[];
  fees: FeeSchedule[];
  payments: FeePaymentRecord[];
  results: TermResultRecord[];
  assignments: AssignmentItem[];
  announcements: AnnouncementItem[];
  auditLogs: SchoolAuditLog[];
}

function loadLocal(): LocalState {
  if (typeof window !== 'undefined') {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        return JSON.parse(raw) as LocalState;
      } catch {
        // reset invalid state
      }
    }
  }
  return {
    activeRole: 'school_admin',
    schools: structuredClone(SEED_SCHOOLS),
    schoolMembers: structuredClone(SEED_SCHOOL_MEMBERS),
    classes: structuredClone(SEED_CLASSES),
    classMemberships: structuredClone(SEED_CLASS_MEMBERSHIPS),
    students: structuredClone(SEED_STUDENTS),
    parentLinks: structuredClone(SEED_PARENT_LINKS),
    attendance: structuredClone(SEED_ATTENDANCE),
    fees: structuredClone(SEED_FEES),
    payments: structuredClone(SEED_PAYMENTS),
    results: structuredClone(SEED_RESULTS),
    assignments: structuredClone(SEED_ASSIGNMENTS),
    announcements: structuredClone(SEED_ANNOUNCEMENTS),
    auditLogs: structuredClone(SEED_AUDIT_LOGS)
  };
}

function saveLocal(s: LocalState): void {
  if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

export const schoolService = {
  async loadSnapshot(preferredRole?: SchoolLinkRole): Promise<SchoolSnapshot> {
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
            displayName: bundle.auth.currentUser.displayName || 'School Parent',
            role: 'parent',
            schoolId: 'sch-osu-presby',
            createdAt: now,
            updatedAt: now
          };
      if (!userSnap.exists()) await setDoc(doc(bundle.db, 'users', uid), currentUser);

      const sid = currentUser.schoolId;
      const [schSnap, clsSnap, annSnap, asgSnap] = await Promise.all([
        getDocs(query(collection(bundle.db, 'schools'), limit(20))),
        getDocs(query(collection(bundle.db, 'classes'), where('schoolId', '==', sid), limit(50))),
        getDocs(query(collection(bundle.db, 'announcements'), where('schoolId', '==', sid), limit(30))),
        getDocs(query(collection(bundle.db, 'assignments'), where('schoolId', '==', sid), limit(50)))
      ]);

      return {
        dataMode: 'firebase',
        currentUser,
        schools: schSnap.docs.map((d) => d.data() as SchoolRecord),
        schoolMembers: SEED_SCHOOL_MEMBERS,
        classes: clsSnap.docs.map((d) => d.data() as SchoolClass),
        classMemberships: SEED_CLASS_MEMBERSHIPS,
        teachers: SEED_TEACHERS,
        parents: SEED_PARENTS,
        parentLinks: SEED_PARENT_LINKS,
        visibleStudents: [],
        attendance: [],
        fees: [],
        payments: [],
        results: [],
        assignments: asgSnap.docs.map((d) => d.data() as AssignmentItem),
        announcements: annSnap.docs.map((d) => d.data() as AnnouncementItem),
        timetable: SEED_TIMETABLE,
        auditLogs: []
      };
    }

    const s = loadLocal();
    if (preferredRole && preferredRole !== s.activeRole) {
      s.activeRole = preferredRole;
      saveLocal(s);
    }
    const currentUser = SEED_USERS[ROLE_UID[s.activeRole]];
    const visibleStudents = filterStudentsForRole({
      role: currentUser.role,
      uid: currentUser.uid,
      schoolId: currentUser.schoolId,
      students: s.students,
      classMemberships: s.classMemberships,
      parentLinks: s.parentLinks
    });
    const visibleStudentIds = new Set(visibleStudents.map((st) => st.id));
    const visibleClassIds = new Set(
      currentUser.role === 'school_admin'
        ? s.classes.map((c) => c.id)
        : currentUser.role === 'teacher'
          ? s.classMemberships.filter((m) => m.uid === currentUser.uid).map((m) => m.classId)
          : visibleStudents.map((st) => st.classId)
    );

    return {
      dataMode: 'local-demo',
      currentUser,
      schools: s.schools,
      schoolMembers: currentUser.role === 'school_admin' || currentUser.role === 'platform_admin' ? s.schoolMembers : [],
      classes: s.classes.filter((c) => c.schoolId === currentUser.schoolId),
      classMemberships: s.classMemberships,
      teachers: SEED_TEACHERS,
      parents: currentUser.role === 'school_admin' ? SEED_PARENTS : [],
      parentLinks: currentUser.role === 'school_admin' ? s.parentLinks : s.parentLinks.filter((l) => l.parentUid === currentUser.uid),
      visibleStudents,
      attendance: s.attendance.filter((a) => visibleStudentIds.has(a.studentId)),
      fees: s.fees.filter((f) => visibleStudentIds.has(f.studentId)),
      payments: s.payments.filter((p) => visibleStudentIds.has(p.studentId)),
      results: s.results.filter((r) => visibleStudentIds.has(r.studentId)),
      assignments: s.assignments.filter((a) => visibleClassIds.has(a.classId)),
      announcements: currentUser.role === 'platform_admin' ? [] : s.announcements.filter((a) => a.schoolId === currentUser.schoolId),
      timetable: SEED_TIMETABLE.filter((t) => visibleClassIds.has(t.classId)),
      auditLogs: currentUser.role === 'school_admin' || currentUser.role === 'platform_admin' ? s.auditLogs : []
    };
  },

  async createClass(input: {
    schoolId: string;
    name: string;
    academicYear: string;
    teacherUid: string;
    teacherName: string;
    actorUid: string;
  }): Promise<SchoolClass> {
    const now = nowISO();
    const cls: SchoolClass = {
      id: generateRandomId('cls'),
      schoolId: input.schoolId,
      name: input.name.trim(),
      academicYear: input.academicYear.trim(),
      teacherUid: input.teacherUid,
      teacherName: input.teacherName.trim()
    };
    const membership: ClassMembership = {
      id: `${cls.id}_${input.teacherUid}`,
      schoolId: input.schoolId,
      classId: cls.id,
      uid: input.teacherUid,
      memberRole: 'teacher'
    };
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await setDoc(doc(bundle.db, 'classes', cls.id), cls);
      await setDoc(doc(bundle.db, 'class_memberships', membership.id), membership);
      return cls;
    }
    const s = loadLocal();
    s.classes.push(cls);
    s.classMemberships.push(membership);
    s.auditLogs.unshift({
      id: generateRandomId('aud'),
      schoolId: input.schoolId,
      actorUid: input.actorUid,
      action: 'CREATE_CLASS',
      targetCollection: 'classes',
      targetId: cls.id,
      reason: `Created class ${cls.name} assigned to ${cls.teacherName}`,
      createdAt: now
    });
    saveLocal(s);
    return cls;
  },

  async markAttendance(input: {
    schoolId: string;
    student: StudentRecord;
    date: string;
    status: AttendanceStatus;
    markedByUid: string;
  }): Promise<AttendanceRecord> {
    const id = `${input.student.classId}_${input.student.id}_${input.date}`;
    const record: AttendanceRecord = {
      id,
      schoolId: input.schoolId,
      classId: input.student.classId,
      studentId: input.student.id,
      studentName: input.student.fullName,
      date: input.date || todayAccraDate(),
      status: input.status,
      markedByUid: input.markedByUid,
      updatedAt: nowISO()
    };
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await setDoc(doc(bundle.db, 'attendance', id), record);
      return record;
    }
    const s = loadLocal();
    s.attendance = [record, ...s.attendance.filter((a) => a.id !== id)];
    saveLocal(s);
    return record;
  },

  async createFeeSchedule(input: {
    schoolId: string;
    student: StudentRecord;
    termLabel: string;
    label: string;
    expectedPesewas: number;
    actorUid: string;
  }): Promise<FeeSchedule> {
    if (!Number.isInteger(input.expectedPesewas) || input.expectedPesewas <= 0) {
      throw new Error('Expected fee amount must be greater than GHS 0.00.');
    }
    const now = nowISO();
    const fee: FeeSchedule = {
      id: generateRandomId('fee'),
      schoolId: input.schoolId,
      studentId: input.student.id,
      classId: input.student.classId,
      termLabel: input.termLabel,
      label: input.label.trim(),
      expectedPesewas: input.expectedPesewas,
      createdAt: now
    };
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await setDoc(doc(bundle.db, 'fees', fee.id), fee);
      return fee;
    }
    const s = loadLocal();
    s.fees.unshift(fee);
    s.auditLogs.unshift({
      id: generateRandomId('aud'),
      schoolId: input.schoolId,
      actorUid: input.actorUid,
      action: 'CREATE_FEE_SCHEDULE',
      targetCollection: 'fees',
      targetId: fee.id,
      reason: `${fee.label} (${fee.expectedPesewas} pesewas) for ${input.student.fullName}`,
      createdAt: now
    });
    saveLocal(s);
    return fee;
  },

  async recordPaymentReceipt(input: {
    schoolId: string;
    fee: FeeSchedule;
    amountPesewas: number;
    method: FeePaymentRecord['method'];
    receiptRef: string;
    recordedByUid: string;
  }): Promise<FeePaymentRecord> {
    if (!Number.isInteger(input.amountPesewas) || input.amountPesewas <= 0) {
      throw new Error('Receipt amount must be positive integer pesewas.');
    }
    const ref = input.receiptRef.trim();
    if (ref.length < 3) throw new Error('Enter the official bursar/MoMo receipt reference.');
    const now = nowISO();
    const pay: FeePaymentRecord = {
      id: generateRandomId('pay'),
      schoolId: input.schoolId,
      studentId: input.fee.studentId,
      feeId: input.fee.id,
      amountPesewas: input.amountPesewas,
      method: input.method,
      receiptRef: ref,
      recordedByUid: input.recordedByUid,
      recordedAt: now
    };
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await setDoc(doc(bundle.db, 'payments', pay.id), pay);
      return pay;
    }
    const s = loadLocal();
    s.payments.unshift(pay);
    s.auditLogs.unshift({
      id: generateRandomId('aud'),
      schoolId: input.schoolId,
      actorUid: input.recordedByUid,
      action: 'RECORD_PAYMENT_RECEIPT',
      targetCollection: 'payments',
      targetId: pay.id,
      reason: `Receipt ${ref} recorded (${input.amountPesewas} pesewas)`,
      createdAt: now
    });
    saveLocal(s);
    return pay;
  },

  async publishResult(input: {
    schoolId: string;
    student: StudentRecord;
    subject: string;
    termLabel: string;
    classScore: number;
    examScore: number;
    teacherUid: string;
  }): Promise<TermResultRecord> {
    const computed = computeGesGrade(input.classScore, input.examScore);
    const res: TermResultRecord = {
      id: `${input.student.id}_${input.subject.replace(/\s+/g, '_').toLowerCase()}_${input.termLabel.replace(/[^a-zA-Z0-9]/g, '')}`,
      schoolId: input.schoolId,
      studentId: input.student.id,
      classId: input.student.classId,
      subject: input.subject.trim(),
      termLabel: input.termLabel,
      classScore: input.classScore,
      examScore: input.examScore,
      totalScore: computed.totalScore,
      grade: computed.grade,
      remark: computed.remark,
      teacherUid: input.teacherUid,
      publishedAt: nowISO()
    };
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await setDoc(doc(bundle.db, 'results', res.id), res);
      return res;
    }
    const s = loadLocal();
    s.results = [res, ...s.results.filter((r) => r.id !== res.id)];
    saveLocal(s);
    return res;
  },

  async createAssignment(input: {
    schoolId: string;
    classId: string;
    subject: string;
    title: string;
    instructions: string;
    dueDate: string;
    teacherUid: string;
  }): Promise<AssignmentItem> {
    const item: AssignmentItem = {
      id: generateRandomId('asg'),
      schoolId: input.schoolId,
      classId: input.classId,
      subject: input.subject.trim(),
      title: input.title.trim(),
      instructions: input.instructions.trim(),
      dueDate: input.dueDate,
      teacherUid: input.teacherUid,
      createdAt: nowISO()
    };
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await setDoc(doc(bundle.db, 'assignments', item.id), item);
      return item;
    }
    const s = loadLocal();
    s.assignments.unshift(item);
    saveLocal(s);
    return item;
  },

  async postAnnouncement(input: {
    schoolId: string;
    title: string;
    body: string;
    authorUid: string;
  }): Promise<AnnouncementItem> {
    const ann: AnnouncementItem = {
      id: generateRandomId('ann'),
      schoolId: input.schoolId,
      title: input.title.trim(),
      body: input.body.trim(),
      authorUid: input.authorUid,
      createdAt: nowISO()
    };
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await setDoc(doc(bundle.db, 'announcements', ann.id), ann);
      return ann;
    }
    const s = loadLocal();
    s.announcements.unshift(ann);
    saveLocal(s);
    return ann;
  },

  async updateSchoolTerm(schoolId: string, termLabel: string, actorUid: string): Promise<void> {
    const now = nowISO();
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await updateDoc(doc(bundle.db, 'schools', schoolId), { termLabel: termLabel.trim(), updatedAt: now });
      return;
    }
    const s = loadLocal();
    const sch = s.schools.find((x) => x.id === schoolId);
    if (sch) {
      sch.termLabel = termLabel.trim();
      sch.updatedAt = now;
    }
    s.auditLogs.unshift({
      id: generateRandomId('aud'),
      schoolId,
      actorUid,
      action: 'UPDATE_TERM_LABEL',
      targetCollection: 'schools',
      targetId: schoolId,
      reason: `Updated active GES term to ${termLabel.trim()}`,
      createdAt: now
    });
    saveLocal(s);
  }
};
