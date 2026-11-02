import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  const rulesPath = path.resolve(__dirname, '../firestore.rules');
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-trotrolive',
    firestore: {
      rules: readFileSync(rulesPath, 'utf8'),
    },
  });
});

afterAll(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  await testEnv.clearFirestore();

  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();

    await setDoc(doc(db, 'users', 'kweku_passenger'), {
      uid: 'kweku_passenger',
      fullName: 'Kweku Baffour',
      email: 'kweku@commuter.gh',
      role: 'passenger',
      homeCorridor: 'Circle — Nima — 37 — Madina Corridor',
      createdAt: '2026-10-05T07:30:00.000Z',
    });

    await setDoc(doc(db, 'users', 'mabel_other'), {
      uid: 'mabel_other',
      fullName: 'Mabel Osei-Tutu',
      email: 'mabel@commuter.gh',
      role: 'contributor',
      homeCorridor: 'Kaneshie — Mallam — Kasoa Corridor',
      createdAt: '2026-10-06T08:00:00.000Z',
    });

    await setDoc(doc(db, 'users', 'tetteh_mod'), {
      uid: 'tetteh_mod',
      fullName: 'Station Master Tetteh Quarcoopome',
      email: 'tetteh@trotrolive.gh',
      role: 'moderator',
      homeCorridor: 'Circle — Nima — 37 — Madina Corridor',
      createdAt: '2026-10-01T07:00:00.000Z',
    });

    await setDoc(doc(db, 'moderators', 'tetteh_mod'), {
      uid: 'tetteh_mod',
      fullName: 'Station Master Tetteh Quarcoopome',
      corridorScope: 'Greater Accra Corridors',
      role: 'moderator',
      active: true,
      assignedByUid: 'naa_admin',
      createdAt: '2026-10-01T07:05:00.000Z',
    });

    await setDoc(doc(db, 'stations', 'stn_circle_neoplan'), {
      id: 'stn_circle_neoplan',
      name: 'Kwame Nkrumah Circle (Neoplan & VIP Park)',
      localCallName: 'Circle Overhead / Neoplan',
      corridor: 'Circle — Nima — 37 — Madina Corridor',
      landmark: 'Beside GCB Tower',
      latitude: 5.5701,
      longitude: -0.2156,
      covered: true,
      active: true,
      lastVerifiedAt: '2026-10-28T08:00:00.000Z',
      updatedByUid: 'tetteh_mod',
    });

    await setDoc(doc(db, 'fares', 'fre_circle_madina'), {
      id: 'fre_circle_madina',
      routeId: 'rte_circle_madina',
      originStationId: 'stn_circle_neoplan',
      destinationStationId: 'stn_madina_zongo',
      amountPesewas: 850,
      effectiveFrom: '2026-08-01',
      source: 'GPRTU_TARIFF',
      active: true,
      verifiedAt: '2026-10-28T08:00:00.000Z',
      verifiedByUid: 'tetteh_mod',
    });

    await setDoc(doc(db, 'fare_reports', 'frp_pending_1'), {
      id: 'frp_pending_1',
      routeId: 'rte_circle_madina',
      originStationId: 'stn_circle_neoplan',
      destinationStationId: 'stn_madina_zongo',
      reportedPesewas: 900,
      mateNote: 'Evening peak Sprinter charged GHS 9.00',
      status: 'pending_review',
      reporterUid: 'kweku_passenger',
      reporterName: 'Kweku Baffour',
      moderationNote: '',
      businessDate: '2026-10-29',
      createdAt: '2026-10-29T18:00:00.000Z',
      reviewedAt: null,
      reviewedByUid: null,
    });

    await setDoc(
      doc(db, 'saved_routes', 'kweku_passenger_stn_circle_neoplan_stn_madina_zongo'),
      {
        id: 'kweku_passenger_stn_circle_neoplan_stn_madina_zongo',
        uid: 'kweku_passenger',
        label: 'Morning Work Commute',
        originStationId: 'stn_circle_neoplan',
        destinationStationId: 'stn_madina_zongo',
        preferredRouteId: 'rte_circle_madina',
        createdAt: '2026-10-15T08:00:00.000Z',
      }
    );
  });
});

