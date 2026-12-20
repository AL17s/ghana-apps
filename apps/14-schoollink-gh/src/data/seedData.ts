import {
  AnnouncementItem,
  AssignmentItem,
  AttendanceRecord,
  ClassMembership,
  FeePaymentRecord,
  FeeSchedule,
  ParentRecord,
  ParentStudentLink,
  SchoolAuditLog,
  SchoolClass,
  SchoolMember,
  SchoolRecord,
  StudentRecord,
  TeacherRecord,
  TermResultRecord,
  TimetableSlot,
  UserProfile
} from '../types';

export const SEED_SCHOOLS: SchoolRecord[] = [
  {
    id: 'sch-osu-presby',
    name: 'Osu Presby Model Basic & JHS',
    district: 'Korle Klottey Municipal',
    region: 'Greater Accra',
    termLabel: '2026/2027 Term 1',
    active: true,
    adminUid: 'sadmin-mrs-quaye',
    createdAt: '2026-09-01T08:00:00.000Z',
    updatedAt: '2026-11-01T08:00:00.000Z'
  }
];

export const SEED_USERS: Record<string, UserProfile> = {
  'sadmin-mrs-quaye': {
    uid: 'sadmin-mrs-quaye',
    email: 'headteacher@osupresby.edu.gh',
    displayName: 'Mrs. Grace Quaye (Headteacher)',
    role: 'school_admin',
    schoolId: 'sch-osu-presby',
    createdAt: '2026-09-01T08:00:00.000Z',
    updatedAt: '2026-11-01T08:00:00.000Z'
  },
  'tch-mr-mensah': {
    uid: 'tch-mr-mensah',
    email: 'kmensah@osupresby.edu.gh',
    displayName: 'Mr. Kwame Mensah (JHS 2 Math/Science)',
    role: 'teacher',
    schoolId: 'sch-osu-presby',
    createdAt: '2026-09-01T08:00:00.000Z',
    updatedAt: '2026-11-01T08:00:00.000Z'
  },
  'par-maame-efua': {
    uid: 'par-maame-efua',
    email: 'maame.efua@example.com.gh',
    displayName: 'Maame Efua Boateng (Parent)',
    role: 'parent',
    schoolId: 'sch-osu-presby',
    createdAt: '2026-09-02T09:00:00.000Z',
    updatedAt: '2026-11-01T09:00:00.000Z'
  },
  'stu-kwadwo-01': {
    uid: 'stu-kwadwo-01',
    email: 'kwadwo.b@student.osupresby.edu.gh',
    displayName: 'Kwadwo Boateng (JHS 2 Student)',
    role: 'student',
    schoolId: 'sch-osu-presby',
    createdAt: '2026-09-02T09:00:00.000Z',
    updatedAt: '2026-11-01T09:00:00.000Z'
  },
  'plat-admin-01': {
    uid: 'plat-admin-01',
    email: 'support@schoollink.org.gh',
    displayName: 'Yaw Adjei (Platform Admin)',
    role: 'platform_admin',
    schoolId: 'sch-osu-presby',
    createdAt: '2026-09-01T08:00:00.000Z',
    updatedAt: '2026-11-01T08:00:00.000Z'
  }
};

export const SEED_SCHOOL_MEMBERS: SchoolMember[] = Object.values(SEED_USERS)
  .filter((u) => u.role !== 'platform_admin')
  .map((u) => ({
    id: `${u.schoolId}_${u.uid}`,
    schoolId: u.schoolId,
    uid: u.uid,
    role: u.role,
    displayName: u.displayName,
    active: true,
    createdAt: u.createdAt
  }));

export const SEED_TEACHERS: TeacherRecord[] = [
  {
    id: 't-mensah',
    schoolId: 'sch-osu-presby',
    uid: 'tch-mr-mensah',
    fullName: 'Mr. Kwame Mensah',
    subjects: ['Core Mathematics', 'Integrated Science']
  },
  {
    id: 't-abbey',
    schoolId: 'sch-osu-presby',
    uid: 'tch-ms-abbey',
    fullName: 'Ms. Naomi Abbey',
    subjects: ['English Language', 'Social Studies']
  }
];

export const SEED_PARENTS: ParentRecord[] = [
  {
    id: 'p-efua',
    schoolId: 'sch-osu-presby',
    uid: 'par-maame-efua',
    fullName: 'Maame Efua Boateng',
    phone: '0244556677'
  }
];

export const SEED_CLASSES: SchoolClass[] = [
  {
    id: 'cls-jhs2a',
    schoolId: 'sch-osu-presby',
    name: 'JHS 2A',
    academicYear: '2026/2027',
    teacherUid: 'tch-mr-mensah',
    teacherName: 'Mr. Kwame Mensah'
  },
  {
    id: 'cls-jhs1b',
    schoolId: 'sch-osu-presby',
    name: 'JHS 1B',
    academicYear: '2026/2027',
    teacherUid: 'tch-ms-abbey',
    teacherName: 'Ms. Naomi Abbey'
  }
];

