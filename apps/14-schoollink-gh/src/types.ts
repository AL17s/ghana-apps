export type SchoolLinkRole =
  | 'school_admin'
  | 'teacher'
  | 'parent'
  | 'student'
  | 'platform_admin';

export interface SchoolRecord {
  id: string;
  name: string;
  district: string;
  region: string;
  termLabel: string;
  active: boolean;
  adminUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: SchoolLinkRole;
  schoolId: string;
  createdAt: string;
  updatedAt: string;
}

export interface SchoolMember {
  id: string;
  schoolId: string;
  uid: string;
  role: SchoolLinkRole;
  displayName: string;
  active: boolean;
  createdAt: string;
}

export interface TeacherRecord {
  id: string;
  schoolId: string;
  uid: string;
  fullName: string;
  subjects: string[];
}

export interface ParentRecord {
  id: string;
  schoolId: string;
  uid: string;
  fullName: string;
  phone: string;
}

export interface StudentRecord {
  id: string;
  schoolId: string;
  classId: string;
  fullName: string;
  studentCode: string;
  userUid?: string;
  guardianName: string;
  active: boolean;
  createdAt: string;
}

export interface ParentStudentLink {
  id: string;
  schoolId: string;
  parentUid: string;
  studentId: string;
  relationship: 'mother' | 'father' | 'guardian';
  createdAt: string;
}

export interface SchoolClass {
  id: string;
  schoolId: string;
  name: string;
  academicYear: string;
  teacherUid: string;
  teacherName: string;
}

export interface ClassMembership {
  id: string;
  schoolId: string;
  classId: string;
  uid: string;
  memberRole: 'teacher' | 'student';
  studentId?: string;
}

export type AttendanceStatus = 'present' | 'late' | 'absent' | 'excused';

export interface AttendanceRecord {
  id: string;
  schoolId: string;
  classId: string;
  studentId: string;
  studentName: string;
  date: string; // YYYY-MM-DD in Africa/Accra
  status: AttendanceStatus;
  markedByUid: string;
  updatedAt: string;
}

export interface FeeSchedule {
  id: string;
  schoolId: string;
  studentId: string;
  classId: string;
  termLabel: string;
  label: string;
  expectedPesewas: number;
  createdAt: string;
}

export interface FeePaymentRecord {
  id: string;
  schoolId: string;
  studentId: string;
  feeId: string;
  amountPesewas: number;
  method: 'cash' | 'momo_receipt' | 'bank_slip';
  receiptRef: string;
  recordedByUid: string;
  recordedAt: string;
}

export interface TermResultRecord {
  id: string;
  schoolId: string;
  studentId: string;
  classId: string;
  subject: string;
  termLabel: string;
  classScore: number; // 0-30
  examScore: number;  // 0-70
  totalScore: number; // 0-100
  grade: string;
  remark: string;
  teacherUid: string;
  publishedAt: string;
}

export interface AssignmentItem {
  id: string;
  schoolId: string;
  classId: string;
  subject: string;
  title: string;
  instructions: string;
  dueDate: string;
  teacherUid: string;
  createdAt: string;
}

export interface AnnouncementItem {
  id: string;
  schoolId: string;
  classId?: string;
  title: string;
  body: string;
  authorUid: string;
  createdAt: string;
}

export interface TimetableSlot {
  id: string;
  classId: string;
  day: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri';
  timeSlot: string;
  subject: string;
  teacherName: string;
}

export interface SchoolAuditLog {
  id: string;
  schoolId: string;
  actorUid: string;
  action: string;
  targetCollection: string;
  targetId: string;
  reason: string;
  createdAt: string;
}
