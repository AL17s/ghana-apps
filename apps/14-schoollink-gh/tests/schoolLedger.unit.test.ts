import { describe, expect, it } from 'vitest';
import {
  computeAttendanceSummary,
  computeGesGrade,
  computeStudentFeeLedger,
  filterStudentsForRole
} from '../src/domain/schoolLedger';
import { SEED_ATTENDANCE, SEED_CLASS_MEMBERSHIPS, SEED_FEES, SEED_PARENT_LINKS, SEED_PAYMENTS, SEED_STUDENTS } from '../src/data/seedData';

describe('SchoolLink GH — Deterministic Fee Ledger, Attendance, Grading & Act 843 Isolation', () => {
  it('computes exact derived student fee balances without trusting stored balances', () => {
    const kwadwoLedger = computeStudentFeeLedger('std-kwadwo', SEED_FEES, SEED_PAYMENTS);
    expect(kwadwoLedger.totalExpectedPesewas).toBe(85_000);
    expect(kwadwoLedger.totalPaidPesewas).toBe(50_000);
    expect(kwadwoLedger.balancePesewas).toBe(35_000);
    expect(kwadwoLedger.status).toBe('part_paid');
  });

  it('computes GES total score and validates integer CA (0-30) and Exam (0-70) ranges', () => {
    expect(computeGesGrade(26, 58)).toEqual({ totalScore: 84, grade: '1 (A)', remark: 'Highest' });
    expect(() => computeGesGrade(35, 50)).toThrow(/0 to 30/);
    expect(() => computeGesGrade(20, 75)).toThrow(/0 to 70/);
  });

  it('enforces Act 843 school -> class -> parent-student visibility isolation', () => {
    const teacherVisible = filterStudentsForRole({
      role: 'teacher',
      uid: 'tch-mr-mensah',
      schoolId: 'sch-osu-presby',
      students: SEED_STUDENTS,
      classMemberships: SEED_CLASS_MEMBERSHIPS,
      parentLinks: SEED_PARENT_LINKS
    });
    expect(teacherVisible.map((s) => s.id)).toEqual(['std-kwadwo', 'std-afia']); // Excludes JHS 1B student

    const parentVisible = filterStudentsForRole({
      role: 'parent',
      uid: 'par-maame-efua',
      schoolId: 'sch-osu-presby',
      students: SEED_STUDENTS,
      classMemberships: SEED_CLASS_MEMBERSHIPS,
      parentLinks: SEED_PARENT_LINKS
    });
    expect(parentVisible.map((s) => s.id)).toEqual(['std-kwadwo']); // Strictly linked child only
  });

  it('computes attendance rate deterministically', () => {
    const summary = computeAttendanceSummary(SEED_ATTENDANCE, 'std-kwadwo');
    expect(summary.totalDays).toBe(2);
    expect(summary.ratePercent).toBe(100);
  });
});