export const SEED_STUDENTS: StudentRecord[] = [
  {
    id: 'std-kwadwo',
    schoolId: 'sch-osu-presby',
    classId: 'cls-jhs2a',
    fullName: 'Kwadwo Boateng',
    studentCode: 'OPJ-2026-014',
    userUid: 'stu-kwadwo-01',
    guardianName: 'Maame Efua Boateng',
    active: true,
    createdAt: '2026-09-02T09:00:00.000Z'
  },
  {
    id: 'std-afia',
    schoolId: 'sch-osu-presby',
    classId: 'cls-jhs2a',
    fullName: 'Afia Osei-Tutu',
    studentCode: 'OPJ-2026-019',
    userUid: 'stu-afia-02',
    guardianName: 'Mr. Kofi Osei-Tutu',
    active: true,
    createdAt: '2026-09-02T09:00:00.000Z'
  },
  {
    id: 'std-nii',
    schoolId: 'sch-osu-presby',
    classId: 'cls-jhs1b',
    fullName: 'Nii Lante Vanderpuye',
    studentCode: 'OPJ-2026-041',
    userUid: 'stu-nii-03',
    guardianName: 'Auntie Korkor',
    active: true,
    createdAt: '2026-09-02T09:00:00.000Z'
  }
];

export const SEED_PARENT_LINKS: ParentStudentLink[] = [
  {
    id: 'sch-osu-presby_par-maame-efua_std-kwadwo',
    schoolId: 'sch-osu-presby',
    parentUid: 'par-maame-efua',
    studentId: 'std-kwadwo',
    relationship: 'mother',
    createdAt: '2026-09-02T09:00:00.000Z'
  }
];

export const SEED_CLASS_MEMBERSHIPS: ClassMembership[] = [
  {
    id: 'cls-jhs2a_tch-mr-mensah',
    schoolId: 'sch-osu-presby',
    classId: 'cls-jhs2a',
    uid: 'tch-mr-mensah',
    memberRole: 'teacher'
  },
  {
    id: 'cls-jhs2a_stu-kwadwo-01',
    schoolId: 'sch-osu-presby',
    classId: 'cls-jhs2a',
    uid: 'stu-kwadwo-01',
    memberRole: 'student',
    studentId: 'std-kwadwo'
  }
];

export const SEED_ATTENDANCE: AttendanceRecord[] = [
  {
    id: 'cls-jhs2a_std-kwadwo_2026-12-03',
    schoolId: 'sch-osu-presby',
    classId: 'cls-jhs2a',
    studentId: 'std-kwadwo',
    studentName: 'Kwadwo Boateng',
    date: '2026-12-03',
    status: 'present',
    markedByUid: 'tch-mr-mensah',
    updatedAt: '2026-12-03T08:15:00.000Z'
  },
  {
    id: 'cls-jhs2a_std-kwadwo_2026-12-04',
    schoolId: 'sch-osu-presby',
    classId: 'cls-jhs2a',
    studentId: 'std-kwadwo',
    studentName: 'Kwadwo Boateng',
    date: '2026-12-04',
    status: 'present',
    markedByUid: 'tch-mr-mensah',
    updatedAt: '2026-12-04T08:10:00.000Z'
  },
  {
    id: 'cls-jhs2a_std-afia_2026-12-04',
    schoolId: 'sch-osu-presby',
    classId: 'cls-jhs2a',
    studentId: 'std-afia',
    studentName: 'Afia Osei-Tutu',
    date: '2026-12-04',
    status: 'late',
    markedByUid: 'tch-mr-mensah',
    updatedAt: '2026-12-04T08:25:00.000Z'
  }
];

export const SEED_FEES: FeeSchedule[] = [
  {
    id: 'fee-kwadwo-t1',
    schoolId: 'sch-osu-presby',
    studentId: 'std-kwadwo',
    classId: 'cls-jhs2a',
    termLabel: '2026/2027 Term 1',
    label: 'Tuition, ICT Lab & PTA Levy',
    expectedPesewas: 85_000, // GHS 850.00
    createdAt: '2026-09-05T09:00:00.000Z'
  },
  {
    id: 'fee-afia-t1',
    schoolId: 'sch-osu-presby',
    studentId: 'std-afia',
    classId: 'cls-jhs2a',
    termLabel: '2026/2027 Term 1',
    label: 'Tuition, ICT Lab & PTA Levy',
    expectedPesewas: 85_000,
    createdAt: '2026-09-05T09:00:00.000Z'
  }
];

