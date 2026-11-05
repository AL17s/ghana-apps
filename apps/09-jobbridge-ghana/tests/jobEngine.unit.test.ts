import { describe, expect, it } from 'vitest';
import {
  compareCvWithJobDeterministic,
  filterVisiblePublicJobs,
  validateSalaryBandPesewas
} from '../src/domain/jobEngine';
import { EmployerProfile, JobPosting } from '../src/types';

describe('JobBridge Ghana — Deterministic Job & Private CV Engine', () => {
  const verifiedEmployer: EmployerProfile = {
    id: 'emp-1',
    ownerUid: 'owner-1',
    companyName: 'Tema Harbour Logistics Ltd',
    registrationNumber: 'CS100200300',
    industry: 'Logistics',
    city: 'Tema',
    hrEmail: 'hr@temaharbour.com.gh',
    hrPhone: '0302112233',
    verificationStatus: 'verified',
    updatedAt: '2026-11-01T10:00:00.000Z'
  };

  const pendingEmployer: EmployerProfile = {
    ...verifiedEmployer,
    id: 'emp-2',
    verificationStatus: 'pending'
  };

  const baseJob: JobPosting = {
    id: 'job-1',
    employerId: 'emp-1',
    employerName: 'Tema Harbour Logistics Ltd',
    employerVerified: true,
    postedByUid: 'owner-1',
    title: 'Port Operations Coordinator',
    city: 'Tema',
    workMode: 'on-site',
    employmentType: 'full-time',
    salaryMinPesewas: 500_000,
    salaryMaxPesewas: 700_000,
    requiredSkills: ['ICUMS Clearing', 'Excel Modelling', 'Cold-Chain Fleet'],
    description: 'Manage port clearance and cold-chain fleet dispatch.',
    expiresAtDate: '2026-12-31',
    status: 'published',
    createdAt: '2026-11-01T10:00:00.000Z',
    updatedAt: '2026-11-01T10:00:00.000Z'
  };

  it('hides jobs from unverified employers, drafts, and expired listings', () => {
    const unverifiedJob: JobPosting = {
      ...baseJob,
      id: 'job-unverified',
      employerId: 'emp-2',
      employerVerified: true // even if client attempts to spoof flag, employer lookup blocks it
    };
    const expiredJob: JobPosting = {
      ...baseJob,
      id: 'job-expired',
      expiresAtDate: '2026-10-01'
    };

    const visible = filterVisiblePublicJobs(
      [baseJob, unverifiedJob, expiredJob],
      { 'emp-1': verifiedEmployer, 'emp-2': pendingEmployer },
      '2026-11-03'
    );

    expect(visible.map((j) => j.id)).toEqual(['job-1']);
  });

  it('compares candidate CV against job skills without fabricating missing qualifications', () => {
    const result = compareCvWithJobDeterministic(
      baseJob,
      'Experienced coordinator in Tema handling ICUMS Clearing and container documentation.',
      ['Excel Modelling']
    );

    expect(result.matchedSkills).toEqual(['ICUMS Clearing', 'Excel Modelling']);
    expect(result.missingSkills).toEqual(['Cold-Chain Fleet']);
    expect(result.matchPercentage).toBe(67);
    expect(result.interviewPracticeQuestions.length).toBeGreaterThanOrEqual(3);
  });

  it('validates integer-pesewa salary bands strictly', () => {
    expect(validateSalaryBandPesewas(400_000, 600_000)).toBeNull();
    expect(validateSalaryBandPesewas(600_000, 400_000)).toMatch(/cannot exceed/);
    expect(validateSalaryBandPesewas(-100, 400_000)).toMatch(/greater than GHS 0/);
    expect(validateSalaryBandPesewas(400_000.5, 600_000)).toMatch(/whole pesewa integers/);
  });
});
