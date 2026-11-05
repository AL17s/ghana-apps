import {
  AdminAuditLog,
  CandidateProfile,
  EmployerProfile,
  EmployerVerificationRecord,
  FraudReport,
  JobApplication,
  JobPosting,
  PrivateCvRecord,
  SavedJobRecord,
  SkillCatalogueItem,
  UserProfile
} from '../types';

export const SEED_SKILLS: SkillCatalogueItem[] = [
  { id: 'sk-excel', name: 'Financial Modelling (Excel)', category: 'Finance & Accounting' },
  { id: 'sk-ifrs', name: 'IFRS & GRA Tax Filing', category: 'Finance & Accounting' },
  { id: 'sk-react', name: 'React & TypeScript', category: 'Software Engineering' },
  { id: 'sk-sql', name: 'PostgreSQL & SQL Reporting', category: 'Data & Analytics' },
  { id: 'sk-supply', name: 'Port Clearing & ICUMS Logistics', category: 'Supply Chain' },
  { id: 'sk-fleet', name: 'Fleet & Cold-Chain Operations', category: 'Supply Chain' },
  { id: 'sk-nursing', name: 'Registered General Nursing (NMC Ghana)', category: 'Healthcare' },
  { id: 'sk-solar', name: 'Solar PV Commissioning', category: 'Engineering' },
  { id: 'sk-customer', name: 'Twi, Ga & English Customer Support', category: 'Operations' },
  { id: 'sk-qa', name: 'Food Safety & FDA Ghana Compliance', category: 'Manufacturing' }
];

export const SEED_USERS: Record<string, UserProfile> = {
  'cand-akosua-01': {
    uid: 'cand-akosua-01',
    email: 'akosua.mensah@example.com.gh',
    displayName: 'Akosua Mensah',
    role: 'candidate',
    location: 'East Legon, Accra',
    createdAt: '2026-10-15T09:00:00.000Z',
    updatedAt: '2026-11-01T10:30:00.000Z'
  },
  'emp-kwabena-01': {
    uid: 'emp-kwabena-01',
    email: 'hr@voltacoldchain.com.gh',
    displayName: 'Kwabena Osei (Volta Cold-Chain HR)',
    role: 'employer',
    location: 'Tema Heavy Industrial Area',
    createdAt: '2026-10-10T08:30:00.000Z',
    updatedAt: '2026-11-01T08:30:00.000Z'
  },
  'mod-efua-01': {
    uid: 'mod-efua-01',
    email: 'efua.moderator@jobbridge.org.gh',
    displayName: 'Efua Quansah (Trust & Safety)',
    role: 'moderator',
    location: 'Ridge, Accra',
    createdAt: '2026-10-01T08:00:00.000Z',
    updatedAt: '2026-11-01T08:00:00.000Z'
  },
  'admin-kofi-01': {
    uid: 'admin-kofi-01',
    email: 'kofi.admin@jobbridge.org.gh',
    displayName: 'Kofi Boateng (Platform Admin)',
    role: 'administrator',
    location: 'Airport Residential, Accra',
    createdAt: '2026-10-01T08:00:00.000Z',
    updatedAt: '2026-11-01T08:00:00.000Z'
  }
};

export const SEED_CANDIDATE_PROFILES: Record<string, CandidateProfile> = {
  'cand-akosua-01': {
    uid: 'cand-akosua-01',
    fullName: 'Akosua Mensah',
    headline: 'Operations & Supply Chain Analyst (3 Years Experience)',
    city: 'Accra (willing to commute to Tema)',
    phone: '0244112233',
    yearsExperience: 3,
    skills: [
      'Port Clearing & ICUMS Logistics',
      'Financial Modelling (Excel)',
      'PostgreSQL & SQL Reporting',
      'Twi, Ga & English Customer Support'
    ],
    educationSummary: 'BSc Business Administration (Logistics & Supply Chain), KNUST Kumasi',
    updatedAt: '2026-11-01T10:30:00.000Z'
  }
};

export const SEED_PRIVATE_CV_RECORDS: Record<string, PrivateCvRecord> = {
  'cand-akosua-01': {
    candidateUid: 'cand-akosua-01',
    targetRole: 'Supply Chain & Logistics Coordinator',
    extractedSkills: [
      'Port Clearing & ICUMS Logistics',
      'Financial Modelling (Excel)',
      'PostgreSQL & SQL Reporting'
    ],
    rawCvText:
      'AKOSUA MENSAH — East Legon, Accra.\nExperience: Logistics Analyst at Meridian Freight Tema (2023–2026). Managed Port Clearing & ICUMS Logistics documentation for 45+ container consignments per quarter, built Financial Modelling (Excel) landed-cost trackers saving 8% demurrage, and wrote PostgreSQL & SQL Reporting dashboards for warehouse dispatch. Fluent in Twi, Ga & English Customer Support.',
    updatedAt: '2026-11-01T11:00:00.000Z'
  }
};

