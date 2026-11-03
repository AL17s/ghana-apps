import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'demo-fixmyarea-ghana';
let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  const rules = readFileSync(resolve(__dirname, '../firestore.rules'), 'utf8');
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: '127.0.0.1',
      port: 8090,
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users', 'uid-resident'), {
      uid: 'uid-resident',
      displayName: 'Kwabena Osei',
      email: 'kwabena@fixmyarea.gh',
      role: 'resident',
      assemblyCode: 'AMA',
      createdAt: '2026-01-01T08:00:00Z',
    });
    await setDoc(doc(db, 'users', 'uid-other-resident'), {
      uid: 'uid-other-resident',
      displayName: 'Esi Mensah',
      email: 'esi@fixmyarea.gh',
      role: 'resident',
      assemblyCode: 'AMA',
      createdAt: '2026-01-01T08:00:00Z',
    });
    await setDoc(doc(db, 'users', 'uid-municipal'), {
      uid: 'uid-municipal',
      displayName: 'Ing. Abena Tetteh',
      email: 'roads@ama.gov.gh',
      role: 'municipal_officer',
      assemblyCode: 'AMA',
      createdAt: '2026-01-01T08:00:00Z',
    });
    await setDoc(doc(db, 'reports', 'rep-1'), {
      id: 'rep-1',
      categoryId: 'cat-drain',
      locationId: 'loc-ama',
      assemblyCode: 'AMA',
      approximateArea: 'Kaneshie First Light',
      publicLandmark: 'Storm gutter near footbridge',
      title: 'Collapsed drain slab',
      description: 'Open drain hazard on inner lane.',
      reporterUid: 'uid-resident',
      officialStatus: 'SUBMITTED',
      assignedAgencyId: '',
      duplicateOfReportId: '',
      resolutionSummary: '',
      estimatedRepairCostPesewas: 0,
      createdAt: '2026-11-01T09:00:00Z',
      updatedAt: '2026-11-01T09:00:00Z',
    });
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe('FixMyArea Ghana — Firestore Security Rules', () => {
  it('blocks unauthenticated writes on reports and protects resident PII on users/{uid}', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    const otherResDb = testEnv.authenticatedContext('uid-other-resident').firestore();

    await assertFails(getDoc(doc(anonDb, 'users', 'uid-resident')));
    await assertFails(getDoc(doc(otherResDb, 'users', 'uid-resident')));
    await assertFails(
      setDoc(doc(anonDb, 'reports', 'rep-anon'), {
        id: 'rep-anon',
        categoryId: 'cat-pothole',
        locationId: 'loc-ama',
        assemblyCode: 'AMA',
        approximateArea: 'Circle',
        publicLandmark: 'Overpass',
        title: 'Pothole',
        description: 'Deep pothole',
        reporterUid: 'anon',
        officialStatus: 'SUBMITTED',
        assignedAgencyId: '',
        duplicateOfReportId: '',
        resolutionSummary: '',
        estimatedRepairCostPesewas: 0,
        createdAt: '2026-11-03T10:00:00Z',
        updatedAt: '2026-11-03T10:00:00Z',
      }),
    );
  });

  it('blocks self-privilege escalation to municipal_officer or admin', async () => {
    const attDb = testEnv.authenticatedContext('uid-att').firestore();
    await assertFails(
      setDoc(doc(attDb, 'users', 'uid-att'), {
        uid: 'uid-att',
        displayName: 'Attacker',
        email: 'att@fixmyarea.gh',
        role: 'municipal_officer',
        assemblyCode: 'AMA',
        createdAt: '2026-11-03T10:00:00Z',
      }),
    );
  });

  it('BLOCKS residents from changing officialStatus or posting status_updates while allowing municipal_officer', async () => {
    const resDb = testEnv.authenticatedContext('uid-resident').firestore();
    const muniDb = testEnv.authenticatedContext('uid-municipal').firestore();

    // Resident cannot mark own report RESOLVED
    await assertFails(
      updateDoc(doc(resDb, 'reports', 'rep-1'), {
        officialStatus: 'RESOLVED',
        updatedAt: '2026-11-03T10:00:00Z',
      }),
    );
    await assertFails(
      setDoc(doc(resDb, 'status_updates', 'st-fake'), {
        id: 'st-fake',
        reportId: 'rep-1',
        previousStatus: 'SUBMITTED',
        nextStatus: 'RESOLVED',
        actorUid: 'uid-resident',
        actorRoleTitle: 'Resident',
        publicNote: 'Fake resolve',
        createdAt: '2026-11-03T10:00:00Z',
      }),
    );

    // Municipal officer succeeds
    await assertSucceeds(
      updateDoc(doc(muniDb, 'reports', 'rep-1'), {
        officialStatus: 'IN_PROGRESS',
        assignedAgencyId: 'ag-mmda-drains',
        resolutionSummary: 'Desilting excavator on site.',
        estimatedRepairCostPesewas: 350_000,
        updatedAt: '2026-11-03T11:00:00Z',
      }),
    );
    await assertSucceeds(
      setDoc(doc(muniDb, 'status_updates', 'st-valid'), {
        id: 'st-valid',
        reportId: 'rep-1',
        previousStatus: 'SUBMITTED',
        nextStatus: 'IN_PROGRESS',
        actorUid: 'uid-municipal',
        actorRoleTitle: 'AMA Drainage Engineer',
        publicNote: 'Desilting excavator on site.',
        createdAt: '2026-11-03T11:00:00Z',
      }),
    );
  });

  it('enforces https:// photo links only on photo_links', async () => {
    const resDb = testEnv.authenticatedContext('uid-resident').firestore();
    await assertFails(
      setDoc(doc(resDb, 'photo_links', 'ph-bad'), {
        id: 'ph-bad',
        reportId: 'rep-1',
        uploaderUid: 'uid-resident',
        photoUrl: 'http://insecure.example.com/img.jpg',
        caption: 'Bad',
        createdAt: '2026-11-03T10:00:00Z',
      }),
    );
    await assertSucceeds(
      setDoc(doc(resDb, 'photo_links', 'ph-good'), {
        id: 'ph-good',
        reportId: 'rep-1',
        uploaderUid: 'uid-resident',
        photoUrl: 'https://commons.wikimedia.org/wiki/Accra',
        caption: 'Valid external link',
        createdAt: '2026-11-03T10:00:00Z',
      }),
    );
  });
});
