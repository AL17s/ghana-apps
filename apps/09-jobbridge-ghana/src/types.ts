export type JobBridgeRole = 'candidate' | 'employer' | 'moderator' | 'administrator';

export type EmployerVerificationStatus = 'pending' | 'verified' | 'suspended';

export type JobWorkMode = 'on-site' | 'hybrid' | 'remote';
export type JobEmploymentType = 'full-time' | 'contract' | 'national-service' | 'internship';
export type JobStatus = 'draft' | 'published' | 'expired' | 'archived';

export type ApplicationStatus =
  | 'applied'
  | 'shortlisted'
  | 'interviewing'
  | 'offered'
  | 'rejected'
  | 'withdrawn';

export type FraudReportStatus =
  | 'pending_review'
  | 'under_investigation'
  | 'action_taken'
  | 'dismissed';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: JobBridgeRole;
  location: string;
  createdAt: string;
  updatedAt: string;
}

export interface CandidateProfile {
  uid: string;
  fullName: string;
  headline: string;
  city: string;
  phone: string;
  yearsExperience: number;
  skills: string[];
  educationSummary: string;
  updatedAt: string;
}

export interface PrivateCvRecord {
  candidateUid: string;
  rawCvText: string;
  extractedSkills: string[];
  targetRole: string;
  updatedAt: string;
}

export interface EmployerProfile {
  id: string;
  ownerUid: string;
  companyName: string;
  registrationNumber: string;
  industry: string;
  city: string;
  hrEmail: string;
  hrPhone: string;
  verificationStatus: EmployerVerificationStatus;
  verifiedAt?: string;
  updatedAt: string;
}

export interface EmployerUserRecord {
  id: string;
  employerId: string;
  uid: string;
  memberRole: 'owner' | 'recruiter';
  createdAt: string;
}

export interface JobPosting {
  id: string;
  employerId: string;
  employerName: string;
  employerVerified: boolean;
  postedByUid: string;
  title: string;
  city: string;
  workMode: JobWorkMode;
  employmentType: JobEmploymentType;
  salaryMinPesewas: number;
  salaryMaxPesewas: number;
  requiredSkills: string[];
  description: string;
  expiresAtDate: string; // YYYY-MM-DD in Africa/Accra
  status: JobStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ApplicationHistoryEntry {
  status: ApplicationStatus;
  at: string;
  byUid: string;
}

export interface JobApplication {
  id: string;
  jobId: string;
  jobTitle: string;
  employerId: string;
  employerName: string;
  candidateUid: string;
  candidateName: string;
  coverNote: string;
  matchedSkillsCount: number;
  status: ApplicationStatus;
  history: ApplicationHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface SavedJobRecord {
  id: string;
  uid: string;
  jobId: string;
  savedAt: string;
}

export interface SkillCatalogueItem {
  id: string;
  name: string;
  category: string;
}

export interface FraudReport {
  id: string;
  reporterUid: string;
  employerId: string;
  employerName: string;
  jobId?: string;
  reasonCategory: 'recruitment_fee_demand' | 'impersonation' | 'fake_address' | 'misleading_terms';
  details: string;
  demandedFeePesewas: number;
  status: FraudReportStatus;
  moderatorNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface EmployerVerificationRecord {
  id: string;
  employerId: string;
  submittedByUid: string;
  registrationNumber: string;
  businessLandmark: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewerUid?: string;
  reviewNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAuditLog {
  id: string;
  actorUid: string;
  action: string;
  targetCollection: string;
  targetId: string;
  summary: string;
  createdAt: string;
}

export interface CvComparisonResult {
  jobId: string;
  jobTitle: string;
  matchedSkills: string[];
  missingSkills: string[];
  matchPercentage: number;
  interviewPracticeQuestions: string[];
  providerLabel: string;
}
