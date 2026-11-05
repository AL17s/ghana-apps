import {
  deterministicSubmissionId,
  generateRandomId,
  nowISO,
  todayAccraDate
} from '@ghana-apps/core';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where
} from 'firebase/firestore';
import {
  SEED_APPLICATIONS,
  SEED_AUDIT_LOGS,
  SEED_CANDIDATE_PROFILES,
  SEED_EMPLOYERS,
  SEED_FRAUD_REPORTS,
  SEED_JOBS,
  SEED_PRIVATE_CV_RECORDS,
  SEED_SAVED_JOBS,
  SEED_SKILLS,
  SEED_USERS,
  SEED_VERIFICATION_RECORDS
} from '../data/seedData';
import {
  extractSkillsFromCvText,
  filterVisiblePublicJobs,
  validateSalaryBandPesewas
} from '../domain/jobEngine';
import {
  AdminAuditLog,
  ApplicationStatus,
  CandidateProfile,
  EmployerProfile,
  EmployerVerificationRecord,
  FraudReport,
  FraudReportStatus,
  JobApplication,
  JobBridgeRole,
  JobEmploymentType,
  JobPosting,
  JobStatus,
  JobWorkMode,
  PrivateCvRecord,
  SavedJobRecord,
  SkillCatalogueItem,
  UserProfile
} from '../types';
import { getFirebaseBundle } from './firebaseClient';

export interface JobBridgeSnapshot {
  dataMode: 'firebase' | 'local-demo';
  currentUser: UserProfile;
  candidateProfile: CandidateProfile;
  privateCv: PrivateCvRecord;
  employers: EmployerProfile[];
  allJobs: JobPosting[];
  visiblePublicJobs: JobPosting[];
  savedJobs: SavedJobRecord[];
  applications: JobApplication[];
  skillsCatalogue: SkillCatalogueItem[];
  verificationRecords: EmployerVerificationRecord[];
  fraudReports: FraudReport[];
  auditLogs: AdminAuditLog[];
}

const LOCAL_STORAGE_KEY = 'jobbridge_gh_demo_state_v1';

interface LocalStoreState {
  activeRole: JobBridgeRole;
  users: Record<string, UserProfile>;
  candidateProfiles: Record<string, CandidateProfile>;
  cvRecords: Record<string, PrivateCvRecord>;
  employers: EmployerProfile[];
  jobs: JobPosting[];
  savedJobs: SavedJobRecord[];
  applications: JobApplication[];
  verificationRecords: EmployerVerificationRecord[];
  fraudReports: FraudReport[];
  auditLogs: AdminAuditLog[];
}

function defaultUidForRole(role: JobBridgeRole): string {
  switch (role) {
    case 'employer':
      return 'emp-kwabena-01';
    case 'moderator':
      return 'mod-efua-01';
    case 'administrator':
      return 'admin-kofi-01';
    case 'candidate':
    default:
      return 'cand-akosua-01';
  }
}

function loadLocalStore(): LocalStoreState {
  if (typeof window !== 'undefined') {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      try {
        return JSON.parse(raw) as LocalStoreState;
      } catch {
        // reset corrupted local state
      }
    }
  }
  return {
    activeRole: 'candidate',
    users: structuredClone(SEED_USERS),
    candidateProfiles: structuredClone(SEED_CANDIDATE_PROFILES),
    cvRecords: structuredClone(SEED_PRIVATE_CV_RECORDS),
    employers: structuredClone(SEED_EMPLOYERS),
    jobs: structuredClone(SEED_JOBS),
    savedJobs: structuredClone(SEED_SAVED_JOBS),
    applications: structuredClone(SEED_APPLICATIONS),
    verificationRecords: structuredClone(SEED_VERIFICATION_RECORDS),
    fraudReports: structuredClone(SEED_FRAUD_REPORTS),
    auditLogs: structuredClone(SEED_AUDIT_LOGS)
  };
}

function saveLocalStore(state: LocalStoreState): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  }
}

