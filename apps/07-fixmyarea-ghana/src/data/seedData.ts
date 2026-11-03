import type {
  AssemblyLocation,
  CivicCategory,
  CivicModerationAction,
  CivicReportRecord,
  CivicUserProfile,
  OfficialStatusUpdate,
  PhotoLinkRecord,
  PublicAgency,
  SupportVoteRecord,
} from '../types';

export const DEMO_CIVIC_USERS: Record<string, CivicUserProfile> = {
  'uid-res-kwabena': {
    uid: 'uid-res-kwabena',
    displayName: 'Kwabena Osei',
    email: 'kwabena@fixmyarea.gh',
    role: 'resident',
    assemblyCode: 'AMA',
    createdAt: '2026-01-12T08:00:00Z',
  },
  'uid-muni-ama-eng': {
    uid: 'uid-muni-ama-eng',
    displayName: 'Ing. Abena Tetteh (AMA Urban Roads)',
    email: 'roads.desk@ama.gov.gh',
    role: 'municipal_officer',
    assemblyCode: 'AMA',
    createdAt: '2026-01-05T08:00:00Z',
  },
  'uid-admin-mensah': {
    uid: 'uid-admin-mensah',
    displayName: 'Nii Armah Mensah (Platform Admin)',
    email: 'admin@fixmyarea.gh',
    role: 'admin',
    assemblyCode: 'AMA',
    createdAt: '2026-01-01T08:00:00Z',
  },
};

export const SEED_CATEGORIES: CivicCategory[] = [
  {
    id: 'cat-pothole',
    name: 'Deep Pothole / Damaged Road Surface',
    defaultAgencyId: 'ag-urban-roads',
    severityHint: 'HIGH_HAZARD',
    isActive: true,
  },
  {
    id: 'cat-streetlight',
    name: 'Broken / Dark Streetlight Pole',
    defaultAgencyId: 'ag-ecg-lighting',
    severityHint: 'ROUTINE',
    isActive: true,
  },
  {
    id: 'cat-drain',
    name: 'Blocked / Silted Storm Drain',
    defaultAgencyId: 'ag-mmda-drains',
    severityHint: 'EMERGENCY_DRAINAGE',
    isActive: true,
  },
  {
    id: 'cat-waste',
    name: 'Overflowing Communal Waste Skip',
    defaultAgencyId: 'ag-mmda-waste',
    severityHint: 'ROUTINE',
    isActive: true,
  },
  {
    id: 'cat-water-leak',
    name: 'Burst GWCL Water Pipe / Road Leak',
    defaultAgencyId: 'ag-gwcl',
    severityHint: 'HIGH_HAZARD',
    isActive: true,
  },
  {
    id: 'cat-flooding',
    name: 'Localized Road / Culvert Flooding',
    defaultAgencyId: 'ag-nadmo',
    severityHint: 'EMERGENCY_DRAINAGE',
    isActive: true,
  },
];

export const SEED_LOCATIONS: AssemblyLocation[] = [
  {
    id: 'loc-ama-kaneshie',
    assemblyCode: 'AMA',
    assemblyName: 'Accra Metropolitan Assembly (AMA)',
    city: 'Accra',
    areaLabel: 'Kaneshie First Light / Winneba Road Corridor',
  },
  {
    id: 'loc-lanmma-madina',
    assemblyCode: 'LaNMMA',
    assemblyName: 'La Nkwantanang-Madina Municipal Assembly',
    city: 'Accra',
    areaLabel: 'Madina Zongo Junction / Ritz Footbridge',
  },
  {
    id: 'loc-kma-asafo',
    assemblyCode: 'KMA',
    assemblyName: 'Kumasi Metropolitan Assembly (KMA)',
    city: 'Kumasi',
    areaLabel: 'Asafo Interchange / Labour Roundabout',
  },
  {
    id: 'loc-tma-comm4',
    assemblyCode: 'TMA',
    assemblyName: 'Tema Metropolitan Assembly (TMA)',
    city: 'Tema',
    areaLabel: 'Tema Community 4 Hospital Road',
  },
];

export const SEED_AGENCIES: PublicAgency[] = [
  {
    id: 'ag-urban-roads',
    name: 'Department of Urban Roads',
    sector: 'Roads & Culverts',
    assemblyScope: 'NATIONAL_AND_MMDA',
    isActive: true,
  },
  {
    id: 'ag-ecg-lighting',
    name: 'ECG / Assembly Public Streetlighting Unit',
    sector: 'Public Lighting',
    assemblyScope: 'NATIONAL_AND_MMDA',
    isActive: true,
  },
  {
    id: 'ag-mmda-drains',
    name: 'MMDA Works & Storm Drainage Desilting Unit',
    sector: 'Drainage',
    assemblyScope: 'MMDA',
    isActive: true,
  },
  {
    id: 'ag-mmda-waste',
    name: 'MMDA Waste Management Department',
    sector: 'Sanitation',
    assemblyScope: 'MMDA',
    isActive: true,
  },
  {
    id: 'ag-gwcl',
    name: 'Ghana Water Company Limited (GWCL) Faults',
    sector: 'Water Supply',
    assemblyScope: 'NATIONAL',
    isActive: true,
  },
  {
    id: 'ag-nadmo',
    name: 'NADMO District Flood Response',
    sector: 'Flooding & Relief',
    assemblyScope: 'NATIONAL_AND_MMDA',
    isActive: true,
  },
];

