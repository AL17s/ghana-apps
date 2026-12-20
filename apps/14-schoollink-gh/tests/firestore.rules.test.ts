import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { RulesTestEnvironment, assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'demo-schoollink-gh';
let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { host: '127.0.0.1', port: 8097, rules: readFileSync(resolve(__dirname, '../firestore.rules'), 'utf8') }
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'schools', 'sch-a'), {
      id: 'sch-a',
      name: 'Osu Presby JHS',
      district: 'Korle Klottey',
      region: 'Greater Accra',
      termLabel: 'Term 1',
      active: true,
      adminUid: 'sadmin-a',
      createdAt: '2026-09-01T08:00:00.000Z',
      updatedAt: '2026-09-01T08:00:00.000Z'
    });
    await setDoc(doc(db, 'users', 'sadmin-a'), {
      uid: 'sadmin-a',
      email: 'admin@a.edu.gh',
      displayName: 'Admin A',
      role: 'school_admin',
      schoolId: 'sch-a',
      createdAt: '2026-09-01T08:00:00.000Z',
      updatedAt: '2026-09-01T08:00:00.000Z'
    });
    await setDoc(doc(db, 'school_members', 'sch-a_sadmin-a'), {
      id: 'sch-a_sadmin-a',
      schoolId: 'sch-a',
      uid: 'sadmin-a',
      role: 'school_admin',
      displayName: 'Admin A',
      active: true,
      createdAt: '2026-09-01T08:00:00.000Z'
    });
    await setDoc(doc(db, 'users', 'par-a'), {
      uid: 'par-a',
      email: 'parent@a.gh',
      displayName: 'Maame Efua',
      role: 'parent',
      schoolId: 'sch-a',
      createdAt: '2026-09-01T08:00:00.000Z',
      updatedAt: '2026-09-01T08:00:00.000Z'
    });
    await setDoc(doc(db, 'school_members', 'sch-a_par-a'), {
      id: 'sch-a_par-a',
      schoolId: 'sch-a',
      uid: 'par-a',
      role: 'parent',
      displayName: 'Maame Efua',
      active: true,
      createdAt: '2026-09-01T08:00:00.000Z'
    });
    await setDoc(doc(db, 'users', 'tch-a1'), {
      uid: 'tch-a1',
      email: 'tch1@a.edu.gh',
      displayName: 'Mr Mensah',
      role: 'teacher',
      schoolId: 'sch-a',
      createdAt: '2026-09-01T08:00:00.000Z',
      updatedAt: '2026-09-01T08:00:00.000Z'
    });
    await setDoc(doc(db, 'school_members', 'sch-a_tch-a1'), {
      id: 'sch-a_tch-a1',
      schoolId: 'sch-a',
      uid: 'tch-a1',
      role: 'teacher',
      displayName: 'Mr Mensah',
      active: true,
      createdAt: '2026-09-01T08:00:00.000Z'
    });
    await setDoc(doc(db, 'classes', 'cls-1'), {
      id: 'cls-1',
      schoolId: 'sch-a',
      name: 'JHS 2A',
      academicYear: '2026/2027',
      teacherUid: 'tch-a1',
      teacherName: 'Mr Mensah'
    });
    await setDoc(doc(db, 'class_memberships', 'cls-1_tch-a1'), {
      id: 'cls-1_tch-a1',
      schoolId: 'sch-a',
      classId: 'cls-1',
      uid: 'tch-a1',
      memberRole: 'teacher'
    });
    await setDoc(doc(db, 'students', 'std-own'), {
      id: 'std-own',
      schoolId: 'sch-a',
      classId: 'cls-1',
      fullName: 'Kwadwo Boateng',
      studentCode: 'OPJ-01',
      userUid: 'stu-own',
      guardianName: 'Maame Efua',
      active: true,
      createdAt: '2026-09-01T08:00:00.000Z'
    });
    await setDoc(doc(db, 'students', 'std-other'), {
      id: 'std-other',
      schoolId: 'sch-a',
      classId: 'cls-2',
      fullName: 'Other Child',
      studentCode: 'OPJ-02',
      userUid: 'stu-other',
      guardianName: 'Other Guardian',
      active: true,
      createdAt: '2026-09-01T08:00:00.000Z'
    });
    await setDoc(doc(db, 'parent_student_links', 'sch-a_par-a_std-own'), {
      id: 'sch-a_par-a_std-own',
      schoolId: 'sch-a',
      parentUid: 'par-a',
      studentId: 'std-own',
      relationship: 'mother',
      createdAt: '2026-09-01T08:00:00.000Z'
    });
    await setDoc(doc(db, 'results', 'res-own'), {
      id: 'res-own',
      schoolId: 'sch-a',
      studentId: 'std-own',
      classId: 'cls-1',
      subject: 'Mathematics',
      termLabel: 'Term 1',
      classScore: 25,
      examScore: 55,
      totalScore: 80,
      grade: '1 (A)',
      remark: 'Highest',
      teacherUid: 'tch-a1',
      publishedAt: '2026-11-28T10:00:00.000Z'
    });
    await setDoc(doc(db, 'results', 'res-other'), {
      id: 'res-other',
      schoolId: 'sch-a',
      studentId: 'std-other',
      classId: 'cls-2',
      subject: 'Mathematics',
      termLabel: 'Term 1',
      classScore: 20,
      examScore: 50,
      totalScore: 70,
      grade: '2 (B+)',
      remark: 'Higher',
      teacherUid: 'tch-b',
      publishedAt: '2026-11-28T10:00:00.000Z'
    });
  });
});

