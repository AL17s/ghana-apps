import {
  AppShell,
  ConfirmDialog,
  EmptyState,
  LoadingState,
  PageHeader,
  StatCard,
  formatAccraDate,
  formatAccraDateTime,
  formatGHS,
  isValidGhanaPhone,
  tryParseGHSToPesewas,
  todayAccraDate,
  useOnlineStatus
} from '@ghana-apps/core';
import {
  AlertTriangle,
  Bookmark,
  Briefcase,
  Building2,
  CheckCircle2,
  ClipboardList,
  FileText,
  Filter,
  Lock,
  PlusCircle,
  ShieldAlert,
  ShieldCheck,
  UserCheck
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { BrowserRouter, HashRouter, useLocation, useNavigate } from 'react-router-dom';
import { NavItem } from '@ghana-apps/core';
import { cvCoachService } from './services/cvCoachService';
import { JobBridgeSnapshot, jobService } from './services/jobService';
import {
  ApplicationStatus,
  CvComparisonResult,
  FraudReport,
  FraudReportStatus,
  JobBridgeRole,
  JobEmploymentType,
  JobWorkMode
} from './types';

const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter;

type RouteId =
  | 'feed'
  | 'search'
  | 'details'
  | 'candidate-profile'
  | 'cv-profile'
  | 'saved'
  | 'applications'
  | 'employer-dashboard'
  | 'post-job'
  | 'employer-verification'
  | 'scam-report'
  | 'admin';

function Pill({
  label,
  tone = 'neutral'
}: {
  label: string;
  tone?: 'neutral' | 'success' | 'warning' | 'danger';
}) {
  const palette: Record<string, { bg: string; fg: string }> = {
    neutral: { bg: '#e2e8f0', fg: '#1e293b' },
    success: { bg: '#dcfce7', fg: '#166534' },
    warning: { bg: '#fef3c7', fg: '#92400e' },
    danger: { bg: '#fee2e2', fg: '#991b1b' }
  };
  const active = palette[tone] ?? palette.neutral;
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '0.2rem 0.6rem',
        borderRadius: '999px',
        fontSize: '0.76rem',
        fontWeight: 700,
        backgroundColor: active.bg,
        color: active.fg
      }}
    >
      {label}
    </span>
  );
}

