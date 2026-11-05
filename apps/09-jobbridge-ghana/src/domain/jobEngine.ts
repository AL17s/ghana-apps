import { CvComparisonResult, EmployerProfile, JobPosting } from '../types';

export function normalizeSkillToken(skill: string): string {
  return skill.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function isJobExpiredOnAccraDate(expiresAtDate: string, todayAccraDateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(expiresAtDate) || !/^\d{4}-\d{2}-\d{2}$/.test(todayAccraDateStr)) {
    return true;
  }
  return expiresAtDate < todayAccraDateStr;
}

/**
 * JobBridge Ghana Rule #1:
 * Employers MUST be verified before their jobs appear on the public feed,
 * and expired/draft/archived jobs must not appear as active public listings.
 */
export function filterVisiblePublicJobs(
  jobs: JobPosting[],
  employersById: Record<string, EmployerProfile | undefined>,
  todayAccraDateStr: string
): JobPosting[] {
  return jobs.filter((job) => {
    if (job.status !== 'published') return false;
    if (!job.employerVerified) return false;
    const employer = employersById[job.employerId];
    if (employer && employer.verificationStatus !== 'verified') return false;
    if (isJobExpiredOnAccraDate(job.expiresAtDate, todayAccraDateStr)) return false;
    return true;
  });
}

export function validateSalaryBandPesewas(minPesewas: number, maxPesewas: number): string | null {
  if (!Number.isInteger(minPesewas) || !Number.isInteger(maxPesewas)) {
    return 'Salary amounts must be whole pesewa integers.';
  }
  if (minPesewas <= 0 || maxPesewas <= 0) {
    return 'Salary band must be greater than GHS 0.00.';
  }
  if (minPesewas > maxPesewas) {
    return 'Minimum salary cannot exceed maximum salary.';
  }
  if (maxPesewas > 50_000_000) {
    return 'Monthly salary band exceeds reasonable platform limit (GHS 500,000).';
  }
  return null;
}

/**
 * Deterministic grounded CV vs Job comparator:
 * Extracts only skills explicitly present in candidate's CV text or declared skills list.
 * Never fabricates qualifications or declares an employer fraudulent.
 */
export function extractSkillsFromCvText(rawCvText: string, catalogueSkills: string[]): string[] {
  const loweredCv = ` ${rawCvText.toLowerCase()} `;
  const found = new Set<string>();
  for (const rawSkill of catalogueSkills) {
    const clean = rawSkill.trim();
    if (!clean) continue;
    const normalized = normalizeSkillToken(clean);
    if (loweredCv.includes(normalized)) {
      found.add(clean);
    }
  }
  return Array.from(found);
}

export function compareCvWithJobDeterministic(
  job: Pick<JobPosting, 'id' | 'title' | 'requiredSkills' | 'city'>,
  rawCvText: string,
  declaredCandidateSkills: string[]
): CvComparisonResult {
  const normalizedCv = rawCvText.toLowerCase();
  const normalizedDeclared = new Set(declaredCandidateSkills.map(normalizeSkillToken));

  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const reqSkill of job.requiredSkills) {
    const token = normalizeSkillToken(reqSkill);
    if (!token) continue;
    if (normalizedDeclared.has(token) || normalizedCv.includes(token)) {
      matchedSkills.push(reqSkill);
    } else {
      missingSkills.push(reqSkill);
    }
  }

  const totalRequired = matchedSkills.length + missingSkills.length;
  const matchPercentage =
    totalRequired === 0 ? 100 : Math.round((matchedSkills.length / totalRequired) * 100);

  const interviewPracticeQuestions: string[] = [
    `Walk us through a concrete example from your CV demonstrating ${
      matchedSkills[0] ?? 'core operational reliability'
    } for this ${job.title} role in ${job.city}.`,
    missingSkills.length > 0
      ? `Our role requires ${missingSkills.slice(0, 2).join(' and ')}, which are not yet highlighted on your CV. How have you approached learning adjacent tools or workflows on the job?`
      : `Your CV covers all listed skills for ${job.title}. Which project outcome had the biggest measurable impact on your team or customers in Ghana?`,
    `Using the STAR method (Situation, Task, Action, Result), describe how you handle tight deadlines or resource constraints without compromising accuracy.`
  ];

  return {
    jobId: job.id,
    jobTitle: job.title,
    matchedSkills,
    missingSkills,
    matchPercentage,
    interviewPracticeQuestions,
    providerLabel: 'Deterministic Grounded Matcher (Local Private Mode — Zero External API)'
  };
}