afterAll(async () => {
  await testEnv?.cleanup();
});

describe('SchoolLink GH — Firestore Security Rules (Act 843 Child Isolation)', () => {
  it('blocks unauthenticated reads of child records and parent reads of unlinked children', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    const parentDb = testEnv.authenticatedContext('par-a').firestore();

    await assertFails(getDoc(doc(anonDb, 'students', 'std-own')));
    await assertSucceeds(getDoc(doc(parentDb, 'students', 'std-own')));
    await assertSucceeds(getDoc(doc(parentDb, 'results', 'res-own')));
    // Unlinked child in same school MUST be blocked
    await assertFails(getDoc(doc(parentDb, 'students', 'std-other')));
    await assertFails(getDoc(doc(parentDb, 'results', 'res-other')));
  });

  it('blocks privilege escalation on users/{uid} to school_admin or platform_admin', async () => {
    const attackerDb = testEnv.authenticatedContext('u-escalate').firestore();
    await assertFails(
      setDoc(doc(attackerDb, 'users', 'u-escalate'), {
        uid: 'u-escalate',
        email: 'bad@example.com.gh',
        displayName: 'Fake Admin',
        role: 'school_admin',
        schoolId: 'sch-a',
        createdAt: '2026-11-01T10:00:00.000Z',
        updatedAt: '2026-11-01T10:00:00.000Z'
      })
    );
  });

  it('blocks parents from forging fee payment receipts while allowing school_admin', async () => {
    const parentDb = testEnv.authenticatedContext('par-a').firestore();
    const adminDb = testEnv.authenticatedContext('sadmin-a').firestore();

    await assertFails(
      setDoc(doc(parentDb, 'payments', 'pay-forged'), {
        id: 'pay-forged',
        schoolId: 'sch-a',
        studentId: 'std-own',
        feeId: 'fee-1',
        amountPesewas: 50_000,
        method: 'momo_receipt',
        receiptRef: 'FAKE-123',
        recordedByUid: 'par-a',
        recordedAt: '2026-12-05T10:00:00.000Z'
      })
    );

    await assertSucceeds(
      setDoc(doc(adminDb, 'payments', 'pay-real'), {
        id: 'pay-real',
        schoolId: 'sch-a',
        studentId: 'std-own',
        feeId: 'fee-1',
        amountPesewas: 50_000,
        method: 'momo_receipt',
        receiptRef: 'MTN-99812',
        recordedByUid: 'sadmin-a',
        recordedAt: '2026-12-05T10:00:00.000Z'
      })
    );
  });

  it('enforces class-level isolation for teachers on attendance and results', async () => {
    const teacherDb = testEnv.authenticatedContext('tch-a1').firestore();
    await assertSucceeds(
      setDoc(doc(teacherDb, 'results', 'res-own-sci'), {
        id: 'res-own-sci',
        schoolId: 'sch-a',
        studentId: 'std-own',
        classId: 'cls-1',
        subject: 'Integrated Science',
        termLabel: 'Term 1',
        classScore: 24,
        examScore: 52,
        totalScore: 76,
        grade: '2 (B+)',
        remark: 'Higher',
        teacherUid: 'tch-a1',
        publishedAt: '2026-12-05T10:00:00.000Z'
      })
    );
    // Teacher A1 does NOT teach cls-2
    await assertFails(
      setDoc(doc(teacherDb, 'results', 'res-cross-class'), {
        id: 'res-cross-class',
        schoolId: 'sch-a',
        studentId: 'std-other',
        classId: 'cls-2',
        subject: 'Integrated Science',
        termLabel: 'Term 1',
        classScore: 20,
        examScore: 45,
        totalScore: 65,
        grade: '3 (B)',
        remark: 'High',
        teacherUid: 'tch-a1',
        publishedAt: '2026-12-05T10:00:00.000Z'
      })
    );
  });
});
