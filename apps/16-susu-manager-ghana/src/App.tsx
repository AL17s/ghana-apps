import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from 'react-router-dom';
import {
  AppShell,
  EmptyState,
  LoadingState,
  PageHeader,
  StatCard,
  formatAccraDateTime,
  formatGHS,
  minutesElapsed,
  parseGHSToPesewas,
  todayAccraDate,
  type NavItem,
} from '@ghana-apps/core';
import {
  computeGroupReconciliation,
  computeMemberPeriodNetPesewas,
  computeMemberStatements,
  computeMissedContributions,
  getReversedEntryIds,
} from './domain/susuLedger';
import { susuService, type SusuSnapshot } from './services/susuService';
import type {
  ContributionRecord,
  PayoutRecord,
  RecordChannel,
  SusuFrequency,
  SusuGroupRole,
  SusuGroupType,
} from './types';

const NON_CUSTODIAL_BANNER =
  'RECORD KEEPING ONLY — SusuManager Ghana never holds, moves, collects, or promises money. All funds remain externally with your group treasurer.';

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Group Dashboard', shortLabel: 'Home', primaryMobile: true },
  { to: '/record-contribution', label: 'Record Contribution', shortLabel: 'Record', primaryMobile: true },
  { to: '/missed', label: 'Missed Contributions', shortLabel: 'Arrears', primaryMobile: true },
  { to: '/payouts', label: 'Payout Schedule', shortLabel: 'Payouts', primaryMobile: true },
  { to: '/members', label: 'Members' },
  { to: '/schedule', label: 'Contribution Schedule' },
  { to: '/statements', label: 'Member Statement' },
  { to: '/reports', label: 'Reports' },
  { to: '/audit', label: 'Audit History' },
  { to: '/create-group', label: 'Create / Edit Group' },
  { to: '/settings', label: 'Settings' },
  { to: '/admin', label: 'Platform Admin', adminOnly: true },
];

