import { computeCellId, deterministicReportId } from '../domain/outageClustering';
import {
  AreaLocation,
  ModerationAction,
  OfficialUpdate,
  ProviderRecord,
  UserProfile,
  UtilityReport,
  UtilityType,
  ReportKind
} from '../types';

function loc(id: string, name: string, district: string, region: string, lat: number, lng: number): AreaLocation {
  return { id, name, district, region, lat, lng, cellId: computeCellId(lat, lng) };
}

export const SEED_LOCATIONS: AreaLocation[] = [
  loc('loc-madina', 'Madina Zongo Junction', 'La Nkwantanang Madina', 'Greater Accra', 5.6734, -0.1658),
  loc('loc-dansoman', 'Dansoman Last Stop', 'Ablekuma West', 'Greater Accra', 5.5432, -0.2671),
  loc('loc-kasoa', 'Kasoa Old Market', 'Awutu Senya East', 'Central', 5.5345, -0.4172),
  loc('loc-tema25', 'Tema Community 25', 'Tema West', 'Greater Accra', 5.7262, -0.0234),
  loc('loc-ahodwo', 'Ahodwo Roundabout', 'Kumasi Metropolitan', 'Ashanti', 6.6655, -1.6201),
  loc('loc-lamashegu', 'Lamashegu', 'Tamale Metropolitan', 'Northern', 9.3901, -0.8603)
];

export const SEED_USERS: Record<string, UserProfile> = {
  'pub-guest': {
    uid: 'pub-guest',
    email: 'guest@utilitywatch.org.gh',
    displayName: 'Guest (not signed in)',
    role: 'public_user',
    createdAt: '2026-10-01T08:00:00.000Z',
    updatedAt: '2026-10-01T08:00:00.000Z'
  },
  'rep-akua': {
    uid: 'rep-akua',
    email: 'akua.darko@example.com.gh',
    displayName: 'Akua Darko',
    role: 'community_reporter',
    homeLocationId: 'loc-madina',
    createdAt: '2026-10-02T08:00:00.000Z',
    updatedAt: '2026-10-02T08:00:00.000Z'
  },
  'prov-ecg-accra': {
    uid: 'prov-ecg-accra',
    email: 'ops.accraeast@example-ecg.gh',
    displayName: 'ECG Accra East Ops (provider)',
    role: 'provider',
    createdAt: '2026-10-03T08:00:00.000Z',
    updatedAt: '2026-10-03T08:00:00.000Z'
  },
  'mod-yaw': {
    uid: 'mod-yaw',
    email: 'yaw.moderator@utilitywatch.org.gh',
    displayName: 'Yaw Asare (Moderator)',
    role: 'moderator',
    createdAt: '2026-10-01T08:00:00.000Z',
    updatedAt: '2026-10-01T08:00:00.000Z'
  },
  'admin-efia': {
    uid: 'admin-efia',
    email: 'efia.admin@utilitywatch.org.gh',
    displayName: 'Efia Nkansah (Administrator)',
    role: 'administrator',
    createdAt: '2026-10-01T08:00:00.000Z',
    updatedAt: '2026-10-01T08:00:00.000Z'
  }
};

export const SEED_PROVIDERS: ProviderRecord[] = [
  { id: 'prov-ecg', name: 'Electricity Company of Ghana (ECG)', utilityType: 'electricity', regions: ['Greater Accra', 'Central', 'Ashanti'], active: true },
  { id: 'prov-nedco', name: 'Northern Electricity Distribution Co. (NEDCo)', utilityType: 'electricity', regions: ['Northern'], active: true },
  { id: 'prov-gwl', name: 'Ghana Water Limited', utilityType: 'water', regions: ['Greater Accra', 'Central', 'Ashanti', 'Northern'], active: true }
];