export const SEED_REPORTS: CivicReportRecord[] = [
  {
    id: 'rep-kaneshie-drain-01',
    categoryId: 'cat-drain',
    locationId: 'loc-ama-kaneshie',
    assemblyCode: 'AMA',
    approximateArea: 'Kaneshie First Light (Approximate Corridor)',
    publicLandmark: 'Eastbound main storm gutter 80m before Kaneshie Market footbridge',
    title: 'Concrete drain slab collapsed & choked with plastic silt',
    description:
      'Open storm gutter slab collapsed into channel, causing rainwater backup across inner trotro lane during showers.',
    reporterUid: 'uid-res-kwabena',
    officialStatus: 'IN_PROGRESS',
    assignedAgencyId: 'ag-mmda-drains',
    duplicateOfReportId: '',
    resolutionSummary: 'Excavator desilting crew scheduled; precast replacement slab ordered.',
    estimatedRepairCostPesewas: 420_000, // GHS 4,200.00 municipal estimate
    createdAt: '2026-10-24T09:10:00Z',
    updatedAt: '2026-10-28T14:20:00Z',
  },
  {
    id: 'rep-madina-light-02',
    categoryId: 'cat-streetlight',
    locationId: 'loc-lanmma-madina',
    assemblyCode: 'LaNMMA',
    approximateArea: 'Madina Zongo Junction (Approximate Area)',
    publicLandmark: 'Pedestrian footbridge ramp towards Zongo taxi rank',
    title: 'Four consecutive streetlight poles dark along footbridge',
    description:
      'Commuters crossing after 19:00 use phone torches because all four overhead luminaires on the east ramp are out.',
    reporterUid: 'uid-seed-resident-2',
    officialStatus: 'SUBMITTED',
    assignedAgencyId: '',
    duplicateOfReportId: '',
    resolutionSummary: '',
    estimatedRepairCostPesewas: 0,
    createdAt: '2026-11-01T19:45:00Z',
    updatedAt: '2026-11-01T19:45:00Z',
  },
  {
    id: 'rep-asafo-pothole-03',
    categoryId: 'cat-pothole',
    locationId: 'loc-kma-asafo',
    assemblyCode: 'KMA',
    approximateArea: 'Asafo Interchange Ramp (Approximate Area)',
    publicLandmark: 'Descent towards Asafo Neoplan station traffic light',
    title: 'Deep water-filled pothole damaging vehicle tyres',
    description:
      'Sharp-edged crater roughly 1.2m wide in left lane; cars swerve suddenly into outer lane.',
    reporterUid: 'uid-res-kwabena',
    officialStatus: 'ASSIGNED',
    assignedAgencyId: 'ag-urban-roads',
    duplicateOfReportId: '',
    resolutionSummary: 'Assigned to KMA Urban Roads patching gang.',
    estimatedRepairCostPesewas: 185_000, // GHS 1,850.00
    createdAt: '2026-10-29T07:30:00Z',
    updatedAt: '2026-10-31T11:00:00Z',
  },
];

export const SEED_PHOTO_LINKS: PhotoLinkRecord[] = [
  {
    id: 'ph-001',
    reportId: 'rep-kaneshie-drain-01',
    uploaderUid: 'uid-res-kwabena',
    photoUrl: 'https://commons.wikimedia.org/wiki/Category:Accra',
    caption: 'External reference photo link (no Firebase Storage used)',
    createdAt: '2026-10-24T09:11:00Z',
  },
];

export const SEED_SUPPORT_VOTES: SupportVoteRecord[] = [
  {
    id: 'rep-kaneshie-drain-01_uid-res-kwabena',
    reportId: 'rep-kaneshie-drain-01',
    uid: 'uid-res-kwabena',
    createdAt: '2026-10-24T09:12:00Z',
  },
  {
    id: 'rep-kaneshie-drain-01_uid-voter-2',
    reportId: 'rep-kaneshie-drain-01',
    uid: 'uid-voter-2',
    createdAt: '2026-10-25T08:00:00Z',
  },
  {
    id: 'rep-madina-light-02_uid-voter-3',
    reportId: 'rep-madina-light-02',
    uid: 'uid-voter-3',
    createdAt: '2026-11-02T06:30:00Z',
  },
];

export const SEED_STATUS_UPDATES: OfficialStatusUpdate[] = [
  {
    id: 'st-001',
    reportId: 'rep-kaneshie-drain-01',
    previousStatus: 'SUBMITTED',
    nextStatus: 'ASSIGNED',
    actorUid: 'uid-muni-ama-eng',
    actorRoleTitle: 'AMA Works & Drainage Engineer',
    publicNote: 'Inspected collapsed slab near Kaneshie First Light; assigned desilting team.',
    createdAt: '2026-10-26T10:15:00Z',
  },
  {
    id: 'st-002',
    reportId: 'rep-kaneshie-drain-01',
    previousStatus: 'ASSIGNED',
    nextStatus: 'IN_PROGRESS',
    actorUid: 'uid-muni-ama-eng',
    actorRoleTitle: 'AMA Works & Drainage Engineer',
    publicNote: 'Desilting completed; barricades placed awaiting precast cover installation.',
    createdAt: '2026-10-28T14:20:00Z',
  },
];

export const SEED_MODERATION_ACTIONS: CivicModerationAction[] = [
  {
    id: 'mod-civ-01',
    actorUid: 'uid-admin-mensah',
    targetType: 'USER',
    targetId: 'uid-muni-ama-eng',
    action: 'VERIFIED_MUNICIPAL_OFFICER',
    reason: 'Verified AMA Urban Roads & Works staff appointment.',
    createdAt: '2026-01-05T09:00:00Z',
  },
];