function JobBridgeWorkspace() {
  const isOnline = useOnlineStatus();
  const location = useLocation();
  const navigate = useNavigate();
  const route = ((location.pathname.replace(/^\//, '') || 'feed') as RouteId);
  const setRoute = useCallback(
    (next: RouteId) => {
      navigate(next === 'feed' ? '/' : `/${next}`);
    },
    [navigate]
  );
  const [demoRole, setDemoRole] = useState<JobBridgeRole>('candidate');
  const [snapshot, setSnapshot] = useState<JobBridgeSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const [selectedJobId, setSelectedJobId] = useState<string>('job-tema-logistics-01');

  // Search & filters state
  const [searchTerm, setSearchTerm] = useState('');
  const [cityFilter, setCityFilter] = useState('ALL');
  const [modeFilter, setModeFilter] = useState<'ALL' | JobWorkMode>('ALL');
  const [minSalaryGhs, setMinSalaryGhs] = useState('');

  // Candidate profile state
  const [candHeadline, setCandHeadline] = useState('');
  const [candCity, setCandCity] = useState('');
  const [candPhone, setCandPhone] = useState('');
  const [candYears, setCandYears] = useState('3');
  const [candSkillsCsv, setCandSkillsCsv] = useState('');
  const [candEdu, setCandEdu] = useState('');

  // Private CV & comparison state
  const [cvTargetRole, setCvTargetRole] = useState('');
  const [cvRawText, setCvRawText] = useState('');
  const [comparisonJobId, setComparisonJobId] = useState('job-tema-logistics-01');
  const [comparisonResult, setComparisonResult] = useState<CvComparisonResult | null>(null);

  // Application cover note
  const [coverNote, setCoverNote] = useState(
    'Ready to contribute immediately with proven Ghana operations & reporting experience.'
  );

  // Post job state
  const [postEmployerId, setPostEmployerId] = useState('emp-volta-cold');
  const [postTitle, setPostTitle] = useState('');
  const [postCity, setPostCity] = useState('Accra');
  const [postMode, setPostMode] = useState<JobWorkMode>('on-site');
  const [postType, setPostType] = useState<JobEmploymentType>('full-time');
  const [postMinGhs, setPostMinGhs] = useState('4500');
  const [postMaxGhs, setPostMaxGhs] = useState('6500');
  const [postSkillsCsv, setPostSkillsCsv] = useState(
    'Port Clearing & ICUMS Logistics, Financial Modelling (Excel)'
  );
  const [postDesc, setPostDesc] = useState('');
  const [postExpiry, setPostExpiry] = useState('2027-03-31');

  // Employer verification form
  const [verCompany, setVerCompany] = useState('');
  const [verRegNo, setVerRegNo] = useState('');
  const [verIndustry, setVerIndustry] = useState('Logistics & Manufacturing');
  const [verCity, setVerCity] = useState('Tema Industrial Area');
  const [verEmail, setVerEmail] = useState('');
  const [verPhone, setVerPhone] = useState('0302112233');
  const [verLandmark, setVerLandmark] = useState('');

  // Scam report form
  const [fraudEmployerId, setFraudEmployerId] = useState('emp-unverified-agency');
  const [fraudCategory, setFraudCategory] =
    useState<FraudReport['reasonCategory']>('recruitment_fee_demand');
  const [fraudFeeGhs, setFraudFeeGhs] = useState('0');
  const [fraudDetails, setFraudDetails] = useState('');

  // Admin confirmation modal
  const [pendingSuspendEmployerId, setPendingSuspendEmployerId] = useState<string | null>(null);

  const reload = useCallback(
    async (roleOverride?: JobBridgeRole) => {
      setLoading(true);
      try {
        const data = await jobService.loadSnapshot(roleOverride ?? demoRole);
        setSnapshot(data);
        setCandHeadline(data.candidateProfile.headline);
        setCandCity(data.candidateProfile.city);
        setCandPhone(data.candidateProfile.phone);
        setCandYears(String(data.candidateProfile.yearsExperience));
        setCandSkillsCsv(data.candidateProfile.skills.join(', '));
        setCandEdu(data.candidateProfile.educationSummary);
        setCvTargetRole(data.privateCv.targetRole);
        setCvRawText(data.privateCv.rawCvText);
      } catch (err) {
        setFeedback({
          type: 'error',
          text: err instanceof Error ? err.message : 'Unable to load JobBridge Ghana workspace.'
        });
      } finally {
        setLoading(false);
      }
    },
    [demoRole]
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  const isStaff =
    snapshot?.currentUser.role === 'moderator' || snapshot?.currentUser.role === 'administrator';

  const savedJobIds = useMemo(
    () => new Set(snapshot?.savedJobs.map((s) => s.jobId) ?? []),
    [snapshot?.savedJobs]
  );

  const filteredJobs = useMemo(() => {
    if (!snapshot) return [];
    const minPesewas = minSalaryGhs.trim() ? (tryParseGHSToPesewas(minSalaryGhs) ?? 0) : 0;
    const q = searchTerm.trim().toLowerCase();
    return snapshot.visiblePublicJobs.filter((job) => {
      if (cityFilter !== 'ALL' && !job.city.toLowerCase().includes(cityFilter.toLowerCase())) {
        return false;
      }
      if (modeFilter !== 'ALL' && job.workMode !== modeFilter) {
        return false;
      }
      if (minPesewas > 0 && job.salaryMaxPesewas < minPesewas) {
        return false;
      }
      if (q) {
        const hay = `${job.title} ${job.employerName} ${job.city} ${job.requiredSkills.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [snapshot, searchTerm, cityFilter, modeFilter, minSalaryGhs]);

  const activeJob = useMemo(() => {
    if (!snapshot) return undefined;
    return (
      snapshot.visiblePublicJobs.find((j) => j.id === selectedJobId) ??
      snapshot.visiblePublicJobs[0]
    );
  }, [snapshot, selectedJobId]);

  useEffect(() => {
    if (!snapshot) return;
    const jobForCoach =
      snapshot.visiblePublicJobs.find((j) => j.id === comparisonJobId) ??
      snapshot.visiblePublicJobs[0];
    if (!jobForCoach) return;
    let active = true;
    void cvCoachService
      .compareCvToJob(jobForCoach, cvRawText, snapshot.candidateProfile.skills)
      .then((res) => {
        if (active) setComparisonResult(res);
      });
    return () => {
      active = false;
    };
  }, [snapshot, comparisonJobId, cvRawText]);

  async function handleRoleSwitch(nextRole: JobBridgeRole) {
    setDemoRole(nextRole);
    setFeedback(null);
    await reload(nextRole);
  }

  async function handleToggleSave(jobId: string) {
    if (!snapshot || busyAction) return;
    setBusyAction(true);
    setFeedback(null);
    try {
      const saved = await jobService.toggleSaveJob(snapshot.currentUser.uid, jobId);
      await reload();
      setFeedback({
        type: 'success',
        text: saved ? 'Saved job to your shortlist.' : 'Removed job from your shortlist.'
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setBusyAction(false);
    }
  }

  async function handleApply(e: FormEvent) {
    e.preventDefault();
    if (!snapshot || !activeJob || busyAction) return;
    if (coverNote.trim().length < 15) {
      setFeedback({ type: 'error', text: 'Please include a brief cover note (at least 15 chars).' });
      return;
    }
    setBusyAction(true);
    setFeedback(null);
    try {
      const comp = await cvCoachService.compareCvToJob(
        activeJob,
        snapshot.privateCv.rawCvText,
        snapshot.candidateProfile.skills
      );
      await jobService.submitApplication({
        candidateUid: snapshot.candidateProfile.uid,
        candidateName: snapshot.candidateProfile.fullName,
        job: activeJob,
        coverNote,
        matchedSkillsCount: comp.matchedSkills.length
      });
      await reload();
      setRoute('applications');
      setFeedback({
        type: 'success',
        text: `Application submitted to ${activeJob.employerName}. Your private raw CV workspace remains private.`
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not submit application.'
      });
    } finally {
      setBusyAction(false);
    }
  }

  async function handleSaveCandidateProfile(e: FormEvent) {
    e.preventDefault();
    if (!snapshot || busyAction) return;
    if (!isValidGhanaPhone(candPhone)) {
      setFeedback({
        type: 'error',
        text: 'Enter a valid 10-digit Ghana phone number (e.g. 0244112233).'
      });
      return;
    }
    const years = Number.parseInt(candYears, 10);
    if (Number.isNaN(years) || years < 0 || years > 50) {
      setFeedback({ type: 'error', text: 'Years of experience must be between 0 and 50.' });
      return;
    }
    setBusyAction(true);
    try {
      await jobService.saveCandidateProfile({
        uid: snapshot.candidateProfile.uid,
        fullName: snapshot.candidateProfile.fullName,
        headline: candHeadline.trim(),
        city: candCity.trim(),
        phone: candPhone.trim(),
        yearsExperience: years,
        skills: candSkillsCsv
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        educationSummary: candEdu.trim(),
        updatedAt: snapshot.candidateProfile.updatedAt
      });
      await reload();
      setFeedback({ type: 'success', text: 'Candidate profile updated.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setBusyAction(false);
    }
  }

  async function handleSavePrivateCv(e: FormEvent) {
    e.preventDefault();
    if (!snapshot || busyAction) return;
    if (cvRawText.trim().length < 20) {
      setFeedback({ type: 'error', text: 'Paste at least 20 characters of your CV summary.' });
      return;
    }
    setBusyAction(true);
    try {
      await jobService.savePrivateCvRecord(
        snapshot.privateCv.candidateUid,
        cvTargetRole,
        cvRawText
      );
      await reload();
      setFeedback({
        type: 'success',
        text: 'Private CV record saved. Only your account can read this CV text.'
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'CV save failed.' });
    } finally {
      setBusyAction(false);
    }
  }

  async function handlePostJob(e: FormEvent) {
    e.preventDefault();
    if (!snapshot || busyAction) return;
    const employer = snapshot.employers.find((emp) => emp.id === postEmployerId);
    if (!employer) {
      setFeedback({ type: 'error', text: 'Select an employer profile first.' });
      return;
    }
    const minPesewas = tryParseGHSToPesewas(postMinGhs);
    const maxPesewas = tryParseGHSToPesewas(postMaxGhs);
    if (minPesewas === null || maxPesewas === null) {
      setFeedback({ type: 'error', text: 'Enter valid GHS salary amounts.' });
      return;
    }
    if (!postTitle.trim() || !postDesc.trim()) {
      setFeedback({ type: 'error', text: 'Job title and description are required.' });
      return;
    }

    setBusyAction(true);
    try {
      const created = await jobService.postJob({
        employer,
        postedByUid: snapshot.currentUser.uid,
        title: postTitle,
        city: postCity,
        workMode: postMode,
        employmentType: postType,
        salaryMinPesewas: minPesewas,
        salaryMaxPesewas: maxPesewas,
        requiredSkills: postSkillsCsv
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        description: postDesc,
        expiresAtDate: postExpiry
      });
      setPostTitle('');
      setPostDesc('');
      await reload();
      setFeedback({
        type: 'success',
        text:
          created.status === 'published'
            ? `Published "${created.title}" to the verified Ghana job feed.`
            : `Saved "${created.title}" as DRAFT. Jobs only appear publicly after moderator employer verification.`
      });
      setRoute('employer-dashboard');
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Post job failed.' });
    } finally {
      setBusyAction(false);
    }
  }

  async function handleEmployerVerificationSubmit(e: FormEvent) {
    e.preventDefault();
    if (!snapshot || busyAction) return;
    if (!verCompany.trim() || !verRegNo.trim() || !verLandmark.trim()) {
      setFeedback({
        type: 'error',
        text: 'Company name, ORC/RGD registration number, and office landmark are required.'
      });
      return;
    }
    if (!isValidGhanaPhone(verPhone)) {
      setFeedback({ type: 'error', text: 'Provide a valid 10-digit Ghana HR telephone number.' });
      return;
    }
    setBusyAction(true);
    try {
      await jobService.submitEmployerVerification({
        ownerUid: snapshot.currentUser.uid,
        companyName: verCompany,
        registrationNumber: verRegNo,
        industry: verIndustry,
        city: verCity,
        hrEmail: verEmail || 'hr@company.com.gh',
        hrPhone: verPhone,
        businessLandmark: verLandmark
      });
      setVerCompany('');
      setVerRegNo('');
      setVerLandmark('');
      await reload();
      setFeedback({
        type: 'success',
        text: 'Employer verification submitted to human Trust & Safety moderators.'
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Verification request failed.'
      });
    } finally {
      setBusyAction(false);
    }
  }

  async function handleFraudSubmit(e: FormEvent) {
    e.preventDefault();
    if (!snapshot || busyAction) return;
    const emp = snapshot.employers.find((x) => x.id === fraudEmployerId);
    if (!emp || fraudDetails.trim().length < 20) {
      setFeedback({
        type: 'error',
        text: 'Select the organisation and describe what happened (at least 20 characters).'
      });
      return;
    }
    const feePesewas = tryParseGHSToPesewas(fraudFeeGhs) ?? 0;
    setBusyAction(true);
    try {
      await jobService.submitFraudReport({
        reporterUid: snapshot.currentUser.uid,
        employerId: emp.id,
        employerName: emp.companyName,
        reasonCategory: fraudCategory,
        details: fraudDetails,
        demandedFeePesewas: feePesewas
      });
      setFraudDetails('');
      setFraudFeeGhs('0');
      await reload();
      setFeedback({
        type: 'success',
        text: 'Report queued for human Trust & Safety review. Employers are never auto-labelled without human investigation.'
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not submit scam report.'
      });
    } finally {
      setBusyAction(false);
    }
  }

  const navItems: NavItem[] = [
    { to: '/', label: 'Job Feed', shortLabel: 'Jobs', icon: <Briefcase size={18} />, primaryMobile: true },
    { to: '/search', label: 'Search & Filters', shortLabel: 'Search', icon: <Filter size={18} />, primaryMobile: true },
    { to: '/cv-profile', label: 'Private CV & Match', shortLabel: 'CV Match', icon: <FileText size={18} />, primaryMobile: true },
    { to: '/applications', label: 'Application Tracker', shortLabel: 'Tracker', icon: <ClipboardList size={18} />, primaryMobile: true },
    { to: '/details', label: 'Job Details', icon: <Briefcase size={18} /> },
    { to: '/saved', label: `Saved Jobs (${snapshot?.savedJobs.length ?? 0})`, icon: <Bookmark size={18} /> },
    { to: '/candidate-profile', label: 'Candidate Profile', icon: <UserCheck size={18} /> },
    { to: '/employer-dashboard', label: 'Employer Dashboard', icon: <Building2 size={18} /> },
    { to: '/post-job', label: 'Post Job', icon: <PlusCircle size={18} /> },
    { to: '/employer-verification', label: 'Employer Verification', icon: <CheckCircle2 size={18} /> },
    { to: '/scam-report', label: 'Scam Report', icon: <AlertTriangle size={18} /> },
    { to: '/admin', label: 'Admin Moderation', icon: <ShieldCheck size={18} /> }
  ];

  if (loading || !snapshot) {
    return <LoadingState message="Loading verified Ghana employment workspace..." />;
  }

  return (
    <AppShell
      appName="JobBridge Ghana"
      appShortMark="JB"
      subtitle="Verified Ghana Jobs, Private CV Comparison & Safe Recruiting"
      roleLabel={`${snapshot.currentUser.displayName} (${snapshot.currentUser.role})`}
      dataModeLabel={
        snapshot.dataMode === 'firebase' ? 'Firebase Spark Live' : 'Local Safe Seed Mode'
      }
      bannerNotice={
        !isOnline
          ? 'Offline mode active — viewing cached verified jobs and private CV workspace.'
          : 'Safety Rule: Verified employers never demand medical, uniform, or processing fees from job seekers.'
      }
      navItems={navItems}
      isAdmin={isStaff}
      headerActions={
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <label htmlFor="jb-role-switcher" style={{ fontSize: '0.78rem', fontWeight: 600 }}>
            Role:
          </label>
          <select
            id="jb-role-switcher"
            aria-label="Switch demo role"
            value={snapshot.currentUser.role}
            onChange={(e) => void handleRoleSwitch(e.target.value as JobBridgeRole)}
            className="gh-input"
            style={{ minHeight: '44px', padding: '0.35rem 0.6rem', width: 'auto' }}
          >
            <option value="candidate">Candidate (Akosua)</option>
            <option value="employer">Employer (Volta Cold-Chain)</option>
            <option value="moderator">Moderator (Efua)</option>
            <option value="administrator">Administrator (Kofi)</option>
          </select>
        </div>
      }
    >
      {/* Secondary Sub-navigation for all 12 MVP routes */}
      <nav
        aria-label="Secondary workspace screens"
        style={{
          display: 'flex',
          gap: '0.45rem',
          flexWrap: 'wrap',
          marginBottom: '1rem'
        }}
      >
        {(
          [
            ['feed', 'Job Feed'],
            ['search', 'Search & Filters'],
            ['details', 'Job Details'],
            ['saved', `Saved (${snapshot.savedJobs.length})`],
            ['applications', `Applications (${snapshot.applications.length})`],
            ['candidate-profile', 'Candidate Profile'],
            ['cv-profile', 'Private CV & Skill Gap'],
            ['employer-dashboard', 'Employer Dashboard'],
            ['post-job', 'Post Job'],
            ['employer-verification', 'Employer Verification'],
            ['scam-report', 'Report Scam'],
            ['admin', 'Admin Moderation']
          ] as Array<[RouteId, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setRoute(id)}
            className={route === id ? 'gh-btn gh-btn-primary' : 'gh-btn gh-btn-secondary'}
            style={{ minHeight: '44px', padding: '0.4rem 0.75rem', fontSize: '0.82rem' }}
          >
            {label}
          </button>
        ))}
      </nav>

      {feedback && (
        <div
          role="status"
          className="gh-card"
          style={{
            marginBottom: '1rem',
            borderLeft: `4px solid ${feedback.type === 'success' ? '#16a34a' : '#dc2626'}`,
            backgroundColor: feedback.type === 'success' ? '#f0fdf4' : '#fef2f2'
          }}
        >
          <strong>{feedback.type === 'success' ? 'Success: ' : 'Notice: '}</strong>
          {feedback.text}
        </div>
      )}

      {/* 1. JOB FEED */}
      {route === 'feed' && (
        <section>
          <PageHeader
            title="Verified Ghana Job Feed"
            description={`Showing only orc/moderator-verified employers active as of ${formatAccraDate(
              todayAccraDate()
            )} (Africa/Accra).`}
          />
          <div className="gh-grid gh-grid-3" style={{ marginBottom: '1rem' }}>
            <StatCard
              label="Verified Active Roles"
              value={String(snapshot.visiblePublicJobs.length)}
              hint="Unverified & expired jobs automatically excluded"
            />
            <StatCard
              label="Saved Shortlist"
              value={String(snapshot.savedJobs.length)}
              hint="Synced per candidate"
            />
            <StatCard
              label="Tracked Applications"
              value={String(snapshot.applications.length)}
              hint="Full status history"
            />
          </div>

          {snapshot.visiblePublicJobs.length === 0 ? (
            <EmptyState
              title="No verified jobs active right now"
              description="Employers must complete ORC verification before postings go live."
            />
          ) : (
            <div style={{ display: 'grid', gap: '0.9rem' }}>
              {snapshot.visiblePublicJobs.map((job) => {
                const isSaved = savedJobIds.has(job.id);
                return (
                  <article key={job.id} className="gh-card">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                        flexWrap: 'wrap'
                      }}
                    >
                      <div>
                        <h3 style={{ margin: 0 }}>{job.title}</h3>
                        <p style={{ margin: '0.25rem 0', color: '#475569', fontSize: '0.9rem' }}>
                          {job.employerName} • {job.city} • {job.workMode}
                        </p>
                      </div>
                      <Pill label="ORC Verified Employer" tone="success" />
                    </div>
                    <p style={{ fontWeight: 700, color: '#0f766e', margin: '0.5rem 0' }}>
                      {formatGHS(job.salaryMinPesewas)} – {formatGHS(job.salaryMaxPesewas)} / month
                    </p>
                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
                      {job.requiredSkills.map((sk) => (
                        <Pill key={sk} label={sk} />
                      ))}
                    </div>
                    <p style={{ fontSize: '0.84rem', color: '#64748b', marginBottom: '0.75rem' }}>
                      Closes: {formatAccraDate(job.expiresAtDate)}
                    </p>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="gh-btn gh-btn-primary"
                        style={{ minHeight: '44px' }}
                        onClick={() => {
                          setSelectedJobId(job.id);
                          setRoute('details');
                        }}
                      >
                        View Role & Apply
                      </button>
                      <button
                        type="button"
                        className="gh-btn gh-btn-secondary"
                        style={{ minHeight: '44px' }}
                        disabled={busyAction}
                        onClick={() => void handleToggleSave(job.id)}
                      >
                        <Bookmark size={16} /> {isSaved ? 'Saved' : 'Save Job'}
                      </button>
                      <button
                        type="button"
                        className="gh-btn gh-btn-secondary"
                        style={{ minHeight: '44px' }}
                        onClick={() => {
                          setComparisonJobId(job.id);
                          setRoute('cv-profile');
                        }}
                      >
                        Compare My CV
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 2. SEARCH & FILTERS */}
      {route === 'search' && (
        <section>
          <PageHeader
            title="Search & Filter Verified Jobs"
            description="Filter by Ghana city, work mode, skill keyword, and minimum monthly GHS salary."
          />
          <div className="gh-card" style={{ marginBottom: '1rem' }}>
            <div className="gh-grid gh-grid-2">
              <div>
                <label htmlFor="jb-search-q" className="gh-label">
                  Title, Employer, or Skill Keyword
                </label>
                <input
                  id="jb-search-q"
                  className="gh-input"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="e.g. ICUMS, Solar, React, Tema"
                />
              </div>
              <div>
                <label htmlFor="jb-search-city" className="gh-label">
                  City / Hub
                </label>
                <select
                  id="jb-search-city"
                  className="gh-input"
                  value={cityFilter}
                  onChange={(e) => setCityFilter(e.target.value)}
                >
                  <option value="ALL">All Ghana Locations</option>
                  <option value="Accra">Accra</option>
                  <option value="Tema">Tema</option>
                  <option value="Kumasi">Kumasi</option>
                  <option value="Takoradi">Takoradi</option>
                </select>
              </div>
              <div>
                <label htmlFor="jb-search-mode" className="gh-label">
                  Work Mode
                </label>
                <select
                  id="jb-search-mode"
                  className="gh-input"
                  value={modeFilter}
                  onChange={(e) => setModeFilter(e.target.value as 'ALL' | JobWorkMode)}
                >
                  <option value="ALL">Any Work Mode</option>
                  <option value="on-site">On-site</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="remote">Remote</option>
                </select>
              </div>
              <div>
                <label htmlFor="jb-search-sal" className="gh-label">
                  Minimum Monthly Salary (GHS)
                </label>
                <input
                  id="jb-search-sal"
                  type="number"
                  min="0"
                  className="gh-input"
                  value={minSalaryGhs}
                  onChange={(e) => setMinSalaryGhs(e.target.value)}
                  placeholder="e.g. 5000"
                />
              </div>
            </div>
          </div>

          {filteredJobs.length === 0 ? (
            <EmptyState
              title="No matching verified roles"
              description="Try broadening your city or minimum salary filter."
            />
          ) : (
            <div style={{ display: 'grid', gap: '0.75rem' }}>
              {filteredJobs.map((job) => (
                <div key={job.id} className="gh-card">
                  <h3 style={{ marginTop: 0 }}>{job.title}</h3>
                  <p style={{ margin: '0.25rem 0' }}>
                    {job.employerName} • {job.city} ({job.workMode}) •{' '}
                    <strong>
                      {formatGHS(job.salaryMinPesewas)} – {formatGHS(job.salaryMaxPesewas)}
                    </strong>
                  </p>
                  <button
                    type="button"
                    className="gh-btn gh-btn-primary"
                    style={{ minHeight: '44px', marginTop: '0.5rem' }}
                    onClick={() => {
                      setSelectedJobId(job.id);
                      setRoute('details');
                    }}
                  >
                    Open Details
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 3. JOB DETAILS */}
      {route === 'details' && (
        <section>
          <PageHeader
            title={activeJob ? activeJob.title : 'Job Details'}
            description={
              activeJob
                ? `${activeJob.employerName} • ${activeJob.city} • ${activeJob.employmentType}`
                : 'Select a verified job from the feed.'
            }
          />
          {!activeJob ? (
            <EmptyState title="Job not found" description="Return to the verified job feed." />
          ) : (
            <div style={{ display: 'grid', gap: '1rem' }}>
              <div className="gh-card">
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.6rem' }}>
                  <Pill label="Verified Employer" tone="success" />
                  <Pill label={`Work Mode: ${activeJob.workMode}`} />
                  <Pill label={`Expires: ${formatAccraDate(activeJob.expiresAtDate)}`} tone="warning" />
                </div>
                <p style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f766e' }}>
                  Salary Band: {formatGHS(activeJob.salaryMinPesewas)} –{' '}
                  {formatGHS(activeJob.salaryMaxPesewas)} / month
                </p>
                <p>{activeJob.description}</p>
                <h4>Required Skills</h4>
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                  {activeJob.requiredSkills.map((sk) => (
                    <Pill key={sk} label={sk} />
                  ))}
                </div>
              </div>

              <form onSubmit={(e) => void handleApply(e)} className="gh-card">
                <h3 style={{ marginTop: 0 }}>Apply for this Verified Role</h3>
                <p style={{ fontSize: '0.85rem', color: '#475569' }}>
                  Privacy guarantee: Your full `cv_records` raw workspace stays private to you; only
                  your candidate profile and cover note below are shared with {activeJob.employerName}.
                </p>
                <label htmlFor="jb-cover-note" className="gh-label">
                  Cover Note
                </label>
                <textarea
                  id="jb-cover-note"
                  rows={3}
                  className="gh-input"
                  value={coverNote}
                  onChange={(e) => setCoverNote(e.target.value)}
                  required
                />
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.75rem' }}>
                  <button
                    type="submit"
                    className="gh-btn gh-btn-primary"
                    style={{ minHeight: '44px' }}
                    disabled={busyAction}
                  >
                    {busyAction ? 'Submitting...' : 'Submit Application'}
                  </button>
                  <button
                    type="button"
                    className="gh-btn gh-btn-secondary"
                    style={{ minHeight: '44px' }}
                    onClick={() => {
                      setFraudEmployerId(activeJob.employerId);
                      setRoute('scam-report');
                    }}
                  >
                    <AlertTriangle size={16} /> Report Suspicious Fee Demand
                  </button>
                </div>
              </form>
            </div>
          )}
        </section>
      )}

      {/* 4. CANDIDATE PROFILE */}
      {route === 'candidate-profile' && (
        <section>
          <PageHeader
            title="Candidate Profile"
            description="Structured professional summary visible when you apply to verified Ghana employers."
          />
          <form onSubmit={(e) => void handleSaveCandidateProfile(e)} className="gh-card">
            <div className="gh-grid gh-grid-2">
              <div>
                <label htmlFor="cp-headline" className="gh-label">
                  Professional Headline
                </label>
                <input
                  id="cp-headline"
                  className="gh-input"
                  value={candHeadline}
                  onChange={(e) => setCandHeadline(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor="cp-city" className="gh-label">
                  Location in Ghana
                </label>
                <input
                  id="cp-city"
                  className="gh-input"
                  value={candCity}
                  onChange={(e) => setCandCity(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor="cp-phone" className="gh-label">
                  Ghana Phone Number
                </label>
                <input
                  id="cp-phone"
                  className="gh-input"
                  value={candPhone}
                  onChange={(e) => setCandPhone(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor="cp-years" className="gh-label">
                  Years of Experience
                </label>
                <input
                  id="cp-years"
                  type="number"
                  min="0"
                  max="50"
                  className="gh-input"
                  value={candYears}
                  onChange={(e) => setCandYears(e.target.value)}
                  required
                />
              </div>
            </div>
            <div style={{ marginTop: '0.75rem' }}>
              <label htmlFor="cp-skills" className="gh-label">
                Skills (comma-separated)
              </label>
              <input
                id="cp-skills"
                className="gh-input"
                value={candSkillsCsv}
                onChange={(e) => setCandSkillsCsv(e.target.value)}
              />
            </div>
            <div style={{ marginTop: '0.75rem' }}>
              <label htmlFor="cp-edu" className="gh-label">
                Education & Certifications Summary
              </label>
              <input
                id="cp-edu"
                className="gh-input"
                value={candEdu}
                onChange={(e) => setCandEdu(e.target.value)}
              />
            </div>
            <button
              type="submit"
              className="gh-btn gh-btn-primary"
              style={{ minHeight: '44px', marginTop: '1rem' }}
              disabled={busyAction}
            >
              Save Candidate Profile
            </button>
          </form>
        </section>
      )}

      {/* 5. PRIVATE CV PROFILE, COMPARISON & INTERVIEW PREP */}
      {route === 'cv-profile' && (
        <section>
          <PageHeader
            title="Private CV Workspace, Skill Gap & Interview Practice"
            description="Strictly private to you (enforced in Firestore Security Rules — neither employers nor admins can read your raw CV text)."
          />
          <div className="gh-grid gh-grid-2">
            <form onSubmit={(e) => void handleSavePrivateCv(e)} className="gh-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.5rem' }}>
                <Lock size={18} color="#0f766e" />
                <strong>Candidate-Only Encrypted/Isolated CV Record</strong>
              </div>
              <label htmlFor="cv-target" className="gh-label">
                Target Role
              </label>
              <input
                id="cv-target"
                className="gh-input"
                value={cvTargetRole}
                onChange={(e) => setCvTargetRole(e.target.value)}
              />
              <label htmlFor="cv-raw" className="gh-label" style={{ marginTop: '0.75rem' }}>
                Private CV Text
              </label>
              <textarea
                id="cv-raw"
                rows={7}
                className="gh-input"
                value={cvRawText}
                onChange={(e) => setCvRawText(e.target.value)}
              />
              <button
                type="submit"
                className="gh-btn gh-btn-primary"
                style={{ minHeight: '44px', marginTop: '0.75rem' }}
                disabled={busyAction}
              >
                Save Private CV Text
              </button>
            </form>

            <div className="gh-card">
              <h3 style={{ marginTop: 0 }}>Grounded Job vs CV Comparison</h3>
              <label htmlFor="cv-job-select" className="gh-label">
                Compare Against Verified Job
              </label>
              <select
                id="cv-job-select"
                className="gh-input"
                value={comparisonJobId}
                onChange={(e) => setComparisonJobId(e.target.value)}
              >
                {snapshot.visiblePublicJobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title} ({j.employerName})
                  </option>
                ))}
              </select>

              {comparisonResult && (
                <div style={{ marginTop: '1rem' }}>
                  <p style={{ fontSize: '0.78rem', color: '#64748b' }}>
                    Engine: {comparisonResult.providerLabel}
                  </p>
                  <p style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                    Grounded Skill Match: {comparisonResult.matchPercentage}%
                  </p>
                  <div>
                    <strong>Matched Skills in Your CV:</strong>
                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginTop: '0.3rem' }}>
                      {comparisonResult.matchedSkills.length === 0 ? (
                        <span>None detected yet</span>
                      ) : (
                        comparisonResult.matchedSkills.map((sk) => (
                          <Pill key={sk} label={sk} tone="success" />
                        ))
                      )}
                    </div>
                  </div>
                  <div style={{ marginTop: '0.75rem' }}>
                    <strong>Skills Gap (Missing from CV — never fabricated):</strong>
                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginTop: '0.3rem' }}>
                      {comparisonResult.missingSkills.length === 0 ? (
                        <Pill label="All required skills evidenced!" tone="success" />
                      ) : (
                        comparisonResult.missingSkills.map((sk) => (
                          <Pill key={sk} label={sk} tone="warning" />
                        ))
                      )}
                    </div>
                  </div>
                  <div style={{ marginTop: '0.85rem' }}>
                    <strong>Interview Practice Questions:</strong>
                    <ol style={{ paddingLeft: '1.2rem', fontSize: '0.88rem' }}>
                      {comparisonResult.interviewPracticeQuestions.map((q) => (
                        <li key={q} style={{ marginBottom: '0.35rem' }}>
                          {q}
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 6. SAVED JOBS */}
      {route === 'saved' && (
        <section>
          <PageHeader
            title="Saved Jobs"
            description="Bookmarked verified opportunities and closing dates."
          />
          {snapshot.savedJobs.length === 0 ? (
            <EmptyState
              title="No saved jobs yet"
              description="Tap Save Job on any verified listing in the feed."
            />
          ) : (
            <div style={{ display: 'grid', gap: '0.75rem' }}>
              {snapshot.savedJobs.map((saved) => {
                const job = snapshot.allJobs.find((j) => j.id === saved.jobId);
                if (!job) return null;
                return (
                  <div key={saved.id} className="gh-card">
                    <h3 style={{ marginTop: 0 }}>{job.title}</h3>
                    <p style={{ margin: '0.25rem 0' }}>
                      {job.employerName} • {job.city} • Closes {formatAccraDate(job.expiresAtDate)}
                    </p>
                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                      <button
                        type="button"
                        className="gh-btn gh-btn-primary"
                        style={{ minHeight: '44px' }}
                        onClick={() => {
                          setSelectedJobId(job.id);
                          setRoute('details');
                        }}
                      >
                        Open & Apply
                      </button>
                      <button
                        type="button"
                        className="gh-btn gh-btn-secondary"
                        style={{ minHeight: '44px' }}
                        onClick={() => void handleToggleSave(job.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 7. APPLICATION TRACKER */}
      {route === 'applications' && (
        <section>
          <PageHeader
            title="Application Tracker"
            description="Transparent stage history with Africa/Accra timestamps."
          />
          {snapshot.applications.length === 0 ? (
            <EmptyState
              title="No applications submitted yet"
              description="Apply to a verified role to track every milestone."
            />
          ) : (
            <div style={{ display: 'grid', gap: '0.75rem' }}>
              {snapshot.applications.map((app) => (
                <div key={app.id} className="gh-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                    <div>
                      <h3 style={{ margin: 0 }}>{app.jobTitle}</h3>
                      <p style={{ margin: '0.2rem 0', color: '#475569' }}>
                        {app.employerName} • Matched Skills: {app.matchedSkillsCount}
                      </p>
                    </div>
                    <Pill
                      label={app.status.toUpperCase()}
                      tone={app.status === 'rejected' ? 'danger' : 'success'}
                    />
                  </div>
                  <p style={{ fontSize: '0.88rem' }}>Cover Note: {app.coverNote}</p>
                  <p style={{ fontSize: '0.78rem', color: '#64748b' }}>
                    Last updated: {formatAccraDateTime(app.updatedAt)}
                  </p>
                  {app.status !== 'withdrawn' && (
                    <button
                      type="button"
                      className="gh-btn gh-btn-secondary"
                      style={{ minHeight: '44px' }}
                      disabled={busyAction}
                      onClick={async () => {
                        setBusyAction(true);
                        await jobService.updateApplicationStatus(
                          app.id,
                          'withdrawn',
                          snapshot.currentUser.uid
                        );
                        await reload();
                        setBusyAction(false);
                      }}
                    >
                      Withdraw Application
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 8. EMPLOYER DASHBOARD */}
      {route === 'employer-dashboard' && (
        <section>
          <PageHeader
            title="Employer Dashboard"
            description="Manage company verification status, job postings, and candidate pipelines."
          />
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <button
              type="button"
              className="gh-btn gh-btn-primary"
              style={{ minHeight: '44px' }}
              onClick={() => setRoute('post-job')}
            >
              <PlusCircle size={16} /> Post New Job
            </button>
            <button
              type="button"
              className="gh-btn gh-btn-secondary"
              style={{ minHeight: '44px' }}
              onClick={() => setRoute('employer-verification')}
            >
              <UserCheck size={16} /> Submit ORC Verification
            </button>
          </div>

          <h3>Registered Employers & Verification Gate</h3>
          <div style={{ display: 'grid', gap: '0.75rem', marginBottom: '1.25rem' }}>
            {snapshot.employers.map((emp) => (
              <div key={emp.id} className="gh-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <strong>
                    {emp.companyName} ({emp.registrationNumber})
                  </strong>
                  <Pill
                    label={emp.verificationStatus.toUpperCase()}
                    tone={
                      emp.verificationStatus === 'verified'
                        ? 'success'
                        : emp.verificationStatus === 'pending'
                          ? 'warning'
                          : 'danger'
                    }
                  />
                </div>
                <p style={{ margin: '0.3rem 0', fontSize: '0.86rem' }}>
                  {emp.industry} • {emp.city} • HR: {emp.hrEmail}
                </p>
              </div>
            ))}
          </div>

          <h3>Incoming Candidate Applications</h3>
          {snapshot.applications.map((app) => (
            <div key={app.id} className="gh-card" style={{ marginBottom: '0.75rem' }}>
              <strong>
                {app.candidateName} → {app.jobTitle}
              </strong>
              <p style={{ margin: '0.3rem 0', fontSize: '0.86rem' }}>
                Current stage: <strong>{app.status}</strong> • Cover note: {app.coverNote}
              </p>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                {(['shortlisted', 'interviewing', 'offered', 'rejected'] as ApplicationStatus[]).map(
                  (stage) => (
                    <button
                      key={stage}
                      type="button"
                      className="gh-btn gh-btn-secondary"
                      style={{ minHeight: '44px', fontSize: '0.8rem' }}
                      disabled={busyAction}
                      onClick={async () => {
                        setBusyAction(true);
                        await jobService.updateApplicationStatus(
                          app.id,
                          stage,
                          snapshot.currentUser.uid
                        );
                        await reload();
                        setBusyAction(false);
                      }}
                    >
                      Mark {stage}
                    </button>
                  )
                )}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* 9. POST JOB */}
      {route === 'post-job' && (
        <section>
          <PageHeader
            title="Post a Job"
            description="Unverified employers can draft roles, but only verified employers go live on the public Ghana job feed."
          />
          <form onSubmit={(e) => void handlePostJob(e)} className="gh-card">
            <div className="gh-grid gh-grid-2">
              <div>
                <label htmlFor="pj-emp" className="gh-label">
                  Employer Organisation
                </label>
                <select
                  id="pj-emp"
                  className="gh-input"
                  value={postEmployerId}
                  onChange={(e) => setPostEmployerId(e.target.value)}
                >
                  {snapshot.employers.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.companyName} [{emp.verificationStatus}]
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="pj-title" className="gh-label">
                  Job Title
                </label>
                <input
                  id="pj-title"
                  className="gh-input"
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  placeholder="e.g. Inventory & Dispatch Supervisor"
                  required
                />
              </div>
              <div>
                <label htmlFor="pj-city" className="gh-label">
                  City / Location
                </label>
                <input
                  id="pj-city"
                  className="gh-input"
                  value={postCity}
                  onChange={(e) => setPostCity(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor="pj-mode" className="gh-label">
                  Work Mode
                </label>
                <select
                  id="pj-mode"
                  className="gh-input"
                  value={postMode}
                  onChange={(e) => setPostMode(e.target.value as JobWorkMode)}
                >
                  <option value="on-site">On-site</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="remote">Remote</option>
                </select>
              </div>
              <div>
                <label htmlFor="pj-type" className="gh-label">
                  Employment Type
                </label>
                <select
                  id="pj-type"
                  className="gh-input"
                  value={postType}
                  onChange={(e) => setPostType(e.target.value as JobEmploymentType)}
                >
                  <option value="full-time">Full-time</option>
                  <option value="contract">Contract</option>
                  <option value="national-service">National Service (NSS)</option>
                  <option value="internship">Internship</option>
                </select>
              </div>
              <div>
                <label htmlFor="pj-exp" className="gh-label">
                  Closing Date (Africa/Accra)
                </label>
                <input
                  id="pj-exp"
                  type="date"
                  className="gh-input"
                  value={postExpiry}
                  onChange={(e) => setPostExpiry(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor="pj-min" className="gh-label">
                  Monthly Salary Min (GHS)
                </label>
                <input
                  id="pj-min"
                  type="number"
                  min="1"
                  className="gh-input"
                  value={postMinGhs}
                  onChange={(e) => setPostMinGhs(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor="pj-max" className="gh-label">
                  Monthly Salary Max (GHS)
                </label>
                <input
                  id="pj-max"
                  type="number"
                  min="1"
                  className="gh-input"
                  value={postMaxGhs}
                  onChange={(e) => setPostMaxGhs(e.target.value)}
                  required
                />
              </div>
            </div>
            <div style={{ marginTop: '0.75rem' }}>
              <label htmlFor="pj-skills" className="gh-label">
                Required Skills (comma-separated)
              </label>
              <input
                id="pj-skills"
                className="gh-input"
                value={postSkillsCsv}
                onChange={(e) => setPostSkillsCsv(e.target.value)}
              />
            </div>
            <div style={{ marginTop: '0.75rem' }}>
              <label htmlFor="pj-desc" className="gh-label">
                Role Responsibilities & Requirements
              </label>
              <textarea
                id="pj-desc"
                rows={4}
                className="gh-input"
                value={postDesc}
                onChange={(e) => setPostDesc(e.target.value)}
                required
              />
            </div>
            <button
              type="submit"
              className="gh-btn gh-btn-primary"
              style={{ minHeight: '44px', marginTop: '1rem' }}
              disabled={busyAction}
            >
              Save / Publish Job Posting
            </button>
          </form>
        </section>
      )}

      {/* 10. EMPLOYER VERIFICATION */}
      {route === 'employer-verification' && (
        <section>
          <PageHeader
            title="Employer Verification Onboarding"
            description="Submit Office of the Registrar of Companies (ORC) details and physical Ghana office landmark."
          />
          <form onSubmit={(e) => void handleEmployerVerificationSubmit(e)} className="gh-card">
            <div className="gh-grid gh-grid-2">
              <div>
                <label htmlFor="ev-name" className="gh-label">
                  Registered Company Name
                </label>
                <input
                  id="ev-name"
                  className="gh-input"
                  value={verCompany}
                  onChange={(e) => setVerCompany(e.target.value)}
                  placeholder="e.g. Takoradi Marine Supply Ltd"
                  required
                />
              </div>
              <div>
                <label htmlFor="ev-reg" className="gh-label">
                  ORC / RGD Registration Number
                </label>
                <input
                  id="ev-reg"
                  className="gh-input"
                  value={verRegNo}
                  onChange={(e) => setVerRegNo(e.target.value)}
                  placeholder="e.g. CS55091234"
                  required
                />
              </div>
              <div>
                <label htmlFor="ev-ind" className="gh-label">
                  Industry
                </label>
                <input
                  id="ev-ind"
                  className="gh-input"
                  value={verIndustry}
                  onChange={(e) => setVerIndustry(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor="ev-city" className="gh-label">
                  City
                </label>
                <input
                  id="ev-city"
                  className="gh-input"
                  value={verCity}
                  onChange={(e) => setVerCity(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor="ev-email" className="gh-label">
                  Official HR Email
                </label>
                <input
                  id="ev-email"
                  type="email"
                  className="gh-input"
                  value={verEmail}
                  onChange={(e) => setVerEmail(e.target.value)}
                  placeholder="hr@takoradimarine.com.gh"
                  required
                />
              </div>
              <div>
                <label htmlFor="ev-phone" className="gh-label">
                  HR Phone (10 digits)
                </label>
                <input
                  id="ev-phone"
                  className="gh-input"
                  value={verPhone}
                  onChange={(e) => setVerPhone(e.target.value)}
                  required
                />
              </div>
            </div>
            <div style={{ marginTop: '0.75rem' }}>
              <label htmlFor="ev-landmark" className="gh-label">
                Physical Office Landmark & GhanaPost GPS
              </label>
              <input
                id="ev-landmark"
                className="gh-input"
                value={verLandmark}
                onChange={(e) => setVerLandmark(e.target.value)}
                placeholder="e.g. Opposite Harbour Roundabout, WS-204-8812, Takoradi"
                required
              />
            </div>
            <button
              type="submit"
              className="gh-btn gh-btn-primary"
              style={{ minHeight: '44px', marginTop: '1rem' }}
              disabled={busyAction}
            >
              Submit for Moderator Verification
            </button>
          </form>
        </section>
      )}

      {/* 11. SCAM REPORT */}
      {route === 'scam-report' && (
        <section>
          <PageHeader
            title="Report Recruitment Scam or Illegal Fee Demand"
            description="Reports go strictly to human Trust & Safety moderators. JobBridge never auto-labels an employer as fraudulent without human investigation."
          />
          <form onSubmit={(e) => void handleFraudSubmit(e)} className="gh-card">
            <div className="gh-grid gh-grid-2">
              <div>
                <label htmlFor="fr-emp" className="gh-label">
                  Organisation Involved
                </label>
                <select
                  id="fr-emp"
                  className="gh-input"
                  value={fraudEmployerId}
                  onChange={(e) => setFraudEmployerId(e.target.value)}
                >
                  {snapshot.employers.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.companyName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="fr-cat" className="gh-label">
                  Issue Category
                </label>
                <select
                  id="fr-cat"
                  className="gh-input"
                  value={fraudCategory}
                  onChange={(e) =>
                    setFraudCategory(e.target.value as FraudReport['reasonCategory'])
                  }
                >
                  <option value="recruitment_fee_demand">
                    Demanded Medical / Uniform / Application Fee
                  </option>
                  <option value="impersonation">Brand / HR Impersonation</option>
                  <option value="fake_address">Non-existent Office Landmark</option>
                  <option value="misleading_terms">Misleading Salary or Commission Trap</option>
                </select>
              </div>
              <div>
                <label htmlFor="fr-fee" className="gh-label">
                  Fee Demanded (GHS, if any)
                </label>
                <input
                  id="fr-fee"
                  type="number"
                  min="0"
                  className="gh-input"
                  value={fraudFeeGhs}
                  onChange={(e) => setFraudFeeGhs(e.target.value)}
                />
              </div>
            </div>
            <div style={{ marginTop: '0.75rem' }}>
              <label htmlFor="fr-details" className="gh-label">
                Evidence & Incident Description
              </label>
              <textarea
                id="fr-details"
                rows={4}
                className="gh-input"
                value={fraudDetails}
                onChange={(e) => setFraudDetails(e.target.value)}
                placeholder="Include phone number used, date/time, and exact request..."
                required
              />
            </div>
            <button
              type="submit"
              className="gh-btn gh-btn-primary"
              style={{ minHeight: '44px', marginTop: '1rem' }}
              disabled={busyAction}
            >
              Submit for Human Review
            </button>
          </form>
        </section>
      )}

      {/* 12. ADMIN & MODERATION */}
      {route === 'admin' && (
        <section>
          <PageHeader
            title="Trust, Verification & Fraud Moderation Console"
            description="Restricted to Moderator and Administrator roles (enforced in Firestore Security Rules)."
          />
          {!isStaff ? (
            <div className="gh-card" style={{ borderLeft: '4px solid #dc2626' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <ShieldAlert size={20} color="#dc2626" />
                <strong>Access Restricted</strong>
              </div>
              <p>
                Your current role (<code>{snapshot.currentUser.role}</code>) cannot access moderator
                queues or audit logs. Switch the demo role switcher in the top header to{' '}
                <strong>Moderator</strong> or <strong>Administrator</strong> to test moderation.
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '1.25rem' }}>
              <div className="gh-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <h3 style={{ marginTop: 0 }}>1. Employer Verification Queue</h3>
                  <button
                    type="button"
                    className="gh-btn gh-btn-secondary"
                    style={{ minHeight: '44px' }}
                    onClick={async () => {
                      const cleaned = await jobService.archiveExpiredJobs(snapshot.currentUser.uid);
                      await reload();
                      setFeedback({
                        type: 'success',
                        text: `Expired job cleanup completed (${cleaned} job(s) updated).`
                      });
                    }}
                  >
                    Run Expired Job Cleanup
                  </button>
                </div>

                {snapshot.employers.map((emp) => (
                  <div
                    key={emp.id}
                    style={{
                      padding: '0.75rem 0',
                      borderTop: '1px solid #e2e8f0',
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      flexWrap: 'wrap'
                    }}
                  >
                    <div>
                      <strong>{emp.companyName}</strong> ({emp.registrationNumber}) — {emp.city}
                      <div>
                        <Pill
                          label={emp.verificationStatus.toUpperCase()}
                          tone={emp.verificationStatus === 'verified' ? 'success' : 'warning'}
                        />
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                      {emp.verificationStatus !== 'verified' && (
                        <button
                          type="button"
                          className="gh-btn gh-btn-primary"
                          style={{ minHeight: '44px' }}
                          onClick={async () => {
                            await jobService.moderateEmployerVerification(
                              emp.id,
                              'verified',
                              snapshot.currentUser.uid,
                              'ORC registration & Ghana office landmark verified by moderator.'
                            );
                            await reload();
                            setFeedback({
                              type: 'success',
                              text: `${emp.companyName} is now verified.`
                            });
                          }}
                        >
                          <CheckCircle2 size={16} /> Approve Verification
                        </button>
                      )}
                      {emp.verificationStatus !== 'suspended' && (
                        <button
                          type="button"
                          className="gh-btn gh-btn-secondary"
                          style={{ minHeight: '44px' }}
                          onClick={() => setPendingSuspendEmployerId(emp.id)}
                        >
                          Suspend Employer
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="gh-card">
                <h3 style={{ marginTop: 0 }}>2. Human Scam & Fee Report Investigation</h3>
                {snapshot.fraudReports.map((rep) => (
                  <div
                    key={rep.id}
                    style={{ padding: '0.75rem 0', borderTop: '1px solid #e2e8f0' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                      <strong>
                        {rep.employerName} — {rep.reasonCategory.replace(/_/g, ' ')}
                      </strong>
                      <Pill label={rep.status} tone="warning" />
                    </div>
                    <p style={{ margin: '0.35rem 0', fontSize: '0.88rem' }}>
                      Demanded Fee: {formatGHS(rep.demandedFeePesewas)} • {rep.details}
                    </p>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      {(
                        ['under_investigation', 'action_taken', 'dismissed'] as FraudReportStatus[]
                      ).map((st) => (
                        <button
                          key={st}
                          type="button"
                          className="gh-btn gh-btn-secondary"
                          style={{ minHeight: '44px', fontSize: '0.8rem' }}
                          onClick={async () => {
                            await jobService.reviewFraudReport(
                              rep.id,
                              st,
                              `Human moderator reviewed report and set ${st}.`,
                              snapshot.currentUser.uid
                            );
                            await reload();
                          }}
                        >
                          Mark {st.replace(/_/g, ' ')}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="gh-card">
                <h3 style={{ marginTop: 0 }}>3. Immutable Admin Audit Trail</h3>
                {snapshot.auditLogs.map((log) => (
                  <div key={log.id} style={{ fontSize: '0.84rem', marginBottom: '0.45rem' }}>
                    <strong>{log.action}</strong> on <code>{log.targetId}</code> — {log.summary} (
                    {formatAccraDateTime(log.createdAt)})
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <ConfirmDialog
        open={pendingSuspendEmployerId !== null}
        title="Suspend Employer & Archive Active Postings?"
        message="This human moderation action hides the employer's active jobs and records an immutable audit log entry."
        danger
        confirmLabel="Confirm Suspension"
        onCancel={() => setPendingSuspendEmployerId(null)}
        onConfirm={() => {
          if (!pendingSuspendEmployerId) return;
          const targetId = pendingSuspendEmployerId;
          setPendingSuspendEmployerId(null);
          void jobService
            .moderateEmployerVerification(
              targetId,
              'suspended',
              snapshot.currentUser.uid,
              'Suspended following human Trust & Safety review.'
            )
            .then(() => reload());
        }}
      />
    </AppShell>
  );
}

export default function App() {
  return (
    <Router>
      <JobBridgeWorkspace />
    </Router>
  );
}