/** Seed reports are generated relative to "now" so the demo always has live clusters. */
export function buildSeedReports(nowMs: number): UtilityReport[] {
  const L = Object.fromEntries(SEED_LOCATIONS.map((l) => [l.id, l]));
  const mk = (uid: string, utilityType: UtilityType, kind: ReportKind, locationId: string, minutesAgo: number, note: string): UtilityReport => {
    const reportedAt = new Date(nowMs - minutesAgo * 60_000).toISOString();
    const l = L[locationId];
    return {
      id: deterministicReportId(uid, utilityType, l.cellId, reportedAt) + (kind === 'restored' ? '_r' : ''),
      reporterUid: uid,
      utilityType,
      kind,
      locationId,
      areaName: l.name,
      cellId: l.cellId,
      note,
      reportedAt,
      status: 'active'
    };
  };
  return [
    // Madina electricity: 3 distinct reporters -> likely outage, plus provider acknowledgement below
    mk('rep-akua', 'electricity', 'outage', 'loc-madina', 75, 'Lights went off around Zongo Junction, whole street dark.'),
    mk('rep-kwesi', 'electricity', 'outage', 'loc-madina', 60, 'No power near Madina Market too.'),
    mk('rep-fati', 'electricity', 'outage', 'loc-madina', 42, 'Off here behind the police station.'),
    // Dansoman water: 2 reporters -> likely outage
    mk('rep-esi', 'water', 'outage', 'loc-dansoman', 130, 'No water since morning at Last Stop.'),
    mk('rep-nii', 'water', 'outage', 'loc-dansoman', 95, 'Taps dry on Sakaman road side.'),
    // Kasoa electricity: outage then 2 restored -> likely restored
    mk('rep-ama', 'electricity', 'outage', 'loc-kasoa', 170, 'Power off at Old Market.'),
    mk('rep-kojo', 'electricity', 'outage', 'loc-kasoa', 160, 'Same here near Kasoa Interchange.'),
    mk('rep-ama', 'electricity', 'restored', 'loc-kasoa', 25, 'Lights back now.'),
    mk('rep-kojo', 'electricity', 'restored', 'loc-kasoa', 20, 'Power restored on our street.'),
    // Ahodwo mobile network: single report
    mk('rep-adwoa', 'mobile_network', 'outage', 'loc-ahodwo', 35, 'No mobile data signal around Ahodwo roundabout.'),
    // Old Tema report outside the 3h window (history only)
    mk('rep-kofi', 'electricity', 'outage', 'loc-tema25', 400, 'Short outage at Community 25 earlier.')
  ];
}

export function buildSeedOfficialUpdates(nowMs: number): OfficialUpdate[] {
  const madina = SEED_LOCATIONS.find((l) => l.id === 'loc-madina')!;
  const lamashegu = SEED_LOCATIONS.find((l) => l.id === 'loc-lamashegu')!;
  const iso = (m: number) => new Date(nowMs - m * 60_000).toISOString();
  return [
    {
      id: 'upd-ecg-madina-fault',
      providerId: 'prov-ecg',
      providerName: 'Electricity Company of Ghana (ECG)',
      utilityType: 'electricity',
      kind: 'fault_acknowledged',
      areaName: 'Madina and environs',
      cellIds: [madina.cellId],
      message: 'Fault on the Madina 11kV feeder. Crew dispatched; restoration expected within 3 hours.',
      expectedRestoreAt: iso(-120),
      submittedByUid: 'prov-ecg-accra',
      verificationStatus: 'verified',
      verifiedByUid: 'mod-yaw',
      publishedAt: iso(30),
      updatedAt: iso(30)
    },
    {
      id: 'upd-nedco-lamashegu-planned',
      providerId: 'prov-nedco',
      providerName: 'Northern Electricity Distribution Co. (NEDCo)',
      utilityType: 'electricity',
      kind: 'planned_outage',
      areaName: 'Lamashegu, Tamale',
      cellIds: [lamashegu.cellId],
      message: 'Planned maintenance tomorrow 09:00–15:00. Submitted for verification.',
      startsAt: iso(-1440),
      submittedByUid: 'prov-nedco-ops',
      verificationStatus: 'pending',
      publishedAt: iso(15),
      updatedAt: iso(15)
    }
  ];
}

export const SEED_MODERATION_ACTIONS: ModerationAction[] = [
  {
    id: 'modact-seed-1',
    actorUid: 'mod-yaw',
    actionType: 'VERIFY_OFFICIAL_UPDATE',
    targetCollection: 'official_updates',
    targetId: 'upd-ecg-madina-fault',
    reason: 'Confirmed with ECG Accra East customer service line.',
    createdAt: '2026-11-16T08:00:00.000Z'
  }
];
