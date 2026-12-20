import { sumPesewas } from '@ghana-apps/core';
import {
  AttendanceRecord,
  ClassMembership,
  FeePaymentRecord,
  FeeSchedule,
  ParentStudentLink,
  SchoolLinkRole,
  StudentRecord,
  TermResultRecord
} from '../types';

export interface StudentFeeSummary {
  studentId: string;
  totalExpectedPesewas: number;
  totalPaidPesewas: number;
  balancePesewas: number;
  status: 'cleared' | 'part_paid' | 'owing' | 'no_bills';
}

export function computeStudentFeeLedger(
  studentId: string,
  fees: FeeSchedule[],
  payments: FeePaymentRecord[]
): StudentFeeSummary {
  const expectedList = fees.filter((f) => f.studentId === studentId && f.expectedPesewas > 0).map((f) => f.expectedPesewas);
  const paidList = payments.filter((p) => p.studentId === studentId && p.amountPesewas > 0).map((p) => p.amountPesewas);

  const totalExpectedPesewas = sumPesewas(expectedList);
  const totalPaidPesewas = sumPesewas(paidList);
  const balancePesewas = Math.max(0, totalExpectedPesewas - totalPaidPesewas);

  let status: StudentFeeSummary['status'] = 'no_bills';
  if (totalExpectedPesewas > 0) {
    if (balancePesewas === 0) status = 'cleared';
    else if (totalPaidPesewas > 0) status = 'part_paid';
    else status = 'owing';
  }

  return { studentId, totalExpectedPesewas, totalPaidPesewas, balancePesewas, status };
}

export interface AttendanceSummary {
  totalDays: number;
  presentOrLateDays: number;
  absentDays: number;
  excusedDays: number;
  ratePercent: number;
}

export function computeAttendanceSummary(records: AttendanceRecord[], studentId?: string): AttendanceSummary {
  const scoped = studentId ? records.filter((r) => r.studentId === studentId) : records;
  const totalDays = scoped.length;
  if (totalDays === 0) {
    return { totalDays: 0, presentOrLateDays: 0, absentDays: 0, excusedDays: 0, ratePercent: 100 };
  }
  const presentOrLateDays = scoped.filter((r) => r.status === 'present' || r.status === 'late').length;
  const absentDays = scoped.filter((r) => r.status === 'absent').length;
  const excusedDays = scoped.filter((r) => r.status === 'excused').length;
  const ratePercent = Math.round((presentOrLateDays / totalDays) * 100);
  return { totalDays, presentOrLateDays, absentDays, excusedDays, ratePercent };
}

export function computeGesGrade(classScore: number, examScore: number): {
  totalScore: number;
  grade: string;
  remark: string;
} {
  if (!Number.isInteger(classScore) || classScore < 0 || classScore > 30) {
    throw new Error('Continuous assessment (class score) must be an integer from 0 to 30.');
  }
  if (!Number.isInteger(examScore) || examScore < 0 || examScore > 70) {
    throw new Error('Exam score must be an integer from 0 to 70.');
  }
  const totalScore = classScore + examScore;
  if (totalScore >= 80) return { totalScore, grade: '1 (A)', remark: 'Highest' };
  if (totalScore >= 70) return { totalScore, grade: '2 (B+)', remark: 'Higher' };
  if (totalScore >= 60) return { totalScore, grade: '3 (B)', remark: 'High' };
  if (totalScore >= 50) return { totalScore, grade: '4 (C)', remark: 'Credit' };
  if (totalScore >= 40) return { totalScore, grade: '5 (D)', remark: 'Pass' };
  return { totalScore, grade: '9 (F)', remark: 'Needs Support' };
}

export function computeTermAverage(results: TermResultRecord[], studentId: string): number | null {
  const list = results.filter((r) => r.studentId === studentId);
  if (list.length === 0) return null;
  const total = list.reduce((acc, r) => acc + r.totalScore, 0);
  return Math.round(total / list.length);
}

/**
 * Enforces Act 843 three-tier isolation in client queries & views (mirrored strictly by firestore.rules):
 * School -> Class (teachers see assigned classes only) -> Parent-Student Link / Own Student UID.
 */
export function filterStudentsForRole(params: {
  role: SchoolLinkRole;
  uid: string;
  schoolId: string;
  students: StudentRecord[];
  classMemberships: ClassMembership[];
  parentLinks: ParentStudentLink[];
}): StudentRecord[] {
  const inSchool = params.students.filter((s) => s.schoolId === params.schoolId);
  if (params.role === 'school_admin') return inSchool;
  if (params.role === 'platform_admin') return []; // Platform admin does not inspect child PII unnecessarily
  if (params.role === 'teacher') {
    const allowedClassIds = new Set(
      params.classMemberships
        .filter((m) => m.schoolId === params.schoolId && m.uid === params.uid && m.memberRole === 'teacher')
        .map((m) => m.classId)
    );
    return inSchool.filter((s) => allowedClassIds.has(s.classId));
  }
  if (params.role === 'parent') {
    const linkedStudentIds = new Set(
      params.parentLinks
        .filter((l) => l.schoolId === params.schoolId && l.parentUid === params.uid)
        .map((l) => l.studentId)
    );
    return inSchool.filter((s) => linkedStudentIds.has(s.id));
  }
  // student
  return inSchool.filter((s) => s.userUid === params.uid);
}