export const SEED_EMPLOYERS: EmployerProfile[] = [
  {
    id: 'emp-volta-cold',
    ownerUid: 'emp-kwabena-01',
    companyName: 'Volta Cold-Chain & Agro Logistics Ltd',
    registrationNumber: 'CS184920221',
    industry: 'Logistics & Agri-Supply',
    city: 'Tema Industrial Area',
    hrEmail: 'hr@voltacoldchain.com.gh',
    hrPhone: '0302998877',
    verificationStatus: 'verified',
    verifiedAt: '2026-10-12T12:00:00.000Z',
    updatedAt: '2026-10-12T12:00:00.000Z'
  },
  {
    id: 'emp-ashanti-solar',
    ownerUid: 'emp-yaw-02',
    companyName: 'Ashanti SunGrid Engineering',
    registrationNumber: 'CS299104523',
    industry: 'Renewable Energy',
    city: 'Adum, Kumasi',
    hrEmail: 'careers@ashantisungrid.com.gh',
    hrPhone: '0322045566',
    verificationStatus: 'verified',
    verifiedAt: '2026-10-18T14:00:00.000Z',
    updatedAt: '2026-10-18T14:00:00.000Z'
  },
  {
    id: 'emp-osu-fintech',
    ownerUid: 'emp-ama-03',
    companyName: 'Osu CedarPay Micro-Systems',
    registrationNumber: 'CS401882310',
    industry: 'Financial Services & Software',
    city: 'Osu, Accra',
    hrEmail: 'talent@cedarpay.com.gh',
    hrPhone: '0208114455',
    verificationStatus: 'verified',
    verifiedAt: '2026-10-20T09:15:00.000Z',
    updatedAt: '2026-10-20T09:15:00.000Z'
  },
  {
    id: 'emp-unverified-agency',
    ownerUid: 'emp-pending-04',
    companyName: 'Spintex Rapid Recruit Consult',
    registrationNumber: 'BN9910234',
    industry: 'Staffing Agency',
    city: 'Spintex Road, Accra',
    hrEmail: 'info@spintexrapid.example.gh',
    hrPhone: '0551239876',
    verificationStatus: 'pending',
    updatedAt: '2026-11-01T15:00:00.000Z'
  }
];

export const SEED_JOBS: JobPosting[] = [
  {
    id: 'job-tema-logistics-01',
    employerId: 'emp-volta-cold',
    employerName: 'Volta Cold-Chain & Agro Logistics Ltd',
    employerVerified: true,
    postedByUid: 'emp-kwabena-01',
    title: 'Senior ICUMS & Cold-Chain Operations Coordinator',
    city: 'Tema Industrial Area',
    workMode: 'on-site',
    employmentType: 'full-time',
    salaryMinPesewas: 550_000, // GHS 5,500.00
    salaryMaxPesewas: 780_000, // GHS 7,800.00
    requiredSkills: [
      'Port Clearing & ICUMS Logistics',
      'Fleet & Cold-Chain Operations',
      'Financial Modelling (Excel)'
    ],
    description:
      'Coordinate Tema Port Reefer container clearance via ICUMS, supervise temperature-monitored dispatches to Accra and Kumasi depots, and reconcile waybill landed costs in Excel.',
    expiresAtDate: '2027-03-31',
    status: 'published',
    createdAt: '2026-10-25T10:00:00.000Z',
    updatedAt: '2026-10-25T10:00:00.000Z'
  },
  {
    id: 'job-accra-frontend-02',
    employerId: 'emp-osu-fintech',
    employerName: 'Osu CedarPay Micro-Systems',
    employerVerified: true,
    postedByUid: 'emp-ama-03',
    title: 'Frontend Product Engineer (PWA & Merchant Tools)',
    city: 'Osu, Accra',
    workMode: 'hybrid',
    employmentType: 'full-time',
    salaryMinPesewas: 800_000, // GHS 8,000.00
    salaryMaxPesewas: 1_200_000, // GHS 12,000.00
    requiredSkills: [
      'React & TypeScript',
      'PostgreSQL & SQL Reporting',
      'Financial Modelling (Excel)'
    ],
    description:
      'Build resilient offline-ready merchant reconciliation portals for Ghanaian SMEs. Strong TypeScript fundamentals, integer currency handling, and accessible mobile layouts required.',
    expiresAtDate: '2027-04-15',
    status: 'published',
    createdAt: '2026-10-28T09:00:00.000Z',
    updatedAt: '2026-10-28T09:00:00.000Z'
  },
  {
    id: 'job-kumasi-solar-03',
    employerId: 'emp-ashanti-solar',
    employerName: 'Ashanti SunGrid Engineering',
    employerVerified: true,
    postedByUid: 'emp-yaw-02',
    title: 'Commercial Solar PV Commissioning Technician',
    city: 'Adum, Kumasi',
    workMode: 'on-site',
    employmentType: 'contract',
    salaryMinPesewas: 420_000, // GHS 4,200.00
    salaryMaxPesewas: 600_000, // GHS 6,000.00
    requiredSkills: ['Solar PV Commissioning', 'Twi, Ga & English Customer Support'],
    description:
      'Install and commission 15kW–100kW hybrid solar inverters for clinics, cold stores, and poultry farms across Ashanti and Bono East regions.',
    expiresAtDate: '2027-02-28',
    status: 'published',
    createdAt: '2026-10-29T14:30:00.000Z',
    updatedAt: '2026-10-29T14:30:00.000Z'
  },
  {
    id: 'job-hidden-unverified-04',
    employerId: 'emp-unverified-agency',
    employerName: 'Spintex Rapid Recruit Consult',
    employerVerified: false,
    postedByUid: 'emp-pending-04',
    title: 'Warehouse Clerk (Pending Employer Verification)',
    city: 'Spintex Road, Accra',
    workMode: 'on-site',
    employmentType: 'full-time',
    salaryMinPesewas: 250_000,
    salaryMaxPesewas: 320_000,
    requiredSkills: ['Twi, Ga & English Customer Support'],
    description:
      'Held in draft until ORC registration certificate and physical Spintex office landmark are verified by a JobBridge moderator.',
    expiresAtDate: '2027-03-15',
    status: 'draft',
    createdAt: '2026-11-01T15:10:00.000Z',
    updatedAt: '2026-11-01T15:10:00.000Z'
  }
];

