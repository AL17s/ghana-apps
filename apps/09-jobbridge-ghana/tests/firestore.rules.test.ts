import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  RulesTestEnvironment,
  assertFails,
  assertSucceeds,
  initializeTestEnvironment
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'demo-jobbridge-ghana';
let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  const rulesPath = resolve(__dirname, '../firestore.rules');
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      host: '127.0.0.1',
      port: 8092,
      rules: readFileSync(rulesPath, 'utf8')
    }
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

afterAll(async () => {
  await testEnv?.cleanup();
});

describe('JobBridge Ghana — Firestore Security Rules', () => {
  it('enforces strict privacy on cv_records/{candidateUid} — blocking employers, other candidates, and even admins', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'users', 'cand-1'), {
        uid: 'cand-1',
        email: 'akosua@example.com.gh',
        displayName: 'Akosua Mensah',
        role: 'candidate',
        location: 'Accra',
        createdAt: '2026-11-01T10:00:00.000Z',
        updatedAt: '2026-11-01T10:00:00.000Z'
      });
      await setDoc(doc(db, 'users', 'admin-1'), {
        uid: 'admin-1',
        email: 'admin@jobbridge.org.gh',
        displayName: 'Kofi Admin',
        role: 'administrator',
        location: 'Accra',
        createdAt: '2026-11-01T10:00:00.000Z',
        updatedAt: '2026-11-01T10:00:00.000Z'
      });
      await setDoc(doc(db, 'cv_records', 'cand-1'), {
        candidateUid: 'cand-1',
        rawCvText: 'Private CV workspace text for Akosua Mensah.',
        extractedSkills: ['ICUMS Logistics'],
        targetRole: 'Operations Analyst',
        updatedAt: '2026-11-01T10:00:00.000Z'
      });
    });

    const candDb = testEnv.authenticatedContext('cand-1').firestore();
    const otherDb = testEnv.authenticatedContext('emp-1').firestore();
    const adminDb = testEnv.authenticatedContext('admin-1').firestore();

    await assertSucceeds(getDoc(doc(candDb, 'cv_records', 'cand-1')));
    await assertFails(getDoc(doc(otherDb, 'cv_records', 'cand-1')));
    await assertFails(getDoc(doc(adminDb, 'cv_records', 'cand-1')));
  });

  it('blocks privilege escalation on users/{uid} to moderator or administrator', async () => {
    const attackerDb = testEnv.authenticatedContext('user-attacker').firestore();
    await assertFails(
      setDoc(doc(attackerDb, 'users', 'user-attacker'), {
        uid: 'user-attacker',
        email: 'attacker@example.com.gh',
        displayName: 'Attacker',
        role: 'administrator',
        location: 'Accra',
        createdAt: '2026-11-01T10:00:00.000Z',
        updatedAt: '2026-11-01T10:00:00.000Z'
      })
    );

    await assertSucceeds(
      setDoc(doc(attackerDb, 'users', 'user-attacker'), {
        uid: 'user-attacker',
        email: 'attacker@example.com.gh',
        displayName: 'Honest Candidate',
        role: 'candidate',
        location: 'Kumasi',
        createdAt: '2026-11-01T10:00:00.000Z',
        updatedAt: '2026-11-01T10:00:00.000Z'
      })
    );
  });

  it('blocks unverified employers from publishing live jobs or self-verifying, while allowing verified employers', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'users', 'emp-pending'), {
        uid: 'emp-pending',
        email: 'hr@pending.com.gh',
        displayName: 'Pending HR',
        role: 'employer',
        location: 'Accra',
        createdAt: '2026-11-01T10:00:00.000Z',
        updatedAt: '2026-11-01T10:00:00.000Z'
      });
      await setDoc(doc(db, 'employers', 'co-pending'), {
        id: 'co-pending',
        ownerUid: 'emp-pending',
        companyName: 'Spintex Pending Ltd',
        registrationNumber: 'BN112233',
        industry: 'Retail',
        city: 'Accra',
        hrEmail: 'hr@pending.com.gh',
        hrPhone: '0244112233',
        verificationStatus: 'pending',
        updatedAt: '2026-11-01T10:00:00.000Z'
      });
      await setDoc(doc(db, 'users', 'mod-1'), {
        uid: 'mod-1',
        email: 'mod@jobbridge.org.gh',
        displayName: 'Efua Mod',
        role: 'moderator',
        location: 'Accra',
        createdAt: '2026-11-01T10:00:00.000Z',
        updatedAt: '2026-11-01T10:00:00.000Z'
      });
    });

    const empDb = testEnv.authenticatedContext('emp-pending').firestore();
    const modDb = testEnv.authenticatedContext('mod-1').firestore();

    // Employer cannot self-verify
    await assertFails(
      updateDoc(doc(empDb, 'employers', 'co-pending'), {
        verificationStatus: 'verified',
        updatedAt: '2026-11-02T10:00:00.000Z'
      })
    );

    // Unverified employer cannot publish a live job
    await assertFails(
      setDoc(doc(empDb, 'jobs', 'job-illegal-pub'), {
        id: 'job-illegal-pub',
        employerId: 'co-pending',
        employerName: 'Spintex Pending Ltd',
        employerVerified: true,
        postedByUid: 'emp-pending',
        title: 'Storekeeper',
        city: 'Accra',
        workMode: 'on-site',
        employmentType: 'full-time',
        salaryMinPesewas: 250_000,
        salaryMaxPesewas: 350_000,
        requiredSkills: ['Inventory'],
        description: 'Manage daily stock.',
        expiresAtDate: '2027-02-01',
        status: 'published',
        createdAt: '2026-11-02T10:00:00.000Z',
        updatedAt: '2026-11-02T10:00:00.000Z'
      })
    );

    // Moderator verifies employer -> employer can now publish job
    await assertSucceeds(
      updateDoc(doc(modDb, 'employers', 'co-pending'), {
        verificationStatus: 'verified',
        verifiedAt: '2026-11-02T11:00:00.000Z',
        updatedAt: '2026-11-02T11:00:00.000Z'
      })
    );

    await assertSucceeds(
      setDoc(doc(empDb, 'jobs', 'job-legal-pub'), {
        id: 'job-legal-pub',
        employerId: 'co-pending',
        employerName: 'Spintex Pending Ltd',
        employerVerified: true,
        postedByUid: 'emp-pending',
        title: 'Storekeeper',
        city: 'Accra',
        workMode: 'on-site',
        employmentType: 'full-time',
        salaryMinPesewas: 250_000,
        salaryMaxPesewas: 350_000,
        requiredSkills: ['Inventory'],
        description: 'Manage daily stock.',
        expiresAtDate: '2027-02-01',
        status: 'published',
        createdAt: '2026-11-02T11:05:00.000Z',
        updatedAt: '2026-11-02T11:05:00.000Z'
      })
    );
  });

  it('enforces cross-tenant isolation on applications and routes fraud_reports to human review only', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'employers', 'co-a'), {
        id: 'co-a',
        ownerUid: 'emp-a',
        companyName: 'Company A',
        registrationNumber: 'CS111',
        industry: 'Tech',
        city: 'Accra',
        hrEmail: 'hr@a.gh',
        hrPhone: '0244000001',
        verificationStatus: 'verified',
        updatedAt: '2026-11-01T10:00:00.000Z'
      });
      await setDoc(doc(db, 'employers', 'co-b'), {
        id: 'co-b',
        ownerUid: 'emp-b',
        companyName: 'Company B',
        registrationNumber: 'CS222',
        industry: 'Logistics',
        city: 'Tema',
        hrEmail: 'hr@b.gh',
        hrPhone: '0244000002',
        verificationStatus: 'verified',
        updatedAt: '2026-11-01T10:00:00.000Z'
      });
      await setDoc(doc(db, 'applications', 'cand-1_job-a'), {
        id: 'cand-1_job-a',
        jobId: 'job-a',
        jobTitle: 'Analyst',
        employerId: 'co-a',
        employerName: 'Company A',
        candidateUid: 'cand-1',
        candidateName: 'Akosua Mensah',
        coverNote: 'Strong experience.',
        matchedSkillsCount: 3,
        status: 'applied',
        history: [{ status: 'applied', at: '2026-11-01T10:00:00.000Z', byUid: 'cand-1' }],
        createdAt: '2026-11-01T10:00:00.000Z',
        updatedAt: '2026-11-01T10:00:00.000Z'
      });
    });

    const empBDb = testEnv.authenticatedContext('emp-b').firestore();
    const cand1Db = testEnv.authenticatedContext('cand-1').firestore();

    // Employer B cannot read Employer A's candidate application
    await assertFails(getDoc(doc(empBDb, 'applications', 'cand-1_job-a')));

    // Candidate can file a pending_review fraud report, but cannot pre-set status to action_taken
    await assertFails(
      setDoc(doc(cand1Db, 'fraud_reports', 'fr-bad'), {
        id: 'fr-bad',
        reporterUid: 'cand-1',
        employerId: 'co-b',
        employerName: 'Company B',
        reasonCategory: 'recruitment_fee_demand',
        details: 'Attempted to skip human review.',
        demandedFeePesewas: 10_000,
        status: 'action_taken',
        createdAt: '2026-11-02T10:00:00.000Z',
        updatedAt: '2026-11-02T10:00:00.000Z'
      })
    );

    await assertSucceeds(
      setDoc(doc(cand1Db, 'fraud_reports', 'fr-good'), {
        id: 'fr-good',
        reporterUid: 'cand-1',
        employerId: 'co-b',
        employerName: 'Company B',
        reasonCategory: 'recruitment_fee_demand',
        details: 'Caller demanded GHS 100 medical fee before interview.',
        demandedFeePesewas: 10_000,
        status: 'pending_review',
        createdAt: '2026-11-02T10:00:00.000Z',
        updatedAt: '2026-11-02T10:00:00.000Z'
      })
    );
  });
});