export const SEED_PAYMENTS: FeePaymentRecord[] = [
  {
    id: 'pay-kwadwo-01',
    schoolId: 'sch-osu-presby',
    studentId: 'std-kwadwo',
    feeId: 'fee-kwadwo-t1',
    amountPesewas: 50_000, // GHS 500.00 paid, GHS 350.00 owing
    method: 'momo_receipt',
    receiptRef: 'MTN-REC-88412',
    recordedByUid: 'sadmin-mrs-quaye',
    recordedAt: '2026-10-03T11:20:00.000Z'
  }
];

export const SEED_RESULTS: TermResultRecord[] = [
  {
    id: 'res-kwadwo-math',
    schoolId: 'sch-osu-presby',
    studentId: 'std-kwadwo',
    classId: 'cls-jhs2a',
    subject: 'Core Mathematics',
    termLabel: '2026/2027 Term 1',
    classScore: 26,
    examScore: 58,
    totalScore: 84,
    grade: '1 (A)',
    remark: 'Highest',
    teacherUid: 'tch-mr-mensah',
    publishedAt: '2026-11-28T15:00:00.000Z'
  },
  {
    id: 'res-kwadwo-sci',
    schoolId: 'sch-osu-presby',
    studentId: 'std-kwadwo',
    classId: 'cls-jhs2a',
    subject: 'Integrated Science',
    termLabel: '2026/2027 Term 1',
    classScore: 24,
    examScore: 51,
    totalScore: 75,
    grade: '2 (B+)',
    remark: 'Higher',
    teacherUid: 'tch-mr-mensah',
    publishedAt: '2026-11-28T15:05:00.000Z'
  },
  {
    id: 'res-afia-math',
    schoolId: 'sch-osu-presby',
    studentId: 'std-afia',
    classId: 'cls-jhs2a',
    subject: 'Core Mathematics',
    termLabel: '2026/2027 Term 1',
    classScore: 22,
    examScore: 49,
    totalScore: 71,
    grade: '2 (B+)',
    remark: 'Higher',
    teacherUid: 'tch-mr-mensah',
    publishedAt: '2026-11-28T15:10:00.000Z'
  }
];

export const SEED_ASSIGNMENTS: AssignmentItem[] = [
  {
    id: 'asg-jhs2a-math1',
    schoolId: 'sch-osu-presby',
    classId: 'cls-jhs2a',
    subject: 'Core Mathematics',
    title: 'Linear Equations & Word Problems',
    instructions: 'Complete Exercise 4B questions 1–10 in your squared exercise book before assembly.',
    dueDate: '2026-12-10',
    teacherUid: 'tch-mr-mensah',
    createdAt: '2026-12-03T13:00:00.000Z'
  }
];

export const SEED_ANNOUNCEMENTS: AnnouncementItem[] = [
  {
    id: 'ann-pta-01',
    schoolId: 'sch-osu-presby',
    title: 'End-of-Term PTA Open Day & Bursar Desk',
    body: 'Parents are invited to inspect student workbooks on Friday 12 December 09:00–13:00 GMT. Fee receipts must be presented at the bursar desk for ledger updates (no in-app fee checkout in v1).',
    authorUid: 'sadmin-mrs-quaye',
    createdAt: '2026-12-02T10:00:00.000Z'
  }
];

export const SEED_TIMETABLE: TimetableSlot[] = [
  { id: 'tt-1', classId: 'cls-jhs2a', day: 'Mon', timeSlot: '08:00–09:15', subject: 'Core Mathematics', teacherName: 'Mr. Kwame Mensah' },
  { id: 'tt-2', classId: 'cls-jhs2a', day: 'Mon', timeSlot: '09:30–10:45', subject: 'Integrated Science', teacherName: 'Mr. Kwame Mensah' },
  { id: 'tt-3', classId: 'cls-jhs2a', day: 'Tue', timeSlot: '08:00–09:15', subject: 'English Language', teacherName: 'Ms. Naomi Abbey' },
  { id: 'tt-4', classId: 'cls-jhs2a', day: 'Wed', timeSlot: '10:45–12:00', subject: 'Ghanaian Language (Twi)', teacherName: 'Mrs. Grace Quaye' },
  { id: 'tt-5', classId: 'cls-jhs1b', day: 'Mon', timeSlot: '08:00–09:15', subject: 'Social Studies', teacherName: 'Ms. Naomi Abbey' }
];

export const SEED_AUDIT_LOGS: SchoolAuditLog[] = [
  {
    id: 'aud-sch-01',
    schoolId: 'sch-osu-presby',
    actorUid: 'sadmin-mrs-quaye',
    action: 'RECORD_PAYMENT_RECEIPT',
    targetCollection: 'payments',
    targetId: 'pay-kwadwo-01',
    reason: 'Recorded MoMo receipt MTN-REC-88412 (GHS 500.00) for Kwadwo Boateng.',
    createdAt: '2026-10-03T11:20:00.000Z'
  }
];