export const SEED_SAVED_JOBS: SavedJobRecord[] = [
  {
    id: 'cand-akosua-01_job-tema-logistics-01',
    uid: 'cand-akosua-01',
    jobId: 'job-tema-logistics-01',
    savedAt: '2026-11-01T12:00:00.000Z'
  }
];

export const SEED_APPLICATIONS: JobApplication[] = [
  {
    id: 'cand-akosua-01_job-tema-logistics-01',
    jobId: 'job-tema-logistics-01',
    jobTitle: 'Senior ICUMS & Cold-Chain Operations Coordinator',
    employerId: 'emp-volta-cold',
    employerName: 'Volta Cold-Chain & Agro Logistics Ltd',
    candidateUid: 'cand-akosua-01',
    candidateName: 'Akosua Mensah',
    coverNote:
      'Managed 45+ ICUMS container clearances per quarter at Tema Port with strong Excel landed-cost reconciliation.',
    matchedSkillsCount: 2,
    status: 'shortlisted',
    history: [
      { status: 'applied', at: '2026-11-01T12:15:00.000Z', byUid: 'cand-akosua-01' },
      { status: 'shortlisted', at: '2026-11-02T09:40:00.000Z', byUid: 'emp-kwabena-01' }
    ],
    createdAt: '2026-11-01T12:15:00.000Z',
    updatedAt: '2026-11-02T09:40:00.000Z'
  }
];

export const SEED_VERIFICATION_RECORDS: EmployerVerificationRecord[] = [
  {
    id: 'ver-spintex-01',
    employerId: 'emp-unverified-agency',
    submittedByUid: 'emp-pending-04',
    registrationNumber: 'BN9910234',
    businessLandmark: '2nd Floor, Coastal Junction Plaza off Spintex Road, Accra',
    status: 'pending',
    createdAt: '2026-11-01T15:05:00.000Z',
    updatedAt: '2026-11-01T15:05:00.000Z'
  }
];

export const SEED_FRAUD_REPORTS: FraudReport[] = [
  {
    id: 'fr-001',
    reporterUid: 'cand-akosua-01',
    employerId: 'emp-unverified-agency',
    employerName: 'Spintex Rapid Recruit Consult',
    reasonCategory: 'recruitment_fee_demand',
    details:
      'Caller claiming to represent this agency on WhatsApp asked for GHS 150.00 medical screening fee before interview. Submitted for human verification.',
    demandedFeePesewas: 15_000,
    status: 'pending_review',
    createdAt: '2026-11-02T14:20:00.000Z',
    updatedAt: '2026-11-02T14:20:00.000Z'
  }
];

export const SEED_AUDIT_LOGS: AdminAuditLog[] = [
  {
    id: 'aud-001',
    actorUid: 'mod-efua-01',
    action: 'VERIFY_EMPLOYER',
    targetCollection: 'employers',
    targetId: 'emp-volta-cold',
    summary: 'Verified ORC certificate CS184920221 and Tema Heavy Industrial Area cold-store office.',
    createdAt: '2026-10-12T12:00:00.000Z'
  }
];