export function App() {
  const navigate = useNavigate();
  const [authUid, setAuthUid] = useState<string | null | undefined>(undefined);
  const [snap, setSnap] = useState<SusuSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ kind: 'success' | 'danger' | 'info'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Auth form
  const [authMode, setAuthMode] = useState<'signin' | 'register'>('signin');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPass, setAuthPass] = useState('');

  // Create/Edit Group form
  const [grpName, setGrpName] = useState('');
  const [grpType, setGrpType] = useState<SusuGroupType>('ROTATING_SUSU');
  const [grpLocation, setGrpLocation] = useState('');
  const [grpCycle, setGrpCycle] = useState('');
  const [grpFreq, setGrpFreq] = useState<SusuFrequency>('WEEKLY');
  const [grpStdGhs, setGrpStdGhs] = useState('200.00');
  const [grpPhone, setGrpPhone] = useState('0244612301');
  const [grpAck, setGrpAck] = useState(true);

  // Add Member form
  const [memName, setMemName] = useState('');
  const [memPhone, setMemPhone] = useState('');
  const [memEmail, setMemEmail] = useState('');
  const [memUid, setMemUid] = useState('');
  const [memRole, setMemRole] = useState<SusuGroupRole>('member');
  const [memSlot, setMemSlot] = useState('5');
  const [memberSearch, setMemberSearch] = useState('');

  // Add Schedule form
  const [schType, setSchType] = useState<'CONTRIBUTION_PERIOD' | 'PAYOUT_TURN'>('CONTRIBUTION_PERIOD');
  const [schPeriod, setSchPeriod] = useState('2026-W45');
  const [schLabel, setSchLabel] = useState('Week 45 Susu Contribution');
  const [schDue, setSchDue] = useState('2026-11-14');
  const [schAmountGhs, setSchAmountGhs] = useState('200.00');
  const [schBeneficiaryId, setSchBeneficiaryId] = useState('');
  const [schOrder, setSchOrder] = useState('4');

  // Record Contribution form
  const [cntMemberId, setCntMemberId] = useState('');
  const [cntScheduleId, setCntScheduleId] = useState('');
  const [cntPeriodCode, setCntPeriodCode] = useState('2026-W42');
  const [cntAmountGhs, setCntAmountGhs] = useState('200.00');
  const [cntMethod, setCntMethod] = useState<RecordChannel>('MOMO_RECORD');
  const [cntRef, setCntRef] = useState('');
  const [cntSubKey, setCntSubKey] = useState(() => String(Date.now()));

  // Record Payout form
  const [pyoScheduleId, setPyoScheduleId] = useState('');
  const [pyoBeneficiaryId, setPyoBeneficiaryId] = useState('');
  const [pyoAmountGhs, setPyoAmountGhs] = useState('800.00');
  const [pyoMethod, setPyoMethod] = useState<RecordChannel>('MOMO_RECORD');
  const [pyoWitness, setPyoWitness] = useState('');
  const [pyoSubKey, setPyoSubKey] = useState(() => String(Date.now()));

  // Reversal modal state
  const [revTargetContrib, setRevTargetContrib] = useState<ContributionRecord | null>(null);
  const [revTargetPayout, setRevTargetPayout] = useState<PayoutRecord | null>(null);
  const [revReason, setRevReason] = useState('');

  // Statement & filter state
  const [selectedStatementMemberId, setSelectedStatementMemberId] = useState('');
  const [auditSearch, setAuditSearch] = useState('');

  // Settings & Support
  const [graceDaysInput, setGraceDaysInput] = useState('2');
  const [allowDirectory, setAllowDirectory] = useState(true);
  const [tktSubject, setTktSubject] = useState('');
  const [tktMessage, setTktMessage] = useState('');
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});

  const refresh = useCallback(async (uid: string | null) => {
    setLoading(true);
    try {
      const data = await susuService.loadSnapshot(uid);
      setSnap(data);
      if (data.group) {
        setGrpName(data.group.name);
        setGrpType(data.group.groupType);
        setGrpLocation(data.group.location);
        setGrpCycle(data.group.cycleName);
        setGrpFreq(data.group.frequency);
        setGrpStdGhs((data.group.standardContributionPesewas / 100).toFixed(2));
      }
      if (data.settings) {
        setGraceDaysInput(String(data.settings.gracePeriodDays));
        setAllowDirectory(data.settings.allowMemberDirectoryView);
      }
      if (data.members.length > 0) {
        setCntMemberId((prev) => prev || data.members[0].id);
        setPyoBeneficiaryId((prev) => prev || data.members[0].id);
        setSelectedStatementMemberId((prev) => prev || data.members[0].id);
        setMemSlot(String(data.members.length + 1));
      }
      const contribScheds = data.schedules.filter((s) => s.scheduleType === 'CONTRIBUTION_PERIOD');
      if (contribScheds.length > 0) {
        setCntScheduleId((prev) => prev || contribScheds[0].id);
      }
      const payoutScheds = data.schedules.filter(
        (s) => s.scheduleType === 'PAYOUT_TURN' && s.status === 'scheduled'
      );
      if (payoutScheds.length > 0) {
        setPyoScheduleId((prev) => prev || payoutScheds[0].id);
        if (payoutScheds[0].beneficiaryMemberId) {
          setPyoBeneficiaryId(payoutScheds[0].beneficiaryMemberId);
        }
      }
    } catch (err) {
      setBanner({
        kind: 'danger',
        text: err instanceof Error ? err.message : 'Could not load Susu ledger.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = susuService.subscribeAuth((uid) => {
      setAuthUid(uid);
      void refresh(uid);
    });
    return unsub;
  }, [refresh]);

  const refDate = todayAccraDate();
  const graceDays = snap?.settings?.gracePeriodDays ?? 2;

  const reconciliation = useMemo(() => {
    if (!snap) return null;
    return computeGroupReconciliation({
      members: snap.members,
      schedules: snap.schedules,
      contributions: snap.contributions,
      payouts: snap.payouts,
      gracePeriodDays: graceDays,
      referenceDateYmd: refDate,
    });
  }, [snap, graceDays, refDate]);

  const missedRows = useMemo(() => {
    if (!snap) return [];
    return computeMissedContributions({
      members: snap.members,
      schedules: snap.schedules,
      contributions: snap.contributions,
      gracePeriodDays: graceDays,
      referenceDateYmd: refDate,
    });
  }, [snap, graceDays, refDate]);

  const memberStatements = useMemo(() => {
    if (!snap) return [];
    return computeMemberStatements({
      members: snap.members,
      schedules: snap.schedules,
      contributions: snap.contributions,
      payouts: snap.payouts,
      gracePeriodDays: graceDays,
      referenceDateYmd: refDate,
    });
  }, [snap, graceDays, refDate]);

  const reversedContribIds = useMemo(
    () => getReversedEntryIds(snap?.contributions ?? []),
    [snap?.contributions]
  );
  const reversedPayoutIds = useMemo(
    () => getReversedEntryIds(snap?.payouts ?? []),
    [snap?.payouts]
  );

  if (authUid === undefined || (loading && !snap)) {
    return (
      <div style={{ maxWidth: 520, margin: '2rem auto', padding: '0 1rem' }}>
        <LoadingState message="Opening SusuManager Ghana ledger..." />
      </div>
    );
  }

  const user = snap?.currentUser ?? null;
  const isAdmin = user?.platformRole === 'admin';
  const groupRole: SusuGroupRole = snap?.membership?.role ?? 'member';
  const canRecord = groupRole === 'owner' || groupRole === 'treasurer';
  const isOwner = groupRole === 'owner';

  const switchRole = async (targetUid: string, goTo = '/') => {
    susuService.switchDemoRole(targetUid);
    setAuthUid(targetUid);
    await refresh(targetUid);
    navigate(goTo);
  };

  if (!user) {
    return (
      <div style={{ maxWidth: 460, margin: '1.5rem auto', padding: '0 1rem' }}>
        <div className="gh-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.75rem' }}>
            <span className="gh-brand-mark" style={{ background: '#7c2d12' }}>SU</span>
            <div>
              <h1 style={{ margin: 0, fontSize: '1.25rem' }}>SusuManager Ghana</h1>
              <p className="gh-hint" style={{ margin: 0 }}>Non-Custodial Susu &amp; Welfare Group Ledger</p>
            </div>
          </div>

          <div className="gh-alert gh-alert-info" style={{ fontSize: '0.83rem' }}>
            {NON_CUSTODIAL_BANNER}
          </div>

          {banner && (
            <div className={`gh-alert gh-alert-${banner.kind}`} role="alert">
              {banner.text}
            </div>
          )}

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setBanner(null);
              try {
                if (authMode === 'signin') {
                  await susuService.signInEmail(authEmail, authPass);
                } else {
                  await susuService.registerEmail(authName, authEmail, authPass);
                }
                const conn = susuService.isFirebaseConfigured();
                if (!conn) {
                  const uid = localStorage.getItem('susu_manager_gh_v1_active_uid');
                  setAuthUid(uid);
                  await refresh(uid);
                }
              } catch (err) {
                setBanner({
                  kind: 'danger',
                  text: err instanceof Error ? err.message : 'Sign-in failed.',
                });
              } finally {
                setBusy(false);
              }
            }}
          >
            {authMode === 'register' && (
              <div className="gh-field">
                <label className="gh-label" htmlFor="susu-fullname">Full Name</label>
                <input
                  id="susu-fullname"
                  className="gh-input"
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  placeholder="e.g. Akosua Boateng"
                  required
                />
              </div>
            )}
            <div className="gh-field">
              <label className="gh-label" htmlFor="susu-email">Email Address</label>
              <input
                id="susu-email"
                type="email"
                className="gh-input"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="ama.serwaa@makolasusu.gh"
                required
              />
            </div>
            <div className="gh-field">
              <label className="gh-label" htmlFor="susu-pass">Password</label>
              <input
                id="susu-pass"
                type="password"
                className="gh-input"
                value={authPass}
                onChange={(e) => setAuthPass(e.target.value)}
                placeholder="Minimum 6 characters"
                required
              />
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>
                {busy ? 'Signing in...' : authMode === 'signin' ? 'Sign In' : 'Create Account'}
              </button>
              <button
                type="button"
                className="gh-btn gh-btn-secondary"
                onClick={() => setAuthMode((m) => (m === 'signin' ? 'register' : 'signin'))}
              >
                {authMode === 'signin' ? 'Need an account?' : 'Back to Sign In'}
              </button>
              <button
                type="button"
                className="gh-btn gh-btn-secondary"
                disabled={!susuService.isFirebaseConfigured()}
                title={
                  susuService.isFirebaseConfigured()
                    ? 'Sign in with Google'
                    : 'Configure .env Firebase Spark credentials to enable Google Sign-In'
                }
                onClick={async () => {
                  try {
                    await susuService.signInGoogle();
                  } catch (err) {
                    setBanner({
                      kind: 'danger',
                      text: err instanceof Error ? err.message : 'Google sign-in unavailable.',
                    });
                  }
                }}
              >
                Google Sign-In
              </button>
            </div>
          </form>

          {!susuService.isFirebaseConfigured() && (
            <div style={{ marginTop: '1.2rem', borderTop: '1px solid var(--gh-border)', paddingTop: '0.9rem' }}>
              <p style={{ fontWeight: 700, margin: '0 0 0.5rem', fontSize: '0.9rem' }}>
                Instant Ghana Susu Demo Roles (Offline Local Mode)
              </p>
              <div style={{ display: 'grid', gap: '0.45rem' }}>
                <button
                  type="button"
                  className="gh-btn gh-btn-secondary"
                  onClick={() => void switchRole('usr_ama_owner', '/')}
                >
                  Ama Serwaa — Group Owner (Makola Cloth Sellers)
                </button>
                <button
                  type="button"
                  className="gh-btn gh-btn-secondary"
                  onClick={() => void switchRole('usr_kwabena_treasurer', '/')}
                >
                  Kwabena Mensah — Group Treasurer
                </button>
                <button
                  type="button"
                  className="gh-btn gh-btn-secondary"
                  onClick={() => void switchRole('usr_efua_member', '/')}
                >
                  Efua Quansah — Member Viewer (Read-Only)
                </button>
                <button
                  type="button"
                  className="gh-btn gh-btn-secondary"
                  onClick={() => void switchRole('usr_susu_admin', '/admin')}
                >
                  Nii Kpakpo — Platform Support Admin (Isolated)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  const staleMins = snap ? minutesElapsed(snap.fetchedAt) : 0;

  return (
    <AppShell
      appName="SusuManager Ghana"
      appShortMark="SU"
      subtitle={snap?.group?.name ?? 'Non-Custodial Susu Record Keeping'}
      roleLabel={isAdmin ? 'Platform Admin' : `Group ${groupRole}`}
      dataModeLabel={snap?.mode === 'firebase' ? 'Firebase Live' : 'Ghana Demo'}
      bannerNotice={NON_CUSTODIAL_BANNER}
      navItems={NAV_ITEMS}
      isAdmin={isAdmin}
      headerActions={
        <button
          type="button"
          className="gh-btn gh-btn-secondary"
          style={{ padding: '0.4rem 0.65rem' }}
          onClick={async () => {
            await susuService.signOutUser();
            setAuthUid(null);
            await refresh(null);
            navigate('/login');
          }}
        >
          Sign Out
        </button>
      }
    >
      {banner && (
        <div className={`gh-alert gh-alert-${banner.kind}`} role="status">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <span>{banner.text}</span>
            <button
              type="button"
              className="gh-btn gh-btn-secondary"
              style={{ minHeight: 34, padding: '0.2rem 0.55rem' }}
              onClick={() => setBanner(null)}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {staleMins >= 10 && (
        <div className="gh-alert gh-alert-warning" role="status">
          Ledger snapshot is {staleMins} minutes old.{' '}
          <button
            type="button"
            className="gh-btn gh-btn-secondary"
            style={{ marginLeft: '0.5rem', minHeight: 34, padding: '0.2rem 0.6rem' }}
            onClick={() => void refresh(user.uid)}
          >
            Refresh Now
          </button>
        </div>
      )}

      <Routes>
        <Route path="/login" element={<Navigate to={isAdmin ? '/admin' : '/'} replace />} />

        {/* 1. Group Dashboard */}
        <Route
          path="/"
          element={
            isAdmin ? (
              <Navigate to="/admin" replace />
            ) : !snap?.group ? (
              <EmptyState
                title="No Susu Group Assigned Yet"
                description="Create a non-custodial Susu or Welfare Association ledger to begin tracking member contributions and rotating payouts."
                action={
                  <Link to="/create-group" className="gh-btn gh-btn-primary">
                    Create Susu Group
                  </Link>
                }
              />
            ) : (
              <div>
                <PageHeader
                  title={snap.group.name}
                  description={`${snap.group.cycleName} • ${snap.group.location} • Standard ${formatGHS(snap.group.standardContributionPesewas)} (${snap.group.frequency})`}
                  actions={
                    canRecord ? (
                      <>
                        <Link to="/record-contribution" className="gh-btn gh-btn-primary">
                          + Record Contribution
                        </Link>
                        <Link to="/payouts" className="gh-btn gh-btn-secondary">
                          Record External Payout
                        </Link>
                      </>
                    ) : undefined
                  }
                />

                {reconciliation && (
                  <div className="gh-grid-stats" style={{ marginBottom: '1rem' }}>
                    <StatCard
                      label="Net Contributions Recorded"
                      value={formatGHS(reconciliation.netContributionsPesewas)}
                      hint="Append-only contributions minus reversals"
                      tone="positive"
                    />
                    <StatCard
                      label="Net Payouts Recorded"
                      value={formatGHS(reconciliation.netPayoutsPesewas)}
                      hint="Handed over externally to beneficiaries"
                    />
                    <StatCard
                      label="External Treasurer Balance"
                      value={formatGHS(reconciliation.externalTreasurerBalancePesewas)}
                      hint="Held outside app by Treasurer (not in app)"
                      tone="warning"
                    />
                    <StatCard
                      label="Missed / Arrears Total"
                      value={formatGHS(reconciliation.totalArrearsPesewas)}
                      hint={`${missedRows.length} overdue schedule slot(s)`}
                      tone={reconciliation.totalArrearsPesewas > 0 ? 'danger' : 'positive'}
                    />
                  </div>
                )}

                <div className="gh-card">
                  <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>
                    Recent Contribution &amp; Payout Ledger Entries
                  </h2>
                  {snap.contributions.length === 0 ? (
                    <p className="gh-hint">No contributions recorded yet.</p>
                  ) : (
                    <div style={{ display: 'grid', gap: '0.55rem' }}>
                      {snap.contributions.slice(0, 6).map((c) => (
                        <div
                          key={c.id}
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            justifyContent: 'space-between',
                            gap: '0.5rem',
                            padding: '0.65rem',
                            border: '1px solid var(--gh-border)',
                            borderRadius: 10,
                          }}
                        >
                          <div>
                            <strong>{c.memberName}</strong>{' '}
                            <span
                              className={`gh-badge ${
                                c.entryType === 'CONTRIBUTION_REVERSAL'
                                  ? 'gh-badge-red'
                                  : 'gh-badge-green'
                              }`}
                            >
                              {c.entryType}
                            </span>
                            <div className="gh-hint">
                              {c.periodCode} • {c.method} • Ref: {c.receiptRef} • Recorded by {c.recordedByName}
                            </div>
                          </div>
                          <div style={{ fontWeight: 800 }}>
                            {c.entryType === 'CONTRIBUTION_REVERSAL' ? '-' : '+'}
                            {formatGHS(c.amountPesewas)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )
          }
        />

        {/* 2. Create / Edit Group */}
        <Route
          path="/create-group"
          element={
            <div className="gh-card">
              <PageHeader
                title={snap?.group && isOwner ? 'Update Susu Group Details' : 'Create Non-Custodial Susu Group'}
                description="Configure group rotation frequency, standard contribution in GHS, and non-custodial terms."
              />
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setBusy(true);
                  setBanner(null);
                  try {
                    const stdPesewas = parseGHSToPesewas(grpStdGhs);
                    await susuService.createOrUpdateGroup({
                      actor: user,
                      existing: isOwner ? snap?.group ?? null : null,
                      name: grpName,
                      groupType: grpType,
                      location: grpLocation,
                      cycleName: grpCycle,
                      frequency: grpFreq,
                      standardContributionPesewas: stdPesewas,
                      ownerPhone: grpPhone,
                      custodyDisclaimerAccepted: grpAck,
                    });
                    await refresh(user.uid);
                    setBanner({ kind: 'success', text: 'Susu group ledger saved.' });
                    navigate('/');
                  } catch (err) {
                    setBanner({
                      kind: 'danger',
                      text: err instanceof Error ? err.message : 'Could not save Susu group.',
                    });
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <div className="gh-field">
                  <label className="gh-label" htmlFor="grp-name">Group / Association Name</label>
                  <input
                    id="grp-name"
                    className="gh-input"
                    value={grpName}
                    onChange={(e) => setGrpName(e.target.value)}
                    placeholder="e.g. Adenta Teachers Rotating Susu"
                    required
                  />
                </div>
                <div className="gh-field">
                  <label className="gh-label" htmlFor="grp-type">Group Structure</label>
                  <select
                    id="grp-type"
                    className="gh-select"
                    value={grpType}
                    onChange={(e) => setGrpType(e.target.value as SusuGroupType)}
                  >
                    <option value="ROTATING_SUSU">Rotating Savings (Merry-Go-Round Susu)</option>
                    <option value="WELFARE_ASSOCIATION">Church / Alumni / Market Welfare</option>
                    <option value="INDIVIDUAL_COLLECTOR">Individual Susu Collector Ledger</option>
                  </select>
                </div>
                <div className="gh-field">
                  <label className="gh-label" htmlFor="grp-loc">Market / Town / Community</label>
                  <input
                    id="grp-loc"
                    className="gh-input"
                    value={grpLocation}
                    onChange={(e) => setGrpLocation(e.target.value)}
                    placeholder="e.g. Makola Market Block C, Accra"
                    required
                  />
                </div>
                <div className="gh-field">
                  <label className="gh-label" htmlFor="grp-cycle">Active Cycle Name</label>
                  <input
                    id="grp-cycle"
                    className="gh-input"
                    value={grpCycle}
                    onChange={(e) => setGrpCycle(e.target.value)}
                    placeholder="e.g. Q4 2026 Weekly Rotation"
                    required
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.75rem' }}>
                  <div className="gh-field">
                    <label className="gh-label" htmlFor="grp-freq">Contribution Frequency</label>
                    <select
                      id="grp-freq"
                      className="gh-select"
                      value={grpFreq}
                      onChange={(e) => setGrpFreq(e.target.value as SusuFrequency)}
                    >
                      <option value="DAILY">Daily</option>
                      <option value="WEEKLY">Weekly</option>
                      <option value="MONTHLY">Monthly</option>
                    </select>
                  </div>
                  <div className="gh-field">
                    <label className="gh-label" htmlFor="grp-std">Standard Contribution (GHS)</label>
                    <input
                      id="grp-std"
                      className="gh-input"
                      inputMode="decimal"
                      value={grpStdGhs}
                      onChange={(e) => setGrpStdGhs(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="gh-field">
                  <label className="gh-label" htmlFor="grp-phone">Owner Ghana Phone</label>
                  <input
                    id="grp-phone"
                    className="gh-input"
                    value={grpPhone}
                    onChange={(e) => setGrpPhone(e.target.value)}
                    placeholder="0244612301"
                    required
                  />
                </div>
                <div className="gh-field">
                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', minHeight: 44 }}>
                    <input
                      type="checkbox"
                      checked={grpAck}
                      onChange={(e) => setGrpAck(e.target.checked)}
                      style={{ width: 20, height: 20, marginTop: 3 }}
                    />
                    <span style={{ fontSize: '0.88rem' }}>
                      I understand SusuManager Ghana is strictly for <strong>record keeping only</strong> and never collects, holds, moves, or guarantees members&apos; money.
                    </span>
                  </label>
                </div>
                <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>
                  {busy ? 'Saving...' : snap?.group && isOwner ? 'Save Group Changes' : 'Create New Susu Group'}
                </button>
              </form>
            </div>
          }
        />

        {/* 3. Members */}
        <Route
          path="/members"
          element={
            <div>
              <PageHeader
                title="Susu Group Members & Roles"
                description="Manage rotation slots and officer permissions (Owner, Treasurer, Read-Only Member Viewer)."
              />
              {isOwner && snap?.group && (
                <div className="gh-card">
                  <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>Add Susu Member</h2>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setBusy(true);
                      try {
                        await susuService.addMember({
                          actor: user,
                          actorRole: groupRole,
                          groupId: snap.group!.id,
                          memberName: memName,
                          phone: memPhone,
                          memberEmail: memEmail,
                          linkedUid: memUid,
                          role: memRole,
                          rotationOrder: Number.parseInt(memSlot, 10),
                        });
                        setMemName('');
                        setMemPhone('');
                        setMemEmail('');
                        setMemUid('');
                        await refresh(user.uid);
                        setBanner({ kind: 'success', text: 'Member added to Susu roster.' });
                      } catch (err) {
                        setBanner({
                          kind: 'danger',
                          text: err instanceof Error ? err.message : 'Failed to add member.',
                        });
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.7rem' }}>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="mem-name">Member Name</label>
                        <input
                          id="mem-name"
                          className="gh-input"
                          value={memName}
                          onChange={(e) => setMemName(e.target.value)}
                          placeholder="e.g. Akosua Boateng"
                          required
                        />
                      </div>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="mem-phone">Ghana Phone</label>
                        <input
                          id="mem-phone"
                          className="gh-input"
                          value={memPhone}
                          onChange={(e) => setMemPhone(e.target.value)}
                          placeholder="0244991100"
                          required
                        />
                      </div>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="mem-slot">Rotation Slot #</label>
                        <input
                          id="mem-slot"
                          type="number"
                          min={1}
                          className="gh-input"
                          value={memSlot}
                          onChange={(e) => setMemSlot(e.target.value)}
                          required
                        />
                      </div>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="mem-role">Group Role</label>
                        <select
                          id="mem-role"
                          className="gh-select"
                          value={memRole}
                          onChange={(e) => setMemRole(e.target.value as SusuGroupRole)}
                        >
                          <option value="member">Member Viewer (Read-Only)</option>
                          <option value="treasurer">Treasurer (Requires Linked UID)</option>
                        </select>
                      </div>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="mem-email">Email (Optional for Roster)</label>
                        <input
                          id="mem-email"
                          type="email"
                          className="gh-input"
                          value={memEmail}
                          onChange={(e) => setMemEmail(e.target.value)}
                          placeholder="akosua@gh.com"
                        />
                      </div>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="mem-uid">Linked Auth UID (Optional)</label>
                        <input
                          id="mem-uid"
                          className="gh-input"
                          value={memUid}
                          onChange={(e) => setMemUid(e.target.value)}
                          placeholder="Blank for offline trader"
                        />
                      </div>
                    </div>
                    <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>
                      {busy ? 'Adding...' : 'Add to Susu Roster'}
                    </button>
                  </form>
                </div>
              )}

              <div className="gh-card">
                <div className="gh-field">
                  <label className="gh-label" htmlFor="mem-search">Filter Members</label>
                  <input
                    id="mem-search"
                    className="gh-input"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Search by name or phone..."
                  />
                </div>
                <div style={{ display: 'grid', gap: '0.6rem' }}>
                  {(snap?.members ?? [])
                    .filter(
                      (m) =>
                        m.memberName.toLowerCase().includes(memberSearch.toLowerCase()) ||
                        m.phone.includes(memberSearch)
                    )
                    .sort((a, b) => a.rotationOrder - b.rotationOrder)
                    .map((m) => (
                      <div
                        key={m.id}
                        style={{
                          padding: '0.75rem',
                          border: '1px solid var(--gh-border)',
                          borderRadius: 10,
                          display: 'flex',
                          flexWrap: 'wrap',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '0.5rem',
                        }}
                      >
                        <div>
                          <strong>
                            Slot #{m.rotationOrder} — {m.memberName}
                          </strong>{' '}
                          <span className="gh-badge gh-badge-green">{m.role}</span>{' '}
                          {!m.active && <span className="gh-badge gh-badge-red">Archived</span>}
                          <div className="gh-hint">
                            {m.phone} {m.memberEmail ? `• ${m.memberEmail}` : '• Offline Roster Trader'}
                          </div>
                        </div>
                        {isOwner && m.role !== 'owner' && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                            {m.uid && (
                              <button
                                type="button"
                                className="gh-btn gh-btn-secondary"
                                disabled={busy}
                                onClick={async () => {
                                  const nextRole: SusuGroupRole =
                                    m.role === 'treasurer' ? 'member' : 'treasurer';
                                  await susuService.updateMemberRoleOrStatus({
                                    actor: user,
                                    actorRole: groupRole,
                                    member: m,
                                    role: nextRole,
                                    active: m.active,
                                  });
                                  await refresh(user.uid);
                                  setBanner({
                                    kind: 'success',
                                    text: `${m.memberName} role set to ${nextRole}.`,
                                  });
                                }}
                              >
                                {m.role === 'treasurer' ? 'Set as Viewer' : 'Make Treasurer'}
                              </button>
                            )}
                            <button
                              type="button"
                              className="gh-btn gh-btn-secondary"
                              disabled={busy}
                              onClick={async () => {
                                await susuService.updateMemberRoleOrStatus({
                                  actor: user,
                                  actorRole: groupRole,
                                  member: m,
                                  role: m.role,
                                  active: !m.active,
                                });
                                await refresh(user.uid);
                              }}
                            >
                              {m.active ? 'Archive' : 'Reactivate'}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            </div>
          }
        />

        {/* 4. Contribution Schedule */}
        <Route
          path="/schedule"
          element={
            <div>
              <PageHeader
                title="Contribution Schedule"
                description="Scheduled contribution periods, expected per-member amounts, and collection progress."
              />
              {canRecord && snap?.group && (
                <div className="gh-card">
                  <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>Add Schedule Period or Rotation Turn</h2>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setBusy(true);
                      try {
                        const pesewas = parseGHSToPesewas(schAmountGhs);
                        const ben =
                          schType === 'PAYOUT_TURN'
                            ? snap.members.find((m) => m.id === schBeneficiaryId) ?? null
                            : null;
                        await susuService.addScheduleItem({
                          actor: user,
                          actorRole: groupRole,
                          groupId: snap.group!.id,
                          scheduleType: schType,
                          periodCode: schPeriod,
                          label: schLabel,
                          dueDate: schDue,
                          expectedAmountPesewas: pesewas,
                          beneficiaryMember: ben,
                          rotationOrder: Number.parseInt(schOrder, 10),
                        });
                        await refresh(user.uid);
                        setBanner({ kind: 'success', text: 'Schedule item added.' });
                      } catch (err) {
                        setBanner({
                          kind: 'danger',
                          text: err instanceof Error ? err.message : 'Could not add schedule.',
                        });
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.7rem' }}>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="sch-type">Schedule Type</label>
                        <select
                          id="sch-type"
                          className="gh-select"
                          value={schType}
                          onChange={(e) =>
                            setSchType(e.target.value as 'CONTRIBUTION_PERIOD' | 'PAYOUT_TURN')
                          }
                        >
                          <option value="CONTRIBUTION_PERIOD">Contribution Period</option>
                          <option value="PAYOUT_TURN">Payout Rotation Turn</option>
                        </select>
                      </div>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="sch-period">Period Code</label>
                        <input
                          id="sch-period"
                          className="gh-input"
                          value={schPeriod}
                          onChange={(e) => setSchPeriod(e.target.value)}
                          required
                        />
                      </div>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="sch-label">Label</label>
                        <input
                          id="sch-label"
                          className="gh-input"
                          value={schLabel}
                          onChange={(e) => setSchLabel(e.target.value)}
                          required
                        />
                      </div>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="sch-due">Due Date</label>
                        <input
                          id="sch-due"
                          type="date"
                          className="gh-input"
                          value={schDue}
                          onChange={(e) => setSchDue(e.target.value)}
                          required
                        />
                      </div>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="sch-amt">Expected Amount (GHS)</label>
                        <input
                          id="sch-amt"
                          className="gh-input"
                          inputMode="decimal"
                          value={schAmountGhs}
                          onChange={(e) => setSchAmountGhs(e.target.value)}
                          required
                        />
                      </div>
                      {schType === 'PAYOUT_TURN' && (
                        <div className="gh-field">
                          <label className="gh-label" htmlFor="sch-ben">Beneficiary Member</label>
                          <select
                            id="sch-ben"
                            className="gh-select"
                            value={schBeneficiaryId}
                            onChange={(e) => setSchBeneficiaryId(e.target.value)}
                            required
                          >
                            <option value="">Select member...</option>
                            {snap.members.map((m) => (
                              <option key={m.id} value={m.id}>
                                Slot #{m.rotationOrder} — {m.memberName}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="sch-ord">Sequence Order</label>
                        <input
                          id="sch-ord"
                          type="number"
                          min={1}
                          className="gh-input"
                          value={schOrder}
                          onChange={(e) => setSchOrder(e.target.value)}
                        />
                      </div>
                    </div>
                    <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>
                      Save Schedule Item
                    </button>
                  </form>
                </div>
              )}

              <div className="gh-card">
                <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>Contribution Periods</h2>
                <div style={{ display: 'grid', gap: '0.65rem' }}>
                  {(snap?.schedules ?? [])
                    .filter((s) => s.scheduleType === 'CONTRIBUTION_PERIOD')
                    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
                    .map((s) => {
                      const activeMembers = (snap?.members ?? []).filter((m) => m.active);
                      const expectedPot = s.expectedAmountPesewas * activeMembers.length;
                      const collected = activeMembers.reduce(
                        (acc, m) =>
                          acc +
                          computeMemberPeriodNetPesewas(
                            snap?.contributions ?? [],
                            m.id,
                            s.periodCode,
                            s.id
                          ),
                        0
                      );
                      return (
                        <div
                          key={s.id}
                          style={{
                            padding: '0.75rem',
                            border: '1px solid var(--gh-border)',
                            borderRadius: 10,
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                            <strong>
                              {s.periodCode}: {s.label}
                            </strong>
                            <span className="gh-badge gh-badge-blue">Due {s.dueDate}</span>
                          </div>
                          <div className="gh-hint" style={{ marginTop: '0.3rem' }}>
                            Per member: {formatGHS(s.expectedAmountPesewas)} • Recorded:{' '}
                            <strong>{formatGHS(collected)}</strong> of {formatGHS(expectedPot)} expected
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          }
        />

        {/* 5. Record Contribution */}
        <Route
          path="/record-contribution"
          element={
            <div>
              <PageHeader
                title="Record External Contribution"
                description="Log cash, MoMo, or bank-slip contributions received outside the app. Entries are append-only."
              />
              {!canRecord ? (
                <div className="gh-alert gh-alert-info">
                  You are signed in as a <strong>Member Viewer</strong>. Only the Group Owner or Treasurer can record contributions. You can inspect all entries below.
                </div>
              ) : (
                snap?.group && (
                  <div className="gh-card">
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        setBusy(true);
                        setBanner(null);
                        try {
                          const member = snap.members.find((m) => m.id === cntMemberId);
                          if (!member) throw new Error('Select a Susu member.');
                          const sched =
                            snap.schedules.find((s) => s.id === cntScheduleId) ?? null;
                          const pesewas = parseGHSToPesewas(cntAmountGhs);
                          await susuService.recordContribution({
                            actor: user,
                            actorRole: groupRole,
                            groupId: snap.group!.id,
                            member,
                            schedule: sched,
                            periodCode: sched?.periodCode ?? cntPeriodCode,
                            amountPesewas: pesewas,
                            method: cntMethod,
                            receiptRef: cntRef,
                            submissionKey: cntSubKey,
                          });
                          setCntRef('');
                          setCntSubKey(String(Date.now()));
                          await refresh(user.uid);
                          setBanner({
                            kind: 'success',
                            text: `Recorded external contribution of ${formatGHS(pesewas)} for ${member.memberName}.`,
                          });
                        } catch (err) {
                          setBanner({
                            kind: 'danger',
                            text: err instanceof Error ? err.message : 'Failed to record contribution.',
                          });
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.7rem' }}>
                        <div className="gh-field">
                          <label className="gh-label" htmlFor="cnt-member">Member</label>
                          <select
                            id="cnt-member"
                            className="gh-select"
                            value={cntMemberId}
                            onChange={(e) => setCntMemberId(e.target.value)}
                            required
                          >
                            {snap.members
                              .filter((m) => m.active)
                              .map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.memberName} (Slot #{m.rotationOrder})
                                </option>
                              ))}
                          </select>
                        </div>
                        <div className="gh-field">
                          <label className="gh-label" htmlFor="cnt-sched">Scheduled Period</label>
                          <select
                            id="cnt-sched"
                            className="gh-select"
                            value={cntScheduleId}
                            onChange={(e) => {
                              setCntScheduleId(e.target.value);
                              const found = snap.schedules.find((s) => s.id === e.target.value);
                              if (found) setCntPeriodCode(found.periodCode);
                            }}
                          >
                            <option value="">Custom Period Code</option>
                            {snap.schedules
                              .filter((s) => s.scheduleType === 'CONTRIBUTION_PERIOD')
                              .map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.periodCode} — {s.label}
                                </option>
                              ))}
                          </select>
                        </div>
                        {!cntScheduleId && (
                          <div className="gh-field">
                            <label className="gh-label" htmlFor="cnt-pcode">Period Code</label>
                            <input
                              id="cnt-pcode"
                              className="gh-input"
                              value={cntPeriodCode}
                              onChange={(e) => setCntPeriodCode(e.target.value)}
                              required
                            />
                          </div>
                        )}
                        <div className="gh-field">
                          <label className="gh-label" htmlFor="cnt-amt">Amount Received Externally (GHS)</label>
                          <input
                            id="cnt-amt"
                            className="gh-input"
                            inputMode="decimal"
                            value={cntAmountGhs}
                            onChange={(e) => setCntAmountGhs(e.target.value)}
                            required
                          />
                        </div>
                        <div className="gh-field">
                          <label className="gh-label" htmlFor="cnt-method">External Receipt Channel</label>
                          <select
                            id="cnt-method"
                            className="gh-select"
                            value={cntMethod}
                            onChange={(e) => setCntMethod(e.target.value as RecordChannel)}
                          >
                            <option value="MOMO_RECORD">MoMo Transfer Record (External)</option>
                            <option value="CASH_RECORD">Physical Cash Passbook Record</option>
                            <option value="BANK_SLIP_RECORD">Bank Deposit Slip Record</option>
                          </select>
                        </div>
                        <div className="gh-field">
                          <label className="gh-label" htmlFor="cnt-ref">MoMo / Passbook Reference</label>
                          <input
                            id="cnt-ref"
                            className="gh-input"
                            value={cntRef}
                            onChange={(e) => setCntRef(e.target.value)}
                            placeholder="e.g. MTN-MOMO-882910 or BOOK-P15"
                            required
                          />
                        </div>
                      </div>
                      <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>
                        {busy ? 'Recording...' : 'Append Contribution Record'}
                      </button>
                    </form>
                  </div>
                )
              )}

              <div className="gh-card">
                <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>
                  Append-Only Contribution Ledger (Corrections by Reversing Entry)
                </h2>
                <div style={{ display: 'grid', gap: '0.55rem' }}>
                  {(snap?.contributions ?? []).map((c) => {
                    const alreadyReversed = reversedContribIds.has(c.id);
                    return (
                      <div
                        key={c.id}
                        style={{
                          padding: '0.7rem',
                          border: '1px solid var(--gh-border)',
                          borderRadius: 10,
                          display: 'flex',
                          flexWrap: 'wrap',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '0.5rem',
                        }}
                      >
                        <div>
                          <strong>{c.memberName}</strong>{' '}
                          <span
                            className={`gh-badge ${
                              c.entryType === 'CONTRIBUTION_REVERSAL'
                                ? 'gh-badge-red'
                                : 'gh-badge-green'
                            }`}
                          >
                            {c.entryType}
                          </span>{' '}
                          {alreadyReversed && (
                            <span className="gh-badge gh-badge-amber">Reversed</span>
                          )}
                          <div className="gh-hint">
                            {c.periodCode} • {c.method} ({c.receiptRef}) • {c.businessDate}
                            {c.reversalReason ? ` • Reason: ${c.reversalReason}` : ''}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <strong>
                            {c.entryType === 'CONTRIBUTION_REVERSAL' ? '-' : '+'}
                            {formatGHS(c.amountPesewas)}
                          </strong>
                          {canRecord && c.entryType === 'CONTRIBUTION' && !alreadyReversed && (
                            <button
                              type="button"
                              className="gh-btn gh-btn-danger"
                              style={{ padding: '0.35rem 0.65rem' }}
                              onClick={() => {
                                setRevTargetContrib(c);
                                setRevReason('');
                              }}
                            >
                              Reverse
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          }
        />

        {/* 6. Missed Contributions */}
        <Route
          path="/missed"
          element={
            <div>
              <PageHeader
                title="Missed Contributions & Arrears"
                description={`Calculated deterministically as of ${refDate} (Africa/Accra) with ${graceDays}-day grace period.`}
              />
              {missedRows.length === 0 ? (
                <EmptyState
                  title="Zero Missed Contributions!"
                  description="All active Susu members are up to date for periods past the grace window."
                />
              ) : (
                <div className="gh-card">
                  <div style={{ display: 'grid', gap: '0.65rem' }}>
                    {missedRows.map((row) => {
                      const reminderText = `Good day ${row.memberName}, friendly reminder from ${snap?.group?.name ?? 'our Susu group'} ledger: ${row.scheduleLabel} (${row.periodCode}, due ${row.dueDate}) shows a remaining record balance of ${formatGHS(row.shortfallPesewas)}. Kindly settle directly with the Group Treasurer. (SusuManager Ghana is record-keeping only.)`;
                      return (
                        <div
                          key={`${row.scheduleId}_${row.memberId}`}
                          style={{
                            padding: '0.75rem',
                            border: '1px solid var(--gh-border)',
                            borderRadius: 10,
                            display: 'flex',
                            flexWrap: 'wrap',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '0.5rem',
                          }}
                        >
                          <div>
                            <strong>{row.memberName}</strong>{' '}
                            <span className="gh-badge gh-badge-red">
                              Shortfall {formatGHS(row.shortfallPesewas)}
                            </span>
                            <div className="gh-hint">
                              {row.scheduleLabel} ({row.periodCode}) • Due {row.dueDate} ({row.daysOverdueAfterGrace}d past grace) • Paid {formatGHS(row.paidNetPesewas)} of {formatGHS(row.expectedPesewas)}
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="gh-btn gh-btn-secondary"
                              onClick={() => {
                                navigator.clipboard?.writeText(reminderText);
                                setBanner({
                                  kind: 'info',
                                  text: `Copied non-custodial WhatsApp reminder for ${row.memberName}.`,
                                });
                              }}
                            >
                              Copy Reminder
                            </button>
                            {canRecord && (
                              <button
                                type="button"
                                className="gh-btn gh-btn-primary"
                                onClick={() => {
                                  setCntMemberId(row.memberId);
                                  setCntScheduleId(row.scheduleId);
                                  setCntAmountGhs((row.shortfallPesewas / 100).toFixed(2));
                                  navigate('/record-contribution');
                                }}
                              >
                                Record Catch-Up
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          }
        />

        {/* 7. Payout Schedule */}
        <Route
          path="/payouts"
          element={
            <div>
              <PageHeader
                title="Rotating Payout Schedule & External Handover Log"
                description="Track whose turn is next and record external payouts witnessed by group officers."
              />
              {canRecord && snap?.group && (
                <div className="gh-card">
                  <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>Record External Payout Handed Over</h2>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setBusy(true);
                      try {
                        const ben = snap.members.find((m) => m.id === pyoBeneficiaryId);
                        if (!ben) throw new Error('Select a beneficiary member.');
                        const sched =
                          snap.schedules.find((s) => s.id === pyoScheduleId) ?? null;
                        const pesewas = parseGHSToPesewas(pyoAmountGhs);
                        await susuService.recordPayout({
                          actor: user,
                          actorRole: groupRole,
                          groupId: snap.group!.id,
                          beneficiary: ben,
                          schedule: sched,
                          amountPesewas: pesewas,
                          method: pyoMethod,
                          witnessNote: pyoWitness,
                          submissionKey: pyoSubKey,
                        });
                        setPyoWitness('');
                        setPyoSubKey(String(Date.now()));
                        await refresh(user.uid);
                        setBanner({
                          kind: 'success',
                          text: `Recorded external payout of ${formatGHS(pesewas)} to ${ben.memberName}.`,
                        });
                      } catch (err) {
                        setBanner({
                          kind: 'danger',
                          text: err instanceof Error ? err.message : 'Could not record payout.',
                        });
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.7rem' }}>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="pyo-sched">Rotation Turn (Optional)</label>
                        <select
                          id="pyo-sched"
                          className="gh-select"
                          value={pyoScheduleId}
                          onChange={(e) => {
                            setPyoScheduleId(e.target.value);
                            const s = snap.schedules.find((x) => x.id === e.target.value);
                            if (s?.beneficiaryMemberId) setPyoBeneficiaryId(s.beneficiaryMemberId);
                            if (s) setPyoAmountGhs((s.expectedAmountPesewas / 100).toFixed(2));
                          }}
                        >
                          <option value="">Unscheduled / Welfare Assistance Payout</option>
                          {snap.schedules
                            .filter((s) => s.scheduleType === 'PAYOUT_TURN')
                            .map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.label} ({s.status})
                              </option>
                            ))}
                        </select>
                      </div>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="pyo-ben">Beneficiary Member</label>
                        <select
                          id="pyo-ben"
                          className="gh-select"
                          value={pyoBeneficiaryId}
                          onChange={(e) => setPyoBeneficiaryId(e.target.value)}
                          required
                        >
                          {snap.members.map((m) => (
                            <option key={m.id} value={m.id}>
                              Slot #{m.rotationOrder} — {m.memberName}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="pyo-amt">Payout Amount Handed Over (GHS)</label>
                        <input
                          id="pyo-amt"
                          className="gh-input"
                          inputMode="decimal"
                          value={pyoAmountGhs}
                          onChange={(e) => setPyoAmountGhs(e.target.value)}
                          required
                        />
                      </div>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="pyo-method">External Handover Method</label>
                        <select
                          id="pyo-method"
                          className="gh-select"
                          value={pyoMethod}
                          onChange={(e) => setPyoMethod(e.target.value as RecordChannel)}
                        >
                          <option value="MOMO_RECORD">External MoMo Transfer</option>
                          <option value="CASH_RECORD">Physical Cash Handover</option>
                          <option value="BANK_SLIP_RECORD">Bank Transfer / Cheque</option>
                        </select>
                      </div>
                    </div>
                    <div className="gh-field">
                      <label className="gh-label" htmlFor="pyo-wit">External Reference &amp; Witness Note</label>
                      <input
                        id="pyo-wit"
                        className="gh-input"
                        value={pyoWitness}
                        onChange={(e) => setPyoWitness(e.target.value)}
                        placeholder="e.g. Treasurer MoMo ref 771022 witnessed by Ama Serwaa"
                        required
                      />
                    </div>
                    <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>
                      {busy ? 'Recording...' : 'Append Payout Record'}
                    </button>
                  </form>
                </div>
              )}

              <div className="gh-card">
                <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>Scheduled Rotation Turns</h2>
                <div style={{ display: 'grid', gap: '0.55rem', marginBottom: '1rem' }}>
                  {(snap?.schedules ?? [])
                    .filter((s) => s.scheduleType === 'PAYOUT_TURN')
                    .sort((a, b) => a.rotationOrder - b.rotationOrder)
                    .map((s) => (
                      <div
                        key={s.id}
                        style={{
                          padding: '0.7rem',
                          border: '1px solid var(--gh-border)',
                          borderRadius: 10,
                          display: 'flex',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '0.4rem',
                        }}
                      >
                        <div>
                          <strong>
                            Turn #{s.rotationOrder}: {s.beneficiaryName ?? s.label}
                          </strong>
                          <div className="gh-hint">
                            Scheduled {s.dueDate} • Expected Pot {formatGHS(s.expectedAmountPesewas)}
                          </div>
                        </div>
                        <span
                          className={`gh-badge ${
                            s.status === 'completed' ? 'gh-badge-green' : 'gh-badge-amber'
                          }`}
                        >
                          {s.status}
                        </span>
                      </div>
                    ))}
                </div>

                <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>Append-Only Payout Ledger</h2>
                <div style={{ display: 'grid', gap: '0.55rem' }}>
                  {(snap?.payouts ?? []).map((p) => {
                    const alreadyReversed = reversedPayoutIds.has(p.id);
                    return (
                      <div
                        key={p.id}
                        style={{
                          padding: '0.7rem',
                          border: '1px solid var(--gh-border)',
                          borderRadius: 10,
                          display: 'flex',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          gap: '0.5rem',
                        }}
                      >
                        <div>
                          <strong>{p.beneficiaryName}</strong>{' '}
                          <span
                            className={`gh-badge ${
                              p.entryType === 'PAYOUT_REVERSAL' ? 'gh-badge-red' : 'gh-badge-green'
                            }`}
                          >
                            {p.entryType}
                          </span>
                          <div className="gh-hint">
                            {p.method} • {p.witnessNote} • {p.businessDate}
                            {p.reversalReason ? ` • Reversal: ${p.reversalReason}` : ''}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <strong>{formatGHS(p.amountPesewas)}</strong>
                          {canRecord && p.entryType === 'PAYOUT' && !alreadyReversed && (
                            <button
                              type="button"
                              className="gh-btn gh-btn-danger"
                              style={{ padding: '0.35rem 0.65rem' }}
                              onClick={() => {
                                setRevTargetPayout(p);
                                setRevReason('');
                              }}
                            >
                              Reverse
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          }
        />

        {/* 8. Member Statement */}
        <Route
          path="/statements"
          element={
            <div>
              <PageHeader
                title="Auditable Member Statement"
                description="Inspect every contribution, reversal, arrears balance, and payout for an individual Susu member."
              />
              <div className="gh-card">
                <div className="gh-field">
                  <label className="gh-label" htmlFor="stmt-mem">Select Member</label>
                  <select
                    id="stmt-mem"
                    className="gh-select"
                    value={selectedStatementMemberId}
                    onChange={(e) => setSelectedStatementMemberId(e.target.value)}
                  >
                    {(snap?.members ?? []).map((m) => (
                      <option key={m.id} value={m.id}>
                        Slot #{m.rotationOrder} — {m.memberName}
                      </option>
                    ))}
                  </select>
                </div>

                {(() => {
                  const st = memberStatements.find((x) => x.memberId === selectedStatementMemberId);
                  if (!st) return <p className="gh-hint">Select a member to view statement.</p>;
                  const entries = (snap?.contributions ?? []).filter(
                    (c) => c.memberId === st.memberId
                  );
                  return (
                    <div>
                      <div className="gh-grid-stats" style={{ marginBottom: '1rem' }}>
                        <StatCard label="Expected To Date" value={formatGHS(st.expectedToDatePesewas)} />
                        <StatCard
                          label="Net Contributed"
                          value={formatGHS(st.netContributedPesewas)}
                          tone="positive"
                        />
                        <StatCard
                          label="Arrears / Shortfall"
                          value={formatGHS(st.arrearsPesewas)}
                          tone={st.arrearsPesewas > 0 ? 'danger' : 'positive'}
                        />
                        <StatCard
                          label="External Payouts Received"
                          value={formatGHS(st.netPayoutsReceivedPesewas)}
                        />
                      </div>
                      <h3 style={{ fontSize: '0.98rem', margin: '0 0 0.5rem' }}>
                        Member Ledger History (Non-Custodial Record)
                      </h3>
                      {entries.length === 0 ? (
                        <p className="gh-hint">No contribution entries recorded for this member yet.</p>
                      ) : (
                        <div style={{ display: 'grid', gap: '0.45rem' }}>
                          {entries.map((c) => (
                            <div
                              key={c.id}
                              style={{
                                padding: '0.6rem',
                                border: '1px solid var(--gh-border)',
                                borderRadius: 8,
                                display: 'flex',
                                justifyContent: 'space-between',
                              }}
                            >
                              <span>
                                {c.businessDate} • {c.periodCode} • {c.entryType} ({c.receiptRef})
                              </span>
                              <strong>
                                {c.entryType === 'CONTRIBUTION_REVERSAL' ? '-' : '+'}
                                {formatGHS(c.amountPesewas)}
                              </strong>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          }
        />

        {/* 9. Reports */}
        <Route
          path="/reports"
          element={
            <div>
              <PageHeader
                title="Cycle Reconciliation Report"
                description="Full group cash-book reconciliation verifying contributions recorded against external payouts."
                actions={
                  <button
                    type="button"
                    className="gh-btn gh-btn-secondary"
                    onClick={() => {
                      const header = 'Member,Slot,ExpectedGHS,NetContributedGHS,ArrearsGHS,PayoutsReceivedGHS\n';
                      const rows = memberStatements
                        .map(
                          (s) =>
                            `"${s.memberName}",${s.rotationOrder},${(s.expectedToDatePesewas / 100).toFixed(2)},${(s.netContributedPesewas / 100).toFixed(2)},${(s.arrearsPesewas / 100).toFixed(2)},${(s.netPayoutsReceivedPesewas / 100).toFixed(2)}`
                        )
                        .join('\n');
                      const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `susu-reconciliation-${refDate}.csv`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    Export CSV Statement
                  </button>
                }
              />

              {reconciliation && (
                <div className="gh-card">
                  <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>
                    Channel Breakdown (External Receipts)
                  </h2>
                  <div className="gh-grid-stats">
                    <StatCard
                      label="MoMo Record Total"
                      value={formatGHS(reconciliation.byChannelNetContributions.MOMO_RECORD)}
                    />
                    <StatCard
                      label="Cash Passbook Total"
                      value={formatGHS(reconciliation.byChannelNetContributions.CASH_RECORD)}
                    />
                    <StatCard
                      label="Bank Slip Total"
                      value={formatGHS(reconciliation.byChannelNetContributions.BANK_SLIP_RECORD)}
                    />
                    <StatCard
                      label="Treasurer External Balance"
                      value={formatGHS(reconciliation.externalTreasurerBalancePesewas)}
                      tone="warning"
                    />
                  </div>
                </div>
              )}

              <div className="gh-card">
                <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>Member Reconciliation Table</h2>
                <div style={{ display: 'grid', gap: '0.5rem' }}>
                  {memberStatements.map((s) => (
                    <div
                      key={s.memberId}
                      style={{
                        padding: '0.7rem',
                        border: '1px solid var(--gh-border)',
                        borderRadius: 10,
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                      }}
                    >
                      <div>
                        <strong>
                          #{s.rotationOrder} {s.memberName}
                        </strong>
                        <div className="gh-hint">
                          Expected {formatGHS(s.expectedToDatePesewas)} • Paid {formatGHS(s.netContributedPesewas)} • Payouts {formatGHS(s.netPayoutsReceivedPesewas)}
                        </div>
                      </div>
                      <span
                        className={`gh-badge ${
                          s.arrearsPesewas > 0 ? 'gh-badge-red' : 'gh-badge-green'
                        }`}
                      >
                        {s.arrearsPesewas > 0 ? `Arrears ${formatGHS(s.arrearsPesewas)}` : 'Reconciled'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          }
        />

        {/* 10. Audit History */}
        <Route
          path="/audit"
          element={
            <div className="gh-card">
              <PageHeader
                title="Immutable Audit History"
                description="Every group creation, member role change, contribution, payout, and reversal is permanently logged."
              />
              <div className="gh-field">
                <label className="gh-label" htmlFor="aud-search">Filter Audit Trail</label>
                <input
                  id="aud-search"
                  className="gh-input"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Search by actor, action, or reason..."
                />
              </div>
              <div style={{ display: 'grid', gap: '0.5rem' }}>
                {(snap?.auditLogs ?? [])
                  .filter(
                    (a) =>
                      a.action.toLowerCase().includes(auditSearch.toLowerCase()) ||
                      a.details.toLowerCase().includes(auditSearch.toLowerCase()) ||
                      a.actorName.toLowerCase().includes(auditSearch.toLowerCase())
                  )
                  .map((a) => (
                    <div
                      key={a.id}
                      style={{
                        padding: '0.65rem',
                        border: '1px solid var(--gh-border)',
                        borderRadius: 8,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                        <strong>{a.action}</strong>
                        <span className="gh-hint">{formatAccraDateTime(a.createdAt)}</span>
                      </div>
                      <div className="gh-hint">
                        Actor: {a.actorName} • {a.details}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          }
        />

        {/* 11. Settings */}
        <Route
          path="/settings"
          element={
            <div>
              <PageHeader
                title="Group Settings & Platform Support"
                description="Configure arrears grace window, member directory visibility, and contact SusuManager support."
              />
              {isOwner && snap?.group && (
                <div className="gh-card">
                  <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>Susu Rules Configuration</h2>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setBusy(true);
                      try {
                        await susuService.updateSettings({
                          actor: user,
                          actorRole: groupRole,
                          groupId: snap.group!.id,
                          gracePeriodDays: Number.parseInt(graceDaysInput, 10),
                          allowMemberDirectoryView: allowDirectory,
                        });
                        await refresh(user.uid);
                        setBanner({ kind: 'success', text: 'Group settings updated.' });
                      } catch (err) {
                        setBanner({
                          kind: 'danger',
                          text: err instanceof Error ? err.message : 'Failed to save settings.',
                        });
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <div className="gh-field">
                      <label className="gh-label" htmlFor="set-grace">Grace Period After Due Date (Days)</label>
                      <input
                        id="set-grace"
                        type="number"
                        min={0}
                        max={90}
                        className="gh-input"
                        value={graceDaysInput}
                        onChange={(e) => setGraceDaysInput(e.target.value)}
                      />
                    </div>
                    <div className="gh-field">
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minHeight: 44 }}>
                        <input
                          type="checkbox"
                          checked={allowDirectory}
                          onChange={(e) => setAllowDirectory(e.target.checked)}
                          style={{ width: 20, height: 20 }}
                        />
                        <span>Allow Member Viewers to see full rotation roster</span>
                      </label>
                    </div>
                    <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>
                      Save Group Settings
                    </button>
                  </form>
                </div>
              )}

              {!susuService.isFirebaseConfigured() && (
                <div className="gh-card">
                  <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.05rem' }}>Demo Role Switcher</h2>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                    <button
                      type="button"
                      className="gh-btn gh-btn-secondary"
                      onClick={() => void switchRole('usr_ama_owner', '/')}
                    >
                      Owner (Ama)
                    </button>
                    <button
                      type="button"
                      className="gh-btn gh-btn-secondary"
                      onClick={() => void switchRole('usr_kwabena_treasurer', '/')}
                    >
                      Treasurer (Kwabena)
                    </button>
                    <button
                      type="button"
                      className="gh-btn gh-btn-secondary"
                      onClick={() => void switchRole('usr_efua_member', '/')}
                    >
                      Member Viewer (Efua)
                    </button>
                    <button
                      type="button"
                      className="gh-btn gh-btn-secondary"
                      onClick={() => void switchRole('usr_susu_admin', '/admin')}
                    >
                      Platform Admin
                    </button>
                    <button
                      type="button"
                      className="gh-btn gh-btn-danger"
                      onClick={async () => {
                        susuService.resetDemoData();
                        await switchRole('usr_ama_owner', '/');
                      }}
                    >
                      Reset Seed Data
                    </button>
                  </div>
                </div>
              )}

              <div className="gh-card">
                <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>Submit Platform Support Request</h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setBusy(true);
                    try {
                      await susuService.createSupportTicket({
                        actor: user,
                        groupName: snap?.group?.name ?? 'Unassigned Susu Group',
                        subject: tktSubject,
                        message: tktMessage,
                      });
                      setTktSubject('');
                      setTktMessage('');
                      await refresh(user.uid);
                      setBanner({ kind: 'success', text: 'Support ticket submitted.' });
                    } catch (err) {
                      setBanner({
                        kind: 'danger',
                        text: err instanceof Error ? err.message : 'Ticket submission failed.',
                      });
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <div className="gh-field">
                    <label className="gh-label" htmlFor="tkt-sub">Subject</label>
                    <input
                      id="tkt-sub"
                      className="gh-input"
                      value={tktSubject}
                      onChange={(e) => setTktSubject(e.target.value)}
                      required
                    />
                  </div>
                  <div className="gh-field">
                    <label className="gh-label" htmlFor="tkt-msg">Message</label>
                    <textarea
                      id="tkt-msg"
                      className="gh-textarea"
                      rows={3}
                      value={tktMessage}
                      onChange={(e) => setTktMessage(e.target.value)}
                      required
                    />
                  </div>
                  <button type="submit" className="gh-btn gh-btn-secondary" disabled={busy}>
                    Send Support Request
                  </button>
                </form>
              </div>
            </div>
          }
        />

        {/* Protected Admin Route */}
        <Route
          path="/admin"
          element={
            !isAdmin ? (
              <div className="gh-card">
                <PageHeader
                  title="Access Restricted"
                  description="Platform Administration is restricted to verified platform support administrators."
                />
                <Link to="/" className="gh-btn gh-btn-primary">
                  Return to Group Dashboard
                </Link>
              </div>
            ) : (
              <div>
                <PageHeader
                  title="Platform Support & Non-Custodial Governance"
                  description="Private Susu group ledgers are isolated from platform administrators by Firestore Security Rules."
                />
                <div className="gh-card">
                  <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>Support Tickets</h2>
                  {(snap?.supportTickets ?? []).length === 0 ? (
                    <p className="gh-hint">No support tickets pending.</p>
                  ) : (
                    <div style={{ display: 'grid', gap: '0.65rem' }}>
                      {(snap?.supportTickets ?? []).map((t) => (
                        <div
                          key={t.id}
                          style={{
                            padding: '0.75rem',
                            border: '1px solid var(--gh-border)',
                            borderRadius: 10,
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <strong>
                              {t.groupName} — {t.subject}
                            </strong>
                            <span className="gh-badge gh-badge-blue">{t.status}</span>
                          </div>
                          <p style={{ margin: '0.35rem 0', fontSize: '0.9rem' }}>{t.message}</p>
                          <div className="gh-field">
                            <label className="gh-label" htmlFor={`note-${t.id}`}>Resolution Note</label>
                            <input
                              id={`note-${t.id}`}
                              className="gh-input"
                              value={adminNotes[t.id] ?? t.resolutionNote}
                              onChange={(e) =>
                                setAdminNotes((prev) => ({ ...prev, [t.id]: e.target.value }))
                              }
                            />
                          </div>
                          <button
                            type="button"
                            className="gh-btn gh-btn-primary"
                            disabled={busy}
                            onClick={async () => {
                              await susuService.resolveSupportTicket({
                                actor: user,
                                ticket: t,
                                status: 'resolved',
                                resolutionNote: adminNotes[t.id] ?? t.resolutionNote,
                              });
                              await refresh(user.uid);
                              setBanner({ kind: 'success', text: 'Ticket marked resolved.' });
                            }}
                          >
                            Mark Resolved
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {/* Reversal Modal for Contribution */}
      {revTargetContrib && (
        <div className="gh-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="rev-cnt-title">
          <div className="gh-modal">
            <h2 id="rev-cnt-title" style={{ margin: '0 0 0.5rem', fontSize: '1.1rem' }}>
              Append Contribution Reversing Entry
            </h2>
            <p className="gh-hint">
              Original entry for <strong>{revTargetContrib.memberName}</strong> ({formatGHS(revTargetContrib.amountPesewas)}) stays in history; a linked <code>CONTRIBUTION_REVERSAL</code> will offset it.
            </p>
            <div className="gh-field">
              <label className="gh-label" htmlFor="rev-cnt-reason">Audit Reason for Reversal</label>
              <input
                id="rev-cnt-reason"
                className="gh-input"
                value={revReason}
                onChange={(e) => setRevReason(e.target.value)}
                placeholder="e.g. Entered under wrong MoMo reference"
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button
                type="button"
                className="gh-btn gh-btn-secondary"
                onClick={() => setRevTargetContrib(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="gh-btn gh-btn-danger"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await susuService.reverseContribution({
                      actor: user,
                      actorRole: groupRole,
                      original: revTargetContrib,
                      allContributions: snap?.contributions ?? [],
                      reason: revReason,
                    });
                    setRevTargetContrib(null);
                    await refresh(user.uid);
                    setBanner({ kind: 'success', text: 'Reversing entry appended.' });
                  } catch (err) {
                    setBanner({
                      kind: 'danger',
                      text: err instanceof Error ? err.message : 'Reversal failed.',
                    });
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Confirm Reversal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reversal Modal for Payout */}
      {revTargetPayout && (
        <div className="gh-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="rev-pyo-title">
          <div className="gh-modal">
            <h2 id="rev-pyo-title" style={{ margin: '0 0 0.5rem', fontSize: '1.1rem' }}>
              Append Payout Reversing Entry
            </h2>
            <p className="gh-hint">
              Appends a linked <code>PAYOUT_REVERSAL</code> for {revTargetPayout.beneficiaryName} ({formatGHS(revTargetPayout.amountPesewas)}).
            </p>
            <div className="gh-field">
              <label className="gh-label" htmlFor="rev-pyo-reason">Audit Reason for Reversal</label>
              <input
                id="rev-pyo-reason"
                className="gh-input"
                value={revReason}
                onChange={(e) => setRevReason(e.target.value)}
                placeholder="e.g. MoMo transfer bounced; re-sending tomorrow"
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button
                type="button"
                className="gh-btn gh-btn-secondary"
                onClick={() => setRevTargetPayout(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="gh-btn gh-btn-danger"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await susuService.reversePayout({
                      actor: user,
                      actorRole: groupRole,
                      original: revTargetPayout,
                      allPayouts: snap?.payouts ?? [],
                      reason: revReason,
                    });
                    setRevTargetPayout(null);
                    await refresh(user.uid);
                    setBanner({ kind: 'success', text: 'Payout reversing entry appended.' });
                  } catch (err) {
                    setBanner({
                      kind: 'danger',
                      text: err instanceof Error ? err.message : 'Payout reversal failed.',
                    });
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Confirm Reversal
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
