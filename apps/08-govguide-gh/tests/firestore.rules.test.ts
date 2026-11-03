import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'demo-govguide-gh';
let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  const rules = readFileSync(resolve(__dirname, '../firestore.rules'), 'utf8');
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: '127.0.0.1',
      port: 8091,
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users', 'uid-citizen'), {
      uid: 'uid-citizen',
      displayName: 'Afua Pokuaa',
      email: 'afua@govguide.gh',
      role: 'citizen',
      city: 'Accra',
      createdAt: '2026-01-01T08:00:00Z',
    });
    await setDoc(doc(db, 'users', 'uid-editor'), {
      uid: 'uid-editor',
      displayName: 'Kwesi Editor',
      email: 'editor@govguide.gh',
      role: 'editor',
      city: 'Accra',
      createdAt: '2026-01-01T08:00:00Z',
    });
    await setDoc(doc(db, 'users', 'uid-reviewer'), {
      uid: 'uid-reviewer',
      displayName: 'Kweku Reviewer',
      email: 'reviewer@govguide.gh',
      role: 'content_reviewer',
      city: 'Accra',
      createdAt: '2026-01-01T08:00:00Z',
    });
    await setDoc(doc(db, 'services', 'svc-draft-unverified'), {
      id: 'svc-draft-unverified',
      title: 'Draft Guide',
      agencyName: 'GCAA',
      category: 'TRANSPORT',
      summary: 'Draft',
      requirements: ['not yet verified'],
      steps: ['not yet verified'],
      officialPortalUrl: 'https://gcaa.com.gh',
      sourceCitation: '',
      lastVerifiedDate: '',
      verificationStatus: 'NOT_YET_VERIFIED',
      isPublished: false,
      updatedAt: '2026-11-01T08:00:00Z',
    });
    await setDoc(doc(db, 'saved_checklists', 'uid-citizen_svc-passport'), {
      id: 'uid-citizen_svc-passport',
      uid: 'uid-citizen',
      serviceId: 'svc-passport',
      completedItems: ['Ghana Card'],
      updatedAt: '2026-11-01T08:00:00Z',
    });
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe('GovGuide GH — Firestore Security Rules', () => {
  it('blocks unauthenticated and ordinary citizen reads on unpublished unverified drafts', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    const citDb = testEnv.authenticatedContext('uid-citizen').firestore();

    await assertFails(getDoc(doc(anonDb, 'services', 'svc-draft-unverified')));
    await assertFails(getDoc(doc(citDb, 'services', 'svc-draft-unverified')));
  });

  it('blocks self-privilege escalation to content_reviewer or admin', async () => {
    const attDb = testEnv.authenticatedContext('uid-att').firestore();
    await assertFails(
      setDoc(doc(attDb, 'users', 'uid-att'), {
        uid: 'uid-att',
        displayName: 'Attacker',
        email: 'att@govguide.gh',
        role: 'content_reviewer',
        city: 'Accra',
        createdAt: '2026-11-03T10:00:00Z',
      }),
    );
  });

  it('blocks editors and reviewers from publishing unverified content, while allowing reviewer to publish verified guide', async () => {
    const editorDb = testEnv.authenticatedContext('uid-editor').firestore();
    const reviewerDb = testEnv.authenticatedContext('uid-reviewer').firestore();

    // Editor cannot publish even verified content
    await assertFails(
      setDoc(doc(editorDb, 'services', 'svc-editor-pub'), {
        id: 'svc-editor-pub',
        title: 'Passport',
        agencyName: 'MFA',
        category: 'TRAVEL',
        summary: 'Summary',
        requirements: ['Ghana Card'],
        steps: ['Apply online'],
        officialPortalUrl: 'https://passport.mfa.gov.gh',
        sourceCitation: 'MFA Schedule',
        lastVerifiedDate: '2026-10-15',
        verificationStatus: 'VERIFIED',
        isPublished: true,
        updatedAt: '2026-11-03T10:00:00Z',
      }),
    );

    // Reviewer CANNOT publish NOT_YET_VERIFIED content!
    await assertFails(
      setDoc(doc(reviewerDb, 'services', 'svc-rev-unverified'), {
        id: 'svc-rev-unverified',
        title: 'Unverified Guide',
        agencyName: 'MFA',
        category: 'TRAVEL',
        summary: 'Summary',
        requirements: ['not yet verified'],
        steps: ['not yet verified'],
        officialPortalUrl: 'https://passport.mfa.gov.gh',
        sourceCitation: '',
        lastVerifiedDate: '',
        verificationStatus: 'NOT_YET_VERIFIED',
        isPublished: true,
        updatedAt: '2026-11-03T10:00:00Z',
      }),
    );

    // Reviewer CAN publish VERIFIED content with citation + YYYY-MM-DD date
    await assertSucceeds(
      setDoc(doc(reviewerDb, 'services', 'svc-rev-verified'), {
        id: 'svc-rev-verified',
        title: 'Ghana Biometric Passport',
        agencyName: 'MFA',
        category: 'TRAVEL',
        summary: 'Verified passport guide',
        requirements: ['Valid Ghana Card'],
        steps: ['Apply at passport.mfa.gov.gh'],
        officialPortalUrl: 'https://passport.mfa.gov.gh',
        sourceCitation: 'MFA Parliamentary Approved Schedule',
        lastVerifiedDate: '2026-10-15',
        verificationStatus: 'VERIFIED',
        isPublished: true,
        updatedAt: '2026-11-03T10:00:00Z',
      }),
    );
  });

  it('blocks cross-user reads on saved_checklists', async () => {
    const editorDb = testEnv.authenticatedContext('uid-editor').firestore();
    await assertFails(getDoc(doc(editorDb, 'saved_checklists', 'uid-citizen_svc-passport')));
  });
});