export const jobService = {
  async loadSnapshot(preferredDemoRole?: JobBridgeRole): Promise<JobBridgeSnapshot> {
    const bundle = getFirebaseBundle();
    const today = todayAccraDate();

    if (bundle && bundle.auth.currentUser) {
      const uid = bundle.auth.currentUser.uid;
      const userSnap = await getDoc(doc(bundle.db, 'users', uid));
      const now = nowISO();
      const currentUser: UserProfile = userSnap.exists()
        ? (userSnap.data() as UserProfile)
        : {
            uid,
            email: bundle.auth.currentUser.email || 'candidate@jobbridge.org.gh',
            displayName: bundle.auth.currentUser.displayName || 'Ghana Job Seeker',
            role: 'candidate',
            location: 'Accra',
            createdAt: now,
            updatedAt: now
          };

      if (!userSnap.exists()) {
        await setDoc(doc(bundle.db, 'users', uid), currentUser);
      }

      const [candSnap, cvSnap, empSnap, jobsSnap, savedSnap, appSnap] = await Promise.all([
        getDoc(doc(bundle.db, 'candidate_profiles', uid)),
        getDoc(doc(bundle.db, 'cv_records', uid)),
        getDocs(query(collection(bundle.db, 'employers'), limit(50))),
        getDocs(
          query(
            collection(bundle.db, 'jobs'),
            where('employerVerified', '==', true),
            where('status', '==', 'published'),
            limit(50)
          )
        ),
        getDocs(query(collection(bundle.db, 'saved_jobs'), where('uid', '==', uid), limit(50))),
        getDocs(
          query(
            collection(bundle.db, 'applications'),
            where('candidateUid', '==', uid),
            orderBy('updatedAt', 'desc'),
            limit(50)
          )
        )
      ]);

      const employers = empSnap.docs.map((d) => d.data() as EmployerProfile);
      const employersById = Object.fromEntries(employers.map((e) => [e.id, e]));
      const allJobs = jobsSnap.docs.map((d) => d.data() as JobPosting);
      const visiblePublicJobs = filterVisiblePublicJobs(allJobs, employersById, today);

      const isStaff = currentUser.role === 'moderator' || currentUser.role === 'administrator';
      let verificationRecords: EmployerVerificationRecord[] = [];
      let fraudReports: FraudReport[] = [];
      let auditLogs: AdminAuditLog[] = [];

      if (isStaff) {
        const [verSnap, fraudSnap, auditSnap] = await Promise.all([
          getDocs(query(collection(bundle.db, 'verification_records'), limit(50))),
          getDocs(query(collection(bundle.db, 'fraud_reports'), limit(50))),
          getDocs(query(collection(bundle.db, 'audit_logs'), limit(50)))
        ]);
        verificationRecords = verSnap.docs.map((d) => d.data() as EmployerVerificationRecord);
        fraudReports = fraudSnap.docs.map((d) => d.data() as FraudReport);
        auditLogs = auditSnap.docs.map((d) => d.data() as AdminAuditLog);
      }

      return {
        dataMode: 'firebase',
        currentUser,
        candidateProfile: candSnap.exists()
          ? (candSnap.data() as CandidateProfile)
          : {
              uid,
              fullName: currentUser.displayName,
              headline: 'Professional in Ghana',
              city: currentUser.location,
              phone: '0240000000',
              yearsExperience: 1,
              skills: [],
              educationSummary: '',
              updatedAt: now
            },
        privateCv: cvSnap.exists()
          ? (cvSnap.data() as PrivateCvRecord)
          : {
              candidateUid: uid,
              rawCvText: '',
              extractedSkills: [],
              targetRole: '',
              updatedAt: now
            },
        employers,
        allJobs,
        visiblePublicJobs,
        savedJobs: savedSnap.docs.map((d) => d.data() as SavedJobRecord),
        applications: appSnap.docs.map((d) => d.data() as JobApplication),
        skillsCatalogue: SEED_SKILLS,
        verificationRecords,
        fraudReports,
        auditLogs
      };
    }

    const store = loadLocalStore();
    if (preferredDemoRole && preferredDemoRole !== store.activeRole) {
      store.activeRole = preferredDemoRole;
      saveLocalStore(store);
    }

    const activeUid = defaultUidForRole(store.activeRole);
    const currentUser = store.users[activeUid] ?? SEED_USERS['cand-akosua-01'];
    const candUid = 'cand-akosua-01';
    const employersById = Object.fromEntries(store.employers.map((e) => [e.id, e]));
    const visiblePublicJobs = filterVisiblePublicJobs(store.jobs, employersById, today);

    return {
      dataMode: 'local-demo',
      currentUser,
      candidateProfile: store.candidateProfiles[candUid],
      privateCv: store.cvRecords[candUid],
      employers: store.employers,
      allJobs: store.jobs,
      visiblePublicJobs,
      savedJobs: store.savedJobs.filter((s) => s.uid === candUid),
      applications: store.applications,
      skillsCatalogue: SEED_SKILLS,
      verificationRecords: store.verificationRecords,
      fraudReports: store.fraudReports,
      auditLogs: store.auditLogs
    };
  },

  async toggleSaveJob(uid: string, jobId: string): Promise<boolean> {
    const recordId = deterministicSubmissionId('sav', [uid, jobId]).replace(/^sav_/, `${uid}_${jobId}_`).slice(0, 0) || `${uid}_${jobId}`;
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      const ref = doc(bundle.db, 'saved_jobs', recordId);
      const existing = await getDoc(ref);
      if (existing.exists()) {
        await deleteDoc(ref);
        return false;
      }
      await setDoc(ref, {
        id: recordId,
        uid,
        jobId,
        savedAt: nowISO()
      } satisfies SavedJobRecord);
      return true;
    }

    const store = loadLocalStore();
    const idx = store.savedJobs.findIndex((s) => s.id === recordId);
    if (idx >= 0) {
      store.savedJobs.splice(idx, 1);
      saveLocalStore(store);
      return false;
    }
    store.savedJobs.unshift({
      id: recordId,
      uid: 'cand-akosua-01',
      jobId,
      savedAt: nowISO()
    });
    saveLocalStore(store);
    return true;
  },

  async saveCandidateProfile(profile: CandidateProfile): Promise<CandidateProfile> {
    const updated: CandidateProfile = { ...profile, updatedAt: nowISO() };
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await setDoc(doc(bundle.db, 'candidate_profiles', updated.uid), updated);
      return updated;
    }
    const store = loadLocalStore();
    store.candidateProfiles[updated.uid] = updated;
    saveLocalStore(store);
    return updated;
  },

  async savePrivateCvRecord(
    candidateUid: string,
    targetRole: string,
    rawCvText: string
  ): Promise<PrivateCvRecord> {
    const extractedSkills = extractSkillsFromCvText(
      rawCvText,
      SEED_SKILLS.map((s) => s.name)
    );
    const record: PrivateCvRecord = {
      candidateUid,
      targetRole: targetRole.trim(),
      rawCvText: rawCvText.trim(),
      extractedSkills,
      updatedAt: nowISO()
    };

    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await setDoc(doc(bundle.db, 'cv_records', candidateUid), record);
      return record;
    }

    const store = loadLocalStore();
    store.cvRecords[candidateUid] = record;
    saveLocalStore(store);
    return record;
  },

  async submitApplication(input: {
    candidateUid: string;
    candidateName: string;
    job: JobPosting;
    coverNote: string;
    matchedSkillsCount: number;
  }): Promise<JobApplication> {
    const now = nowISO();
    const appId = `${input.candidateUid}_${input.job.id}`;
    const application: JobApplication = {
      id: appId,
      jobId: input.job.id,
      jobTitle: input.job.title,
      employerId: input.job.employerId,
      employerName: input.job.employerName,
      candidateUid: input.candidateUid,
      candidateName: input.candidateName,
      coverNote: input.coverNote.trim(),
      matchedSkillsCount: input.matchedSkillsCount,
      status: 'applied',
      history: [{ status: 'applied', at: now, byUid: input.candidateUid }],
      createdAt: now,
      updatedAt: now
    };

    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      const ref = doc(bundle.db, 'applications', appId);
      const existing = await getDoc(ref);
      if (existing.exists()) {
        throw new Error('You have already applied to this verified role.');
      }
      await setDoc(ref, application);
      return application;
    }

    const store = loadLocalStore();
    if (store.applications.some((a) => a.id === appId)) {
      throw new Error('You have already applied to this verified role.');
    }
    store.applications.unshift(application);
    saveLocalStore(store);
    return application;
  },

  async updateApplicationStatus(
    applicationId: string,
    nextStatus: ApplicationStatus,
    actorUid: string
  ): Promise<void> {
    const now = nowISO();
    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      const ref = doc(bundle.db, 'applications', applicationId);
      const snap = await getDoc(ref);
      if (!snap.exists()) throw new Error('Application not found.');
      const existing = snap.data() as JobApplication;
      await updateDoc(ref, {
        status: nextStatus,
        updatedAt: now,
        history: [...existing.history, { status: nextStatus, at: now, byUid: actorUid }]
      });
      return;
    }

    const store = loadLocalStore();
    const app = store.applications.find((a) => a.id === applicationId);
    if (!app) throw new Error('Application not found.');
    app.status = nextStatus;
    app.updatedAt = now;
    app.history.push({ status: nextStatus, at: now, byUid: actorUid });
    saveLocalStore(store);
  },

  async submitEmployerVerification(input: {
    ownerUid: string;
    companyName: string;
    registrationNumber: string;
    industry: string;
    city: string;
    hrEmail: string;
    hrPhone: string;
    businessLandmark: string;
  }): Promise<EmployerProfile> {
    const now = nowISO();
    const employerId = deterministicSubmissionId('emp', [
      input.ownerUid,
      input.registrationNumber.toUpperCase()
    ]);

    const employer: EmployerProfile = {
      id: employerId,
      ownerUid: input.ownerUid,
      companyName: input.companyName.trim(),
      registrationNumber: input.registrationNumber.trim().toUpperCase(),
      industry: input.industry.trim(),
      city: input.city.trim(),
      hrEmail: input.hrEmail.trim(),
      hrPhone: input.hrPhone.trim(),
      verificationStatus: 'pending',
      updatedAt: now
    };

    const verRecord: EmployerVerificationRecord = {
      id: generateRandomId('ver'),
      employerId,
      submittedByUid: input.ownerUid,
      registrationNumber: employer.registrationNumber,
      businessLandmark: input.businessLandmark.trim(),
      status: 'pending',
      createdAt: now,
      updatedAt: now
    };

    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await setDoc(doc(bundle.db, 'employers', employerId), employer);
      await setDoc(doc(bundle.db, 'employer_users', `${employerId}_${input.ownerUid}`), {
        id: `${employerId}_${input.ownerUid}`,
        employerId,
        uid: input.ownerUid,
        memberRole: 'owner',
        createdAt: now
      });
      await setDoc(doc(bundle.db, 'verification_records', verRecord.id), verRecord);
      return employer;
    }

    const store = loadLocalStore();
    const existingIdx = store.employers.findIndex((e) => e.id === employerId);
    if (existingIdx >= 0) {
      store.employers[existingIdx] = employer;
    } else {
      store.employers.unshift(employer);
    }
    store.verificationRecords.unshift(verRecord);
    saveLocalStore(store);
    return employer;
  },

  async postJob(input: {
    employer: EmployerProfile;
    postedByUid: string;
    title: string;
    city: string;
    workMode: JobWorkMode;
    employmentType: JobEmploymentType;
    salaryMinPesewas: number;
    salaryMaxPesewas: number;
    requiredSkills: string[];
    description: string;
    expiresAtDate: string;
  }): Promise<JobPosting> {
    const salaryErr = validateSalaryBandPesewas(input.salaryMinPesewas, input.salaryMaxPesewas);
    if (salaryErr) {
      throw new Error(salaryErr);
    }

    const now = nowISO();
    const isVerified = input.employer.verificationStatus === 'verified';
    const status: JobStatus = isVerified ? 'published' : 'draft';

    const job: JobPosting = {
      id: generateRandomId('job'),
      employerId: input.employer.id,
      employerName: input.employer.companyName,
      employerVerified: isVerified,
      postedByUid: input.postedByUid,
      title: input.title.trim(),
      city: input.city.trim(),
      workMode: input.workMode,
      employmentType: input.employmentType,
      salaryMinPesewas: input.salaryMinPesewas,
      salaryMaxPesewas: input.salaryMaxPesewas,
      requiredSkills: input.requiredSkills,
      description: input.description.trim(),
      expiresAtDate: input.expiresAtDate,
      status,
      createdAt: now,
      updatedAt: now
    };

    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await setDoc(doc(bundle.db, 'jobs', job.id), job);
      return job;
    }

    const store = loadLocalStore();
    store.jobs.unshift(job);
    saveLocalStore(store);
    return job;
  },

  async submitFraudReport(input: {
    reporterUid: string;
    employerId: string;
    employerName: string;
    jobId?: string;
    reasonCategory: FraudReport['reasonCategory'];
    details: string;
    demandedFeePesewas: number;
  }): Promise<FraudReport> {
    const now = nowISO();
    const report: FraudReport = {
      id: generateRandomId('fr'),
      reporterUid: input.reporterUid,
      employerId: input.employerId,
      employerName: input.employerName,
      jobId: input.jobId,
      reasonCategory: input.reasonCategory,
      details: input.details.trim(),
      demandedFeePesewas: Math.max(0, Math.round(input.demandedFeePesewas)),
      status: 'pending_review',
      createdAt: now,
      updatedAt: now
    };

    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await setDoc(doc(bundle.db, 'fraud_reports', report.id), report);
      return report;
    }

    const store = loadLocalStore();
    store.fraudReports.unshift(report);
    saveLocalStore(store);
    return report;
  },

  async moderateEmployerVerification(
    employerId: string,
    decision: 'verified' | 'suspended',
    actorUid: string,
    note: string
  ): Promise<void> {
    const now = nowISO();
    const audit: AdminAuditLog = {
      id: generateRandomId('aud'),
      actorUid,
      action: decision === 'verified' ? 'VERIFY_EMPLOYER' : 'SUSPEND_EMPLOYER',
      targetCollection: 'employers',
      targetId: employerId,
      summary: note.trim() || `Employer status set to ${decision}`,
      createdAt: now
    };

    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await updateDoc(doc(bundle.db, 'employers', employerId), {
        verificationStatus: decision,
        verifiedAt: decision === 'verified' ? now : null,
        updatedAt: now
      });
      await setDoc(doc(bundle.db, 'audit_logs', audit.id), audit);
      return;
    }

    const store = loadLocalStore();
    const emp = store.employers.find((e) => e.id === employerId);
    if (emp) {
      emp.verificationStatus = decision;
      if (decision === 'verified') emp.verifiedAt = now;
      emp.updatedAt = now;
    }
    for (const j of store.jobs) {
      if (j.employerId === employerId) {
        j.employerVerified = decision === 'verified';
        if (decision === 'suspended' && j.status === 'published') {
          j.status = 'archived';
        }
      }
    }
    for (const v of store.verificationRecords) {
      if (v.employerId === employerId && v.status === 'pending') {
        v.status = decision === 'verified' ? 'approved' : 'rejected';
        v.reviewerUid = actorUid;
        v.reviewNote = note;
        v.updatedAt = now;
      }
    }
    store.auditLogs.unshift(audit);
    saveLocalStore(store);
  },

  async reviewFraudReport(
    reportId: string,
    nextStatus: FraudReportStatus,
    moderatorNote: string,
    actorUid: string
  ): Promise<void> {
    const now = nowISO();
    const audit: AdminAuditLog = {
      id: generateRandomId('aud'),
      actorUid,
      action: 'REVIEW_FRAUD_REPORT',
      targetCollection: 'fraud_reports',
      targetId: reportId,
      summary: `${nextStatus}: ${moderatorNote.trim()}`,
      createdAt: now
    };

    const bundle = getFirebaseBundle();
    if (bundle && bundle.auth.currentUser) {
      await updateDoc(doc(bundle.db, 'fraud_reports', reportId), {
        status: nextStatus,
        moderatorNote: moderatorNote.trim(),
        updatedAt: now
      });
      await setDoc(doc(bundle.db, 'audit_logs', audit.id), audit);
      return;
    }

    const store = loadLocalStore();
    const report = store.fraudReports.find((r) => r.id === reportId);
    if (report) {
      report.status = nextStatus;
      report.moderatorNote = moderatorNote.trim();
      report.updatedAt = now;
    }
    store.auditLogs.unshift(audit);
    saveLocalStore(store);
  },

  async archiveExpiredJobs(actorUid: string): Promise<number> {
    const today = todayAccraDate();
    const now = nowISO();
    const store = loadLocalStore();
    let count = 0;
    for (const job of store.jobs) {
      if (job.status === 'published' && job.expiresAtDate < today) {
        job.status = 'expired';
        job.updatedAt = now;
        count += 1;
      }
    }
    if (count > 0) {
      store.auditLogs.unshift({
        id: generateRandomId('aud'),
        actorUid,
        action: 'CLEANUP_EXPIRED_JOBS',
        targetCollection: 'jobs',
        targetId: 'batch',
        summary: `Marked ${count} expired job(s) as expired on ${today}.`,
        createdAt: now
      });
      saveLocalStore(store);
    }
    return count;
  }
};