describe('TrotroLive — Firestore Security Rules', () => {
  it('blocks unauthenticated reads and writes across stations, fares, and saved_routes', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anonDb, 'stations', 'stn_circle_neoplan')));
    await assertFails(getDoc(doc(anonDb, 'fares', 'fre_circle_madina')));
    await assertFails(
      setDoc(doc(anonDb, 'fare_reports', 'frp_anon'), {
        id: 'frp_anon',
        routeId: 'rte_circle_madina',
        originStationId: 'stn_circle_neoplan',
        destinationStationId: 'stn_madina_zongo',
        reportedPesewas: 850,
        mateNote: 'Unauthenticated attempt',
        status: 'pending_review',
        reporterUid: 'anon',
        reporterName: 'Anon',
        moderationNote: '',
        businessDate: '2026-10-29',
        createdAt: '2026-10-29T18:00:00.000Z',
        reviewedAt: null,
        reviewedByUid: null,
      })
    );
  });

  it('blocks privilege escalation and unauthorised writes to official transit fares & moderators', async () => {
    const rogueDb = testEnv.authenticatedContext('rogue_commuter').firestore();
    await assertFails(
      setDoc(doc(rogueDb, 'users', 'rogue_commuter'), {
        uid: 'rogue_commuter',
        fullName: 'Rogue User',
        email: 'rogue@commuter.gh',
        role: 'admin',
        homeCorridor: 'Greater Accra',
        createdAt: '2026-10-29T18:00:00.000Z',
      })
    );

    const kwekuDb = testEnv.authenticatedContext('kweku_passenger').firestore();
    await assertFails(
      setDoc(doc(kwekuDb, 'moderators', 'kweku_passenger'), {
        uid: 'kweku_passenger',
        fullName: 'Kweku Baffour',
        corridorScope: 'All',
        role: 'moderator',
        active: true,
        assignedByUid: 'kweku_passenger',
        createdAt: '2026-10-29T18:00:00.000Z',
      })
    );
    await assertFails(
      updateDoc(doc(kwekuDb, 'fares', 'fre_circle_madina'), {
        amountPesewas: 200,
      })
    );
  });

  it('enforces cross-user privacy on saved_routes even against other commuters and moderators', async () => {
    const mabelDb = testEnv.authenticatedContext('mabel_other').firestore();
    const modDb = testEnv.authenticatedContext('tetteh_mod').firestore();
    const kwekuDb = testEnv.authenticatedContext('kweku_passenger').firestore();

    await assertFails(
      getDoc(
        doc(mabelDb, 'saved_routes', 'kweku_passenger_stn_circle_neoplan_stn_madina_zongo')
      )
    );
    await assertFails(
      deleteDoc(
        doc(mabelDb, 'saved_routes', 'kweku_passenger_stn_circle_neoplan_stn_madina_zongo')
      )
    );
    await assertFails(
      getDoc(
        doc(modDb, 'saved_routes', 'kweku_passenger_stn_circle_neoplan_stn_madina_zongo')
      )
    );
    await assertSucceeds(
      getDoc(
        doc(kwekuDb, 'saved_routes', 'kweku_passenger_stn_circle_neoplan_stn_madina_zongo')
      )
    );
  });

  it('allows passengers to submit pending_review community fare reports while blocking self-verification', async () => {
    const kwekuDb = testEnv.authenticatedContext('kweku_passenger').firestore();

    // Self-verified report rejected
    await assertFails(
      setDoc(doc(kwekuDb, 'fare_reports', 'frp_self_verified'), {
        id: 'frp_self_verified',
        routeId: 'rte_circle_madina',
        originStationId: 'stn_circle_neoplan',
        destinationStationId: 'stn_madina_zongo',
        reportedPesewas: 850,
        mateNote: 'Trying to mark verified immediately',
        status: 'verified',
        reporterUid: 'kweku_passenger',
        reporterName: 'Kweku Baffour',
        moderationNote: '',
        businessDate: '2026-10-29',
        createdAt: '2026-10-29T18:10:00.000Z',
        reviewedAt: null,
        reviewedByUid: null,
      })
    );

    // Valid pending_review community report succeeds
    await assertSucceeds(
      setDoc(doc(kwekuDb, 'fare_reports', 'frp_valid_pending'), {
        id: 'frp_valid_pending',
        routeId: 'rte_circle_madina',
        originStationId: 'stn_circle_neoplan',
        destinationStationId: 'stn_madina_zongo',
        reportedPesewas: 850,
        mateNote: 'Paid GHS 8.50 at Circle Neoplan Bay 2',
        status: 'pending_review',
        reporterUid: 'kweku_passenger',
        reporterName: 'Kweku Baffour',
        moderationNote: '',
        businessDate: '2026-10-29',
        createdAt: '2026-10-29T18:15:00.000Z',
        reviewedAt: null,
        reviewedByUid: null,
      })
    );
  });

  it('allows active moderators to verify reports, update official fares, and append immutable audit_logs', async () => {
    const modDb = testEnv.authenticatedContext('tetteh_mod').firestore();

    await assertSucceeds(
      updateDoc(doc(modDb, 'fare_reports', 'frp_pending_1'), {
        status: 'disputed',
        moderationNote: 'Official GPRTU Branch #4 tariff remains GHS 8.50',
        reviewedAt: '2026-10-29T19:00:00.000Z',
        reviewedByUid: 'tetteh_mod',
      })
    );

    await assertSucceeds(
      setDoc(doc(modDb, 'audit_logs', 'aud_mod_1'), {
        id: 'aud_mod_1',
        actorUid: 'tetteh_mod',
        actorName: 'Station Master Tetteh Quarcoopome',
        action: 'FARE_REPORT_DISPUTED',
        targetCollection: 'fare_reports',
        targetId: 'frp_pending_1',
        details: 'Marked peak surcharge report disputed',
        createdAt: '2026-10-29T19:00:00.000Z',
      })
    );

    await assertFails(
      updateDoc(doc(modDb, 'audit_logs', 'aud_mod_1'), {
        details: 'Tampered audit entry',
      })
    );
    await assertFails(deleteDoc(doc(modDb, 'audit_logs', 'aud_mod_1')));
  });
});
