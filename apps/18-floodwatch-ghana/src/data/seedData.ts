import {
  EmergencyContact,
  FloodAlert,
  FloodConfirmation,
  FloodLocation,
  FloodReport,
  FloodRoad,
  OfficialFloodUpdate,
  UserProfile
} from '../types';

export const EMERGENCY_CONTACTS: EmergencyContact[] = [
  { id: 'em-112', agency: 'National Emergency / NADMO Control', shortNumber: '112', altNumber: '0302-964884', scope: 'Life-threatening flooding, trapped vehicles, rescue dispatch', verifiedOfficial: true },
  { id: 'em-192', agency: 'Ghana National Fire Service (GNFS)', shortNumber: '192', altNumber: '0302-772446', scope: 'Swift-water & electrical hazard rescue', verifiedOfficial: true },
  { id: 'em-191', agency: 'Ghana Police Service', shortNumber: '191', altNumber: '18555', scope: 'Road closures & traffic diversion', verifiedOfficial: true },
  { id: 'em-193', agency: 'National Ambulance Service', shortNumber: '193', altNumber: '0302-780910', scope: 'Medical trauma emergencies', verifiedOfficial: true }
];

export const SEED_LOCATIONS: FloodLocation[] = [
  { id: 'fl-circle', name: 'Kwame Nkrumah Circle / Odawna', corridor: 'Odaw Drain Basin', city: 'Accra', region: 'Greater Accra' },
  { id: 'fl-kaneshie', name: 'Kaneshie First Light', corridor: 'Winneba–Mallam Road', city: 'Accra', region: 'Greater Accra' },
  { id: 'fl-weija', name: 'Weija Barrier / Densu Bridge', corridor: 'Kasoa Highway', city: 'Accra', region: 'Greater Accra' },
  { id: 'fl-ahinsan', name: 'Ahinsan / Anloga Junction', corridor: 'Lake Bosomtwe Road', city: 'Kumasi', region: 'Ashanti' }
];

export const SEED_ROADS: FloodRoad[] = [
  { id: 'rd-odawna', name: 'Ring Road West — Circle Odawna Underpass', locationId: 'fl-circle', corridorType: 'bridge_underpass' },
  { id: 'rd-kaneshie', name: 'Kaneshie First Light Junction', locationId: 'fl-kaneshie', corridorType: 'arterial' },
  { id: 'rd-weija', name: 'Weija Densu Spillway Highway', locationId: 'fl-weija', corridorType: 'highway' },
  { id: 'rd-ahinsan', name: 'Ahinsan Bridge Crossing', locationId: 'fl-ahinsan', corridorType: 'bridge_underpass' }
];

export const SEED_USERS: Record<string, UserProfile> = {
  'pub-flood': { uid: 'pub-flood', email: 'guest@floodwatch.org.gh', displayName: 'Public Commuter', role: 'public_user', createdAt: '2026-12-01T08:00:00.000Z', updatedAt: '2026-12-01T08:00:00.000Z' },
  'rep-kofi': { uid: 'rep-kofi', email: 'kofi.trotro@example.com.gh', displayName: 'Kofi Mensah (Reporter)', role: 'community_reporter', createdAt: '2026-12-01T08:00:00.000Z', updatedAt: '2026-12-01T08:00:00.000Z' },
  'auth-nadmo': { uid: 'auth-nadmo', email: 'ops@nadmo-demo.gov.gh', displayName: 'NADMO Accra Desk', role: 'verified_authority', createdAt: '2026-12-01T08:00:00.000Z', updatedAt: '2026-12-01T08:00:00.000Z' },
  'mod-ama': { uid: 'mod-ama', email: 'ama.mod@floodwatch.org.gh', displayName: 'Ama Boateng (Moderator)', role: 'moderator', createdAt: '2026-12-01T08:00:00.000Z', updatedAt: '2026-12-01T08:00:00.000Z' },
  'adm-kwame': { uid: 'adm-kwame', email: 'admin@floodwatch.org.gh', displayName: 'Kwame Osei (Admin)', role: 'administrator', createdAt: '2026-12-01T08:00:00.000Z', updatedAt: '2026-12-01T08:00:00.000Z' }
};

export function buildSeedReports(nowMs: number): FloodReport[] {
  const iso = (hoursAgo: number) => new Date(nowMs - hoursAgo * 3_600_000).toISOString();
  return [
    {
      id: 'fr-odawna-1',
      reporterUid: 'rep-kofi',
      locationId: 'fl-circle',
      locationName: 'Kwame Nkrumah Circle / Odawna',
      roadId: 'rd-odawna',
      roadName: 'Ring Road West — Circle Odawna Underpass',
      severity: 'waist_deep',
      note: 'Odaw drain overflowed onto Ring Road West lanes near STC yard; vehicles turning back.',
      reportedAt: iso(0.8),
      moderationStatus: 'active'
    },
    {
      id: 'fr-kaneshie-2',
      reporterUid: 'rep-abena',
      locationId: 'fl-kaneshie',
      locationName: 'Kaneshie First Light',
      roadId: 'rd-kaneshie',
      roadName: 'Kaneshie First Light Junction',
      severity: 'knee_deep',
      note: 'Heavy surface runoff at First Light traffic lights; slow movement toward Odorkor.',
      aiSuggestedSeverity: 'knee_deep',
      aiConfidenceLabel: 'unverified',
      reportedAt: iso(9.5),
      moderationStatus: 'active'
    }
  ];
}

export function buildSeedConfirmations(nowMs: number): FloodConfirmation[] {
  const iso = (hoursAgo: number) => new Date(nowMs - hoursAgo * 3_600_000).toISOString();
  return [
    {
      id: 'fr-odawna-1_rep-esi',
      reportId: 'fr-odawna-1',
      uid: 'rep-esi',
      kind: 'still_flooded',
      note: 'Confirmed from Circle Overpass; traffic diverted via Kwame Nkrumah Avenue.',
      createdAt: iso(0.5)
    }
  ];
}

export function buildSeedOfficialUpdates(nowMs: number): OfficialFloodUpdate[] {
  const iso = (hoursAgo: number) => new Date(nowMs - hoursAgo * 3_600_000).toISOString();
  return [
    {
      id: 'off-nadmo-odawna',
      authorityName: 'NADMO Greater Accra Operations',
      roadId: 'rd-odawna',
      roadName: 'Ring Road West — Circle Odawna Underpass',
      passabilityOverride: 'CLOSED',
      message: 'Police & NADMO advise motorists to avoid Odawna stretch until drainage subsides.',
      submittedByUid: 'auth-nadmo',
      verificationStatus: 'verified',
      verifiedByUid: 'mod-ama',
      publishedAt: iso(0.4)
    }
  ];
}

export function buildSeedAlerts(nowMs: number): FloodAlert[] {
  const iso = (hoursAgo: number) => new Date(nowMs - hoursAgo * 3_600_000).toISOString();
  return [
    {
      id: 'alt-odaw-1',
      locationId: 'fl-circle',
      locationName: 'Kwame Nkrumah Circle / Odawna',
      title: 'High Water Alert — Odawna & Ring Road West',
      severity: 'waist_deep',
      issuedByLabel: 'NADMO Official Advisory',
      authorityConfirmed: true,
      active: true,
      issuedAt: iso(0.4)
    }
  ];
}
