# Data Model — JobBridge Ghana

## Firestore Collections
1. `users/{uid}`: `{ uid, email, displayName, role: 'candidate' | 'employer' | 'moderator' | 'administrator', location, createdAt, updatedAt }`
2. `candidate_profiles/{uid}`: `{ uid, fullName, headline, city, phone, yearsExperience, skills: string[], educationSummary, updatedAt }`
3. `cv_records/{uid}` (**Strictly Private to Candidate**): `{ candidateUid, rawCvText, extractedSkills: string[], targetRole, updatedAt }`
4. `employers/{employerId}`: `{ id, ownerUid, companyName, registrationNumber, industry, city, hrEmail, hrPhone, verificationStatus: 'pending' | 'verified' | 'suspended', verifiedAt, updatedAt }`
5. `employer_users/{id}` (`{employerId}_{uid}`): `{ id, employerId, uid, memberRole: 'owner' | 'recruiter', createdAt }`
6. `jobs/{jobId}`: `{ id, employerId, employerName, employerVerified: boolean, postedByUid, title, city, workMode, employmentType, salaryMinPesewas: int, salaryMaxPesewas: int, requiredSkills: string[], description, expiresAtDate: 'YYYY-MM-DD', status: 'draft' | 'published' | 'expired' | 'archived', createdAt, updatedAt }`
7. `applications/{appId}` (`{candidateUid}_{jobId}`): `{ id, jobId, jobTitle, employerId, employerName, candidateUid, candidateName, coverNote, matchedSkillsCount: int, status: 'applied' | 'shortlisted' | 'interviewing' | 'offered' | 'rejected' | 'withdrawn', history: Array<{ status, at, byUid }>, createdAt, updatedAt }`
8. `saved_jobs/{savedId}` (`{uid}_{jobId}`): `{ id, uid, jobId, savedAt }`
9. `skills/{skillId}`: `{ id, name, category }`
10. `fraud_reports/{reportId}`: `{ id, reporterUid, employerId, employerName, jobId, reasonCategory, details, demandedFeePesewas: int, status: 'pending_review' | 'under_investigation' | 'action_taken' | 'dismissed', moderatorNote, createdAt, updatedAt }`
11. `verification_records/{recordId}`: `{ id, employerId, submittedByUid, registrationNumber, businessLandmark, status: 'pending' | 'approved' | 'rejected', reviewerUid, reviewNote, createdAt, updatedAt }`
12. `audit_logs/{logId}`: `{ id, actorUid, action, targetCollection, targetId, summary, createdAt }`
