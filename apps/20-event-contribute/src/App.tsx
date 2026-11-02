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
  computeEventReconciliation,
  getReversedIds,
} from './domain/eventReconciliation';
import { eventService, type EventSnapshot } from './services/eventService';
import {
  buildRespectfulReminder,
  getEventWordingAssistant,
} from './services/eventWordingAiService';
import type {
  ContributionRecord,
  EventCategory,
  EventMemberRole,
  ExpenseRecord,
  PaymentChannel,
  PledgeRecord,
} from './types';

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Event Dashboard', shortLabel: 'Dashboard', primaryMobile: true },
  { to: '/contributions', label: 'Contributions (Received)', shortLabel: 'Received', primaryMobile: true },
  { to: '/pledges', label: 'Pledges (Promised)', shortLabel: 'Pledges', primaryMobile: true },
  { to: '/expenses', label: 'Expenses', shortLabel: 'Expenses', primaryMobile: true },
  { to: '/outstanding', label: 'Outstanding Contributions' },
  { to: '/payments', label: 'Payments History' },
  { to: '/members', label: 'Members & Organisers' },
  { to: '/announcements', label: 'Announcements' },
  { to: '/reports', label: 'Reports & Audit' },
  { to: '/create-event', label: 'Create / Edit Event' },
  { to: '/settings', label: 'Settings' },
  { to: '/admin', label: 'Platform Admin', adminOnly: true },
];

export function App() {
  const navigate = useNavigate();
  const [authUid, setAuthUid] = useState<string | null | undefined>(undefined);
  const [snap, setSnap] = useState<EventSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ kind: 'success' | 'danger' | 'info'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Auth form
  const [authMode, setAuthMode] = useState<'signin' | 'register'>('signin');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPass, setAuthPass] = useState('');

  // Create / Edit Event
  const [evtTitle, setEvtTitle] = useState('');
  const [evtCategory, setEvtCategory] = useState<EventCategory>('FUNERAL_THANKSGIVING');
  const [evtLocation, setEvtLocation] = useState('');
  const [evtDate, setEvtDate] = useState('2026-11-14');
  const [evtTheme, setEvtTheme] = useState('');
  const [evtLevyGhs, setEvtLevyGhs] = useState('300.00');
  const [evtBudgetGhs, setEvtBudgetGhs] = useState('15000.00');
  const [evtOwnerPhone, setEvtOwnerPhone] = useState('0244310922');
  const [evtOwnerBranch, setEvtOwnerBranch] = useState('Family Head');

  // Add Member
  const [memName, setMemName] = useState('');
  const [memPhone, setMemPhone] = useState('');
  const [memEmail, setMemEmail] = useState('');
  const [memUid, setMemUid] = useState('');
  const [memBranch, setMemBranch] = useState('');
  const [memRole, setMemRole] = useState<EventMemberRole>('viewer');
  const [memCommitteeTitle, setMemCommitteeTitle] = useState('');
  const [memExpectedGhs, setMemExpectedGhs] = useState('300.00');
  const [memberSearch, setMemberSearch] = useState('');

  // Pledge form
  const [plgMemberId, setPlgMemberId] = useState('');
  const [plgExternalName, setPlgExternalName] = useState('');
  const [plgExternalPhone, setPlgExternalPhone] = useState('');
  const [plgAmountGhs, setPlgAmountGhs] = useState('500.00');
  const [plgDueDate, setPlgDueDate] = useState('2026-11-10');
  const [plgNote, setPlgNote] = useState('');
  const [plgSubKey, setPlgSubKey] = useState(() => String(Date.now()));

  // Contribution (Received) form
  const [cntMemberId, setCntMemberId] = useState('');
  const [cntSympathiserName, setCntSympathiserName] = useState('');
  const [cntSympathiserPhone, setCntSympathiserPhone] = useState('');
  const [cntLinkedPledgeId, setCntLinkedPledgeId] = useState('');
  const [cntAmountGhs, setCntAmountGhs] = useState('300.00');
  const [cntChannel, setCntChannel] = useState<PaymentChannel>('MOMO');
  const [cntReceipt, setCntReceipt] = useState('');
  const [cntAckNote, setCntAckNote] = useState('');
  const [cntSubKey, setCntSubKey] = useState(() => String(Date.now()));

  // Expense form
  const [expCategory, setExpCategory] = useState('Canopy, Chairs & PA System');
  const [expVendor, setExpVendor] = useState('');
  const [expAmountGhs, setExpAmountGhs] = useState('500.00');
  const [expChannel, setExpChannel] = useState<PaymentChannel>('MOMO');
  const [expRef, setExpRef] = useState('');
  const [expSubKey, setExpSubKey] = useState(() => String(Date.now()));

  // Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annAudience, setAnnAudience] = useState<'ALL_MEMBERS' | 'COMMITTEE_ONLY'>('ALL_MEMBERS');
  const [annPinned, setAnnPinned] = useState(false);

  // Report & Settings
  const [repTitle, setRepTitle] = useState('');
  const [setAiEnabled, setSetAiEnabled] = useState(false);
  const [setShowDonors, setSetShowDonors] = useState(true);
  const [setAckPrefix, setSetAckPrefix] = useState('Medaase paa from the Family & Committee');
  const [tktSubject, setTktSubject] = useState('');
  const [tktMessage, setTktMessage] = useState('');
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});

  // Reversal modals
  const [revPledge, setRevPledge] = useState<PledgeRecord | null>(null);
  const [revContrib, setRevContrib] = useState<ContributionRecord | null>(null);
  const [revExpense, setRevExpense] = useState<ExpenseRecord | null>(null);
  const [revReason, setRevReason] = useState('');

  const refresh = useCallback(async (uid: string | null) => {
    setLoading(true);
    try {
      const data = await eventService.loadSnapshot(uid);
      setSnap(data);
      if (data.event) {
        setEvtTitle(data.event.title);
        setEvtCategory(data.event.eventCategory);
        setEvtLocation(data.event.location);
        setEvtDate(data.event.eventDate);
        setEvtTheme(data.event.honoreeOrTheme);
        setEvtLevyGhs((data.event.defaultExpectedPerMemberPesewas / 100).toFixed(2));
        setEvtBudgetGhs((data.event.targetBudgetPesewas / 100).toFixed(2));
        setMemExpectedGhs((data.event.defaultExpectedPerMemberPesewas / 100).toFixed(2));
      }
      if (data.settings) {
        setSetAiEnabled(data.settings.aiWordingEnabled);
        setSetShowDonors(data.settings.showDonorAmountsToViewers);
        setSetAckPrefix(data.settings.defaultAcknowledgementPrefix);
      }
      if (data.members.length > 0) {
        setCntMemberId((prev) => prev || data.members[0].id);
        setPlgMemberId((prev) => prev || data.members[0].id);
      }
    } catch (err) {
      setBanner({
        kind: 'danger',
        text: err instanceof Error ? err.message : 'Could not load event ledger.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = eventService.subscribeAuth((uid) => {
      setAuthUid(uid);
      void refresh(uid);
    });
    return unsub;
  }, [refresh]);

  const refDate = todayAccraDate();

  const recon = useMemo(() => {
    if (!snap) return null;
    return computeEventReconciliation({
      members: snap.members,
      pledges: snap.pledges,
      contributions: snap.contributions,
      expenses: snap.expenses,
      referenceDateYmd: refDate,
    });
  }, [snap, refDate]);

  const reversedPledgeIds = useMemo(() => getReversedIds(snap?.pledges ?? []), [snap?.pledges]);
  const reversedContribIds = useMemo(
    () => getReversedIds(snap?.contributions ?? []),
    [snap?.contributions]
  );
  const reversedExpenseIds = useMemo(
    () => getReversedIds(snap?.expenses ?? []),
    [snap?.expenses]
  );

  if (authUid === undefined || (loading && !snap)) {
    return (
      <div style={{ maxWidth: 520, margin: '2rem auto', padding: '0 1rem' }}>
        <LoadingState message="Opening EventContribute ledger..." />
      </div>
    );
  }

  const user = snap?.currentUser ?? null;
  const isAdmin = user?.platformRole === 'admin';
  const role: EventMemberRole = snap?.membership?.role ?? 'viewer';
  const isOwner = role === 'owner';
  const isFinance = role === 'owner' || role === 'treasurer';
  const isCommittee = role === 'owner' || role === 'treasurer' || role === 'organiser';
  const canSeeAmounts = isCommittee || (snap?.settings?.showDonorAmountsToViewers ?? true);

  const switchRole = async (targetUid: string, goTo = '/') => {
    eventService.switchDemoRole(targetUid);
    setAuthUid(targetUid);
    await refresh(targetUid);
    navigate(goTo);
  };

  if (!user) {
    return (
      <div style={{ maxWidth: 460, margin: '1.5rem auto', padding: '0 1rem' }}>
        <div className="gh-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.75rem' }}>
            <span className="gh-brand-mark" style={{ background: '#1e293b' }}>EC</span>
            <div>
              <h1 style={{ margin: 0, fontSize: '1.25rem' }}>EventContribute</h1>
              <p className="gh-hint" style={{ margin: 0 }}>
                Dignified Funeral, Church, Wedding &amp; Community Contribution Ledger
              </p>
            </div>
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
                  await eventService.signInEmail(authEmail, authPass);
                } else {
                  await eventService.registerEmail(authName, authEmail, authPass);
                }
                if (!eventService.isFirebaseConfigured()) {
                  const uid = localStorage.getItem('event_contribute_gh_v1_active_uid');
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
                <label className="gh-label" htmlFor="ec-name">Full Name</label>
                <input
                  id="ec-name"
                  className="gh-input"
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  placeholder="e.g. Nana Osei Boateng"
                  required
                />
              </div>
            )}
            <div className="gh-field">
              <label className="gh-label" htmlFor="ec-email">Email Address</label>
              <input
                id="ec-email"
                type="email"
                className="gh-input"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="osei.boateng@aburifamily.gh"
                required
              />
            </div>
            <div className="gh-field">
              <label className="gh-label" htmlFor="ec-pass">Password</label>
              <input
                id="ec-pass"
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
                {authMode === 'signin' ? 'Register' : 'Back to Sign In'}
              </button>
              <button
                type="button"
                className="gh-btn gh-btn-secondary"
                disabled={!eventService.isFirebaseConfigured()}
                title={
                  eventService.isFirebaseConfigured()
                    ? 'Sign in with Google'
                    : 'Configure .env Firebase Spark keys to enable Google Sign-In'
                }
                onClick={async () => {
                  try {
                    await eventService.signInGoogle();
                  } catch (err) {
                    setBanner({
                      kind: 'danger',
                      text: err instanceof Error ? err.message : 'Google Sign-In unavailable.',
                    });
                  }
                }}
              >
                Google Sign-In
              </button>
            </div>
          </form>

          {!eventService.isFirebaseConfigured() && (
            <div style={{ marginTop: '1.2rem', borderTop: '1px solid var(--gh-border)', paddingTop: '0.9rem' }}>
              <p style={{ fontWeight: 700, margin: '0 0 0.5rem', fontSize: '0.9rem' }}>
                Instant Ghana Event Demo Roles (Aburi Celebration of Life)
              </p>
              <div style={{ display: 'grid', gap: '0.45rem' }}>
                <button
                  type="button"
                  className="gh-btn gh-btn-secondary"
                  onClick={() => void switchRole('usr_abusuapanyin_owner', '/')}
                >
                  Nana Osei Boateng — Event Owner (Family Chair)
                </button>
                <button
                  type="button"
                  className="gh-btn gh-btn-secondary"
                  onClick={() => void switchRole('usr_adwoa_treasurer', '/')}
                >
                  Adwoa Nyarko — Treasurer (Nsawa &amp; Finance)
                </button>
                <button
                  type="button"
                  className="gh-btn gh-btn-secondary"
                  onClick={() => void switchRole('usr_yaw_organiser', '/')}
                >
                  Yaw Frimpong — Organiser (Pledges &amp; Announcements)
                </button>
                <button
                  type="button"
                  className="gh-btn gh-btn-secondary"
                  onClick={() => void switchRole('usr_akua_viewer', '/')}
                >
                  Akua Mansa — Member Viewer (Read-Only)
                </button>
                <button
                  type="button"
                  className="gh-btn gh-btn-secondary"
                  onClick={() => void switchRole('usr_evt_admin', '/admin')}
                >
                  Sena Agbeko — Platform Support Admin (Isolated)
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
      appName="EventContribute"
      appShortMark="EC"
      subtitle={snap?.event?.title ?? 'Ghana Event Contribution Ledger'}
      roleLabel={isAdmin ? 'Platform Admin' : `Event ${role}`}
      dataModeLabel={snap?.mode === 'firebase' ? 'Firebase Live' : 'Ghana Demo'}
      bannerNotice="Promised Pledges and Received Contributions are recorded separately and reconciled transparently."
      navItems={NAV_ITEMS}
      isAdmin={isAdmin}
      headerActions={
        <button
          type="button"
          className="gh-btn gh-btn-secondary"
          style={{ padding: '0.4rem 0.65rem' }}
          onClick={async () => {
            await eventService.signOutUser();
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
          Reconciliation view is {staleMins} minutes old.{' '}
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

        {/* 1. Event Dashboard */}
        <Route
          path="/"
          element={
            isAdmin ? (
              <Navigate to="/admin" replace />
            ) : !snap?.event ? (
              <EmptyState
                title="No Event Selected Yet"
                description="Create a funeral thanksgiving, church harvest, wedding, alumni, or community contribution ledger."
                action={
                  <Link to="/create-event" className="gh-btn gh-btn-primary">
                    Create Event Ledger
                  </Link>
                }
              />
            ) : (
              <div>
                <PageHeader
                  title={snap.event.title}
                  description={`${snap.event.honoreeOrTheme} • ${snap.event.location} • Date: ${snap.event.eventDate}`}
                  actions={
                    isFinance ? (
                      <>
                        <Link to="/contributions" className="gh-btn gh-btn-primary">
                          + Record Received Contribution
                        </Link>
                        <Link to="/pledges" className="gh-btn gh-btn-secondary">
                          + Record Pledge
                        </Link>
                      </>
                    ) : isCommittee ? (
                      <Link to="/pledges" className="gh-btn gh-btn-primary">
                        + Record Pledge
                      </Link>
                    ) : undefined
                  }
                />

                {recon && (
                  <div className="gh-grid-stats" style={{ marginBottom: '1rem' }}>
                    <StatCard
                      label="1. Expected (Levies + Pledges)"
                      value={formatGHS(recon.expectedTotalPesewas)}
                      hint={`Includes ${formatGHS(recon.pledgedNetPesewas)} promised pledges`}
                    />
                    <StatCard
                      label="2. Received (Actual Money In)"
                      value={formatGHS(recon.receivedNetPesewas)}
                      hint={`Includes ${formatGHS(recon.walkInAndSurplusPesewas)} walk-in nsawa / surplus`}
                      tone="positive"
                    />
                    <StatCard
                      label="3. Outstanding Commitments"
                      value={formatGHS(recon.outstandingTotalPesewas)}
                      hint={`${recon.outstandingRows.length} open pledge/levy commitment(s)`}
                      tone={recon.outstandingTotalPesewas > 0 ? 'warning' : 'positive'}
                    />
                    <StatCard
                      label="4. Remaining Balance (After Expenses)"
                      value={formatGHS(recon.remainingBalancePesewas)}
                      hint={`Received ${formatGHS(recon.receivedNetPesewas)} minus Expenses ${formatGHS(recon.expensesNetPesewas)}`}
                      tone={recon.remainingBalancePesewas >= 0 ? 'positive' : 'danger'}
                    />
                  </div>
                )}

                {snap.announcements.filter((a) => a.pinned).length > 0 && (
                  <div className="gh-card">
                    <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.02rem' }}>
                      Pinned Committee Notice
                    </h2>
                    {snap.announcements
                      .filter((a) => a.pinned)
                      .map((a) => (
                        <div key={a.id}>
                          <strong>{a.title}</strong>
                          <p style={{ margin: '0.25rem 0 0', fontSize: '0.9rem' }}>{a.body}</p>
                        </div>
                      ))}
                  </div>
                )}

                <div className="gh-card">
                  <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>
                    Recent Received Contributions (Nsawa &amp; Levies)
                  </h2>
                  {snap.contributions.length === 0 ? (
                    <p className="gh-hint">No received contributions recorded yet.</p>
                  ) : (
                    <div style={{ display: 'grid', gap: '0.5rem' }}>
                      {snap.contributions.slice(0, 5).map((c) => (
                        <div
                          key={c.id}
                          style={{
                            padding: '0.65rem',
                            border: '1px solid var(--gh-border)',
                            borderRadius: 10,
                            display: 'flex',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: '0.45rem',
                          }}
                        >
                          <div>
                            <strong>{c.contributorName}</strong>{' '}
                            <span className="gh-badge gh-badge-green">{c.channel}</span>
                            <div className="gh-hint">
                              Receipt #{c.receiptNumber} • {c.businessDate} • {c.acknowledgementNote || 'Thank you'}
                            </div>
                          </div>
                          <strong>
                            {canSeeAmounts
                              ? `${c.entryType === 'CONTRIBUTION_REVERSAL' ? '-' : '+'}${formatGHS(c.amountPesewas)}`
                              : 'Recorded'}
                          </strong>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )
          }
        />

        {/* 2. Create / Edit Event */}
        <Route
          path="/create-event"
          element={
            <div className="gh-card">
              <PageHeader
                title={snap?.event && isOwner ? 'Update Event Details' : 'Create Ghanaian Event Ledger'}
                description="Setup a dignified contribution & expense ledger for a funeral, church harvest, wedding, alumni group, or community project."
              />
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setBusy(true);
                  setBanner(null);
                  try {
                    const levyPesewas = parseGHSToPesewas(evtLevyGhs);
                    const budgetPesewas = parseGHSToPesewas(evtBudgetGhs);
                    await eventService.createOrUpdateEvent({
                      actor: user,
                      existing: isOwner ? snap?.event ?? null : null,
                      title: evtTitle,
                      eventCategory: evtCategory,
                      location: evtLocation,
                      eventDate: evtDate,
                      honoreeOrTheme: evtTheme,
                      defaultExpectedPerMemberPesewas: levyPesewas,
                      targetBudgetPesewas: budgetPesewas,
                      ownerPhone: evtOwnerPhone,
                      ownerBranch: evtOwnerBranch,
                    });
                    await refresh(user.uid);
                    setBanner({ kind: 'success', text: 'Event details saved.' });
                    navigate('/');
                  } catch (err) {
                    setBanner({
                      kind: 'danger',
                      text: err instanceof Error ? err.message : 'Failed to save event.',
                    });
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <div className="gh-field">
                  <label className="gh-label" htmlFor="evt-title">Event Title</label>
                  <input
                    id="evt-title"
                    className="gh-input"
                    value={evtTitle}
                    onChange={(e) => setEvtTitle(e.target.value)}
                    placeholder="e.g. Celebration of Life — Late Opanyin Kwame Boateng"
                    required
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.7rem' }}>
                  <div className="gh-field">
                    <label className="gh-label" htmlFor="evt-cat">Occasion Category</label>
                    <select
                      id="evt-cat"
                      className="gh-select"
                      value={evtCategory}
                      onChange={(e) => setEvtCategory(e.target.value as EventCategory)}
                    >
                      <option value="FUNERAL_THANKSGIVING">Funeral &amp; Thanksgiving (Nsawa)</option>
                      <option value="CHURCH_HARVEST">Church Harvest &amp; Chapel Appeal</option>
                      <option value="WEDDING_DOWRY">Traditional Marriage &amp; Wedding</option>
                      <option value="OLD_STUDENTS_REUNION">Old Students / Alumni Year Group</option>
                      <option value="COMMUNITY_DEVELOPMENT">Hometown / Community Welfare</option>
                    </select>
                  </div>
                  <div className="gh-field">
                    <label className="gh-label" htmlFor="evt-date">Event Date</label>
                    <input
                      id="evt-date"
                      type="date"
                      className="gh-input"
                      value={evtDate}
                      onChange={(e) => setEvtDate(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="gh-field">
                  <label className="gh-label" htmlFor="evt-loc">Venue / Town / Parish</label>
                  <input
                    id="evt-loc"
                    className="gh-input"
                    value={evtLocation}
                    onChange={(e) => setEvtLocation(e.target.value)}
                    placeholder="e.g. Aburi Presbyterian Park, Akuapem South"
                    required
                  />
                </div>
                <div className="gh-field">
                  <label className="gh-label" htmlFor="evt-theme">Honoree / Theme</label>
                  <input
                    id="evt-theme"
                    className="gh-input"
                    value={evtTheme}
                    onChange={(e) => setEvtTheme(e.target.value)}
                    placeholder="e.g. Homecall & Thanksgiving Service"
                    required
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.7rem' }}>
                  <div className="gh-field">
                    <label className="gh-label" htmlFor="evt-levy">Default Expected Member Levy (GHS)</label>
                    <input
                      id="evt-levy"
                      className="gh-input"
                      inputMode="decimal"
                      value={evtLevyGhs}
                      onChange={(e) => setEvtLevyGhs(e.target.value)}
                      required
                    />
                  </div>
                  <div className="gh-field">
                    <label className="gh-label" htmlFor="evt-budget">Target Event Budget (GHS)</label>
                    <input
                      id="evt-budget"
                      className="gh-input"
                      inputMode="decimal"
                      value={evtBudgetGhs}
                      onChange={(e) => setEvtBudgetGhs(e.target.value)}
                      required
                    />
                  </div>
                </div>
                {!snap?.event && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.7rem' }}>
                    <div className="gh-field">
                      <label className="gh-label" htmlFor="evt-ophone">Chair Ghana Phone</label>
                      <input
                        id="evt-ophone"
                        className="gh-input"
                        value={evtOwnerPhone}
                        onChange={(e) => setEvtOwnerPhone(e.target.value)}
                        required
                      />
                    </div>
                    <div className="gh-field">
                      <label className="gh-label" htmlFor="evt-obranch">Family / Fellowship Branch</label>
                      <input
                        id="evt-obranch"
                        className="gh-input"
                        value={evtOwnerBranch}
                        onChange={(e) => setEvtOwnerBranch(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                )}
                <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>
                  {busy ? 'Saving...' : snap?.event && isOwner ? 'Update Event' : 'Create Event'}
                </button>
              </form>
            </div>
          }
        />

        {/* 3. Members & Organisers */}
        <Route
          path="/members"
          element={
            <div>
              <PageHeader
                title="Event Members & Committee Organisers"
                description="Register family branches, church societies, or alumni members with expected contribution levies."
              />
              {isCommittee && snap?.event && (
                <div className="gh-card">
                  <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>Add Member or Committee Officer</h2>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setBusy(true);
                      try {
                        const expectedPesewas = parseGHSToPesewas(memExpectedGhs);
                        await eventService.addMember({
                          actor: user,
                          actorRole: role,
                          eventId: snap.event!.id,
                          fullName: memName,
                          phone: memPhone,
                          memberEmail: memEmail,
                          linkedUid: memUid,
                          familyOrGroupBranch: memBranch,
                          role: isOwner ? memRole : 'viewer',
                          committeeRoleTitle: memCommitteeTitle,
                          expectedContributionPesewas: expectedPesewas,
                        });
                        setMemName('');
                        setMemPhone('');
                        setMemEmail('');
                        setMemUid('');
                        setMemBranch('');
                        setMemCommitteeTitle('');
                        await refresh(user.uid);
                        setBanner({ kind: 'success', text: 'Member added to event register.' });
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
                        <label className="gh-label" htmlFor="em-name">Full Name</label>
                        <input
                          id="em-name"
                          className="gh-input"
                          value={memName}
                          onChange={(e) => setMemName(e.target.value)}
                          placeholder="e.g. Kwesi Boateng"
                          required
                        />
                      </div>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="em-phone">Ghana Phone</label>
                        <input
                          id="em-phone"
                          className="gh-input"
                          value={memPhone}
                          onChange={(e) => setMemPhone(e.target.value)}
                          placeholder="0244778899"
                          required
                        />
                      </div>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="em-branch">Family / Fellowship Branch</label>
                        <input
                          id="em-branch"
                          className="gh-input"
                          value={memBranch}
                          onChange={(e) => setMemBranch(e.target.value)}
                          placeholder="e.g. Kumasi Family Wing"
                          required
                        />
                      </div>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="em-exp">Expected Levy (GHS)</label>
                        <input
                          id="em-exp"
                          className="gh-input"
                          inputMode="decimal"
                          value={memExpectedGhs}
                          onChange={(e) => setMemExpectedGhs(e.target.value)}
                          required
                        />
                      </div>
                      {isOwner && (
                        <>
                          <div className="gh-field">
                            <label className="gh-label" htmlFor="em-role">Event Role</label>
                            <select
                              id="em-role"
                              className="gh-select"
                              value={memRole}
                              onChange={(e) => setMemRole(e.target.value as EventMemberRole)}
                            >
                              <option value="viewer">Member Viewer</option>
                              <option value="organiser">Organiser (Requires UID)</option>
                              <option value="treasurer">Treasurer (Requires UID)</option>
                            </select>
                          </div>
                          <div className="gh-field">
                            <label className="gh-label" htmlFor="em-uid">Linked Auth UID (Optional)</label>
                            <input
                              id="em-uid"
                              className="gh-input"
                              value={memUid}
                              onChange={(e) => setMemUid(e.target.value)}
                              placeholder="Required for officer roles"
                            />
                          </div>
                          <div className="gh-field">
                            <label className="gh-label" htmlFor="em-ctitle">Committee Portfolio</label>
                            <input
                              id="em-ctitle"
                              className="gh-input"
                              value={memCommitteeTitle}
                              onChange={(e) => setMemCommitteeTitle(e.target.value)}
                              placeholder="e.g. Refreshments Lead"
                            />
                          </div>
                        </>
                      )}
                    </div>
                    <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>
                      Add to Event Register
                    </button>
                  </form>
                </div>
              )}

              <div className="gh-card">
                <div className="gh-field">
                  <label className="gh-label" htmlFor="em-search">Search Members</label>
                  <input
                    id="em-search"
                    className="gh-input"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Filter by name, branch, or phone..."
                  />
                </div>
                <div style={{ display: 'grid', gap: '0.55rem' }}>
                  {(snap?.members ?? [])
                    .filter(
                      (m) =>
                        m.fullName.toLowerCase().includes(memberSearch.toLowerCase()) ||
                        m.familyOrGroupBranch.toLowerCase().includes(memberSearch.toLowerCase()) ||
                        m.phone.includes(memberSearch)
                    )
                    .map((m) => (
                      <div
                        key={m.id}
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
                          <strong>{m.fullName}</strong>{' '}
                          <span className="gh-badge gh-badge-blue">{m.role}</span>
                          <div className="gh-hint">
                            {m.familyOrGroupBranch} • {m.phone}
                          </div>
                        </div>
                        <strong>Expected: {formatGHS(m.expectedContributionPesewas)}</strong>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          }
        />

        {/* 4. Pledges (Promised Only) */}
        <Route
          path="/pledges"
          element={
            <div>
              <PageHeader
                title="Promised Pledges (Separate from Received Money)"
                description="Pledges record promised support ahead of the event. They never inflate Received cash/MoMo until actually paid under Contributions."
              />
              {isCommittee && snap?.event && (
                <div className="gh-card">
                  <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>Record Promised Pledge</h2>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setBusy(true);
                      try {
                        const pesewas = parseGHSToPesewas(plgAmountGhs);
                        const member =
                          plgMemberId === '__external__'
                            ? null
                            : snap.members.find((m) => m.id === plgMemberId) ?? null;
                        await eventService.recordPledge({
                          actor: user,
                          actorRole: role,
                          eventId: snap.event!.id,
                          member,
                          externalName: plgExternalName,
                          externalPhone: plgExternalPhone,
                          amountPesewas: pesewas,
                          dueDate: plgDueDate,
                          note: plgNote,
                          submissionKey: plgSubKey,
                        });
                        setPlgExternalName('');
                        setPlgExternalPhone('');
                        setPlgNote('');
                        setPlgSubKey(String(Date.now()));
                        await refresh(user.uid);
                        setBanner({
                          kind: 'success',
                          text: 'Promised pledge recorded separately from received funds.',
                        });
                      } catch (err) {
                        setBanner({
                          kind: 'danger',
                          text: err instanceof Error ? err.message : 'Could not save pledge.',
                        });
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.7rem' }}>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="plg-mem">Member or External Group</label>
                        <select
                          id="plg-mem"
                          className="gh-select"
                          value={plgMemberId}
                          onChange={(e) => setPlgMemberId(e.target.value)}
                        >
                          {snap.members.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.fullName} ({m.familyOrGroupBranch})
                            </option>
                          ))}
                          <option value="__external__">External Friend / Year Group / Church</option>
                        </select>
                      </div>
                      {plgMemberId === '__external__' && (
                        <>
                          <div className="gh-field">
                            <label className="gh-label" htmlFor="plg-ename">External Pledger Name</label>
                            <input
                              id="plg-ename"
                              className="gh-input"
                              value={plgExternalName}
                              onChange={(e) => setPlgExternalName(e.target.value)}
                              required
                            />
                          </div>
                          <div className="gh-field">
                            <label className="gh-label" htmlFor="plg-ephone">Contact Phone</label>
                            <input
                              id="plg-ephone"
                              className="gh-input"
                              value={plgExternalPhone}
                              onChange={(e) => setPlgExternalPhone(e.target.value)}
                            />
                          </div>
                        </>
                      )}
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="plg-amt">Promised Amount (GHS)</label>
                        <input
                          id="plg-amt"
                          className="gh-input"
                          inputMode="decimal"
                          value={plgAmountGhs}
                          onChange={(e) => setPlgAmountGhs(e.target.value)}
                          required
                        />
                      </div>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="plg-due">Expected Fulfilment Date</label>
                        <input
                          id="plg-due"
                          type="date"
                          className="gh-input"
                          value={plgDueDate}
                          onChange={(e) => setPlgDueDate(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                    <div className="gh-field">
                      <label className="gh-label" htmlFor="plg-note">Purpose / Note</label>
                      <input
                        id="plg-note"
                        className="gh-input"
                        value={plgNote}
                        onChange={(e) => setPlgNote(e.target.value)}
                        placeholder="e.g. Towards choir refreshment or canopy support"
                      />
                    </div>
                    <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>
                      Append Pledge Record
                    </button>
                  </form>
                </div>
              )}

              <div className="gh-card">
                <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>Append-Only Pledges Register</h2>
                <div style={{ display: 'grid', gap: '0.55rem' }}>
                  {(snap?.pledges ?? []).map((p) => {
                    const alreadyRev = reversedPledgeIds.has(p.id);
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
                          <strong>{p.contributorName}</strong>{' '}
                          <span
                            className={`gh-badge ${
                              p.entryType === 'PLEDGE_REVERSAL' ? 'gh-badge-red' : 'gh-badge-amber'
                            }`}
                          >
                            {p.entryType}
                          </span>
                          <div className="gh-hint">
                            Due {p.dueDate} • {p.note || 'General pledge'}
                            {p.reversalReason ? ` • Reversed: ${p.reversalReason}` : ''}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                          <strong>{canSeeAmounts ? formatGHS(p.amountPesewas) : 'Recorded'}</strong>
                          {isCommittee && p.entryType === 'PLEDGE' && !alreadyRev && (
                            <button
                              type="button"
                              className="gh-btn gh-btn-danger"
                              style={{ padding: '0.35rem 0.65rem' }}
                              onClick={() => {
                                setRevPledge(p);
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

        {/* 5. Contributions (Received Only) */}
        <Route
          path="/contributions"
          element={
            <div>
              <PageHeader
                title="Received Contributions (Actual Money Received)"
                description="Record verified MoMo, Nsawa Table Cash, and Bank Transfer receipts. Only Owner and Treasurer can record received funds."
              />
              {!isFinance ? (
                <div className="gh-alert gh-alert-info">
                  Signed in as <strong>{role}</strong>. Only the Event Owner or Treasurer can record received money.
                </div>
              ) : (
                snap?.event && (
                  <div className="gh-card">
                    <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>
                      Record Received Contribution / Nsawa Donation
                    </h2>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        setBusy(true);
                        try {
                          const pesewas = parseGHSToPesewas(cntAmountGhs);
                          const member =
                            cntMemberId === '__sympathiser__'
                              ? null
                              : snap.members.find((m) => m.id === cntMemberId) ?? null;
                          const created = await eventService.recordContribution({
                            actor: user,
                            actorRole: role,
                            eventId: snap.event!.id,
                            member,
                            sympathiserName: cntSympathiserName,
                            sympathiserPhone: cntSympathiserPhone,
                            linkedPledgeId: cntLinkedPledgeId || null,
                            amountPesewas: pesewas,
                            channel: cntChannel,
                            receiptNumber: cntReceipt,
                            acknowledgementNote: cntAckNote,
                            submissionKey: cntSubKey,
                          });
                          setCntSympathiserName('');
                          setCntSympathiserPhone('');
                          setCntReceipt('');
                          setCntAckNote('');
                          setCntSubKey(String(Date.now()));
                          await refresh(user.uid);
                          const assistant = getEventWordingAssistant(
                            snap.settings?.aiWordingEnabled ?? false
                          );
                          const msg = await assistant.draftAppreciationMessage({
                            contributorName: created.contributorName,
                            eventTitle: snap.event!.title,
                            formattedAmount: formatGHS(created.amountPesewas),
                            receiptNumber: created.receiptNumber,
                          });
                          navigator.clipboard?.writeText(msg);
                          setBanner({
                            kind: 'success',
                            text: `Recorded ${formatGHS(pesewas)} (${created.receiptNumber}). Respectful appreciation message copied!`,
                          });
                        } catch (err) {
                          setBanner({
                            kind: 'danger',
                            text:
                              err instanceof Error
                                ? err.message
                                : 'Could not record contribution.',
                          });
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.7rem' }}>
                        <div className="gh-field">
                          <label className="gh-label" htmlFor="cnt-mem">Contributor</label>
                          <select
                            id="cnt-mem"
                            className="gh-select"
                            value={cntMemberId}
                            onChange={(e) => setCntMemberId(e.target.value)}
                          >
                            {snap.members.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.fullName} ({m.familyOrGroupBranch})
                              </option>
                            ))}
                            <option value="__sympathiser__">Walk-in Sympathiser / Guest Donor</option>
                          </select>
                        </div>
                        {cntMemberId === '__sympathiser__' && (
                          <>
                            <div className="gh-field">
                              <label className="gh-label" htmlFor="cnt-sname">Sympathiser / Donor Name</label>
                              <input
                                id="cnt-sname"
                                className="gh-input"
                                value={cntSympathiserName}
                                onChange={(e) => setCntSympathiserName(e.target.value)}
                                placeholder="e.g. Deaconess Martha Tetteh"
                                required
                              />
                            </div>
                            <div className="gh-field">
                              <label className="gh-label" htmlFor="cnt-sphone">Phone (For Appreciation)</label>
                              <input
                                id="cnt-sphone"
                                className="gh-input"
                                value={cntSympathiserPhone}
                                onChange={(e) => setCntSympathiserPhone(e.target.value)}
                              />
                            </div>
                          </>
                        )}
                        <div className="gh-field">
                          <label className="gh-label" htmlFor="cnt-plg">Fulfils Pledge (Optional)</label>
                          <select
                            id="cnt-plg"
                            className="gh-select"
                            value={cntLinkedPledgeId}
                            onChange={(e) => setCntLinkedPledgeId(e.target.value)}
                          >
                            <option value="">General Levy / Unlinked Donation</option>
                            {snap.pledges
                              .filter((p) => p.entryType === 'PLEDGE' && !reversedPledgeIds.has(p.id))
                              .map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.contributorName} — {formatGHS(p.amountPesewas)}
                                </option>
                              ))}
                          </select>
                        </div>
                        <div className="gh-field">
                          <label className="gh-label" htmlFor="cnt-amt">Amount Received (GHS)</label>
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
                          <label className="gh-label" htmlFor="cnt-chan">Receipt Channel</label>
                          <select
                            id="cnt-chan"
                            className="gh-select"
                            value={cntChannel}
                            onChange={(e) => setCntChannel(e.target.value as PaymentChannel)}
                          >
                            <option value="MOMO">Mobile Money (MTN / Telecel / AT)</option>
                            <option value="CASH_TABLE">Nsawa / Harvest Cash Table</option>
                            <option value="BANK_TRANSFER">Bank Transfer</option>
                          </select>
                        </div>
                        <div className="gh-field">
                          <label className="gh-label" htmlFor="cnt-rcp">Receipt Number</label>
                          <input
                            id="cnt-rcp"
                            className="gh-input"
                            value={cntReceipt}
                            onChange={(e) => setCntReceipt(e.target.value)}
                            placeholder="Auto-generated if blank"
                          />
                        </div>
                      </div>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="cnt-ack">Appreciation / Family Announcement Note</label>
                        <input
                          id="cnt-ack"
                          className="gh-input"
                          value={cntAckNote}
                          onChange={(e) => setCntAckNote(e.target.value)}
                          placeholder="e.g. On behalf of Osu Men's Fellowship"
                        />
                      </div>
                      <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>
                        Append Received Contribution
                      </button>
                    </form>
                  </div>
                )
              )}

              <div className="gh-card">
                <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>Received Contributions Ledger</h2>
                <div style={{ display: 'grid', gap: '0.55rem' }}>
                  {(snap?.contributions ?? []).map((c) => {
                    const alreadyRev = reversedContribIds.has(c.id);
                    return (
                      <div
                        key={c.id}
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
                          <strong>{c.contributorName}</strong>{' '}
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
                            Receipt #{c.receiptNumber} • {c.channel} • {c.businessDate}
                            {c.reversalReason ? ` • Reversed: ${c.reversalReason}` : ''}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                          <strong>{canSeeAmounts ? formatGHS(c.amountPesewas) : 'Recorded'}</strong>
                          <button
                            type="button"
                            className="gh-btn gh-btn-secondary"
                            style={{ padding: '0.35rem 0.6rem' }}
                            onClick={async () => {
                              const assistant = getEventWordingAssistant(
                                snap?.settings?.aiWordingEnabled ?? false
                              );
                              const msg = await assistant.draftAppreciationMessage({
                                contributorName: c.contributorName,
                                eventTitle: snap?.event?.title ?? 'our event',
                                formattedAmount: formatGHS(c.amountPesewas),
                                receiptNumber: c.receiptNumber,
                              });
                              navigator.clipboard?.writeText(msg);
                              setBanner({
                                kind: 'info',
                                text: `Copied respectful appreciation message (${assistant.providerLabel}).`,
                              });
                            }}
                          >
                            Copy Medaase
                          </button>
                          {isFinance && c.entryType === 'CONTRIBUTION' && !alreadyRev && (
                            <button
                              type="button"
                              className="gh-btn gh-btn-danger"
                              style={{ padding: '0.35rem 0.65rem' }}
                              onClick={() => {
                                setRevContrib(c);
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

        {/* 6. Payments History */}
        <Route
          path="/payments"
          element={
            <div className="gh-card">
              <PageHeader
                title="Payment Reference History"
                description="Complete inbound contribution receipts and outbound vendor disbursements across MoMo, Cash Table, and Bank."
              />
              <div style={{ display: 'grid', gap: '0.5rem' }}>
                {(snap?.payments ?? []).map((p) => (
                  <div
                    key={p.id}
                    style={{
                      padding: '0.65rem',
                      border: '1px solid var(--gh-border)',
                      borderRadius: 8,
                      display: 'flex',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <strong>{p.partyName}</strong>{' '}
                      <span
                        className={`gh-badge ${
                          p.direction === 'INBOUND'
                            ? 'gh-badge-green'
                            : p.direction === 'OUTBOUND'
                              ? 'gh-badge-amber'
                              : 'gh-badge-red'
                        }`}
                      >
                        {p.direction}
                      </span>
                      <div className="gh-hint">
                        {p.channel} • Ref: {p.referenceCode} • {p.businessDate}
                      </div>
                    </div>
                    <strong>{formatGHS(p.amountPesewas)}</strong>
                  </div>
                ))}
              </div>
            </div>
          }
        />

        {/* 7. Outstanding Contributions */}
        <Route
          path="/outstanding"
          element={
            <div>
              <PageHeader
                title="Outstanding Levies & Unfulfilled Pledges"
                description="Respectful follow-up register reconciling expected member levies and promised pledges against received amounts."
              />
              {!recon || recon.outstandingRows.length === 0 ? (
                <EmptyState
                  title="All Commitments Reconciled"
                  description="Every member levy and promised pledge has been fulfilled."
                />
              ) : (
                <div className="gh-card">
                  <div style={{ display: 'grid', gap: '0.65rem' }}>
                    {recon.outstandingRows.map((row) => (
                      <div
                        key={row.rowKey}
                        style={{
                          padding: '0.75rem',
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
                          <strong>{row.contributorName}</strong>{' '}
                          <span className="gh-badge gh-badge-amber">
                            Remaining {formatGHS(row.outstandingPesewas)}
                          </span>
                          <div className="gh-hint">
                            {row.branchOrNote} • Committed {formatGHS(row.totalCommittedPesewas)} • Received {formatGHS(row.receivedNetPesewas)}
                            {row.earliestDueDate ? ` • Due ${row.earliestDueDate}` : ''}
                          </div>
                        </div>
                        {isCommittee && (
                          <button
                            type="button"
                            className="gh-btn gh-btn-secondary"
                            onClick={async () => {
                              const res = await buildRespectfulReminder({
                                contributorName: row.contributorName,
                                eventTitle: snap?.event?.title ?? 'our upcoming event',
                                outstandingPesewas: row.outstandingPesewas,
                                eventDate: snap?.event?.eventDate ?? refDate,
                                aiWordingEnabled: snap?.settings?.aiWordingEnabled ?? false,
                              });
                              navigator.clipboard?.writeText(res.text);
                              setBanner({
                                kind: 'info',
                                text: `Copied gentle respectful reminder (${res.providerLabel}).`,
                              });
                            }}
                          >
                            Copy Gentle Reminder
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          }
        />

        {/* 8. Expenses */}
        <Route
          path="/expenses"
          element={
            <div>
              <PageHeader
                title="Event Expenses & Vendor Disbursements"
                description="Track canopy, refreshment, printing, and venue costs deducted from received contributions."
              />
              {isFinance && snap?.event && (
                <div className="gh-card">
                  <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>Record Event Expense</h2>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setBusy(true);
                      try {
                        const pesewas = parseGHSToPesewas(expAmountGhs);
                        await eventService.recordExpense({
                          actor: user,
                          actorRole: role,
                          eventId: snap.event!.id,
                          category: expCategory,
                          vendorName: expVendor,
                          amountPesewas: pesewas,
                          channel: expChannel,
                          receiptRef: expRef,
                          submissionKey: expSubKey,
                        });
                        setExpVendor('');
                        setExpRef('');
                        setExpSubKey(String(Date.now()));
                        await refresh(user.uid);
                        setBanner({ kind: 'success', text: 'Expense recorded.' });
                      } catch (err) {
                        setBanner({
                          kind: 'danger',
                          text: err instanceof Error ? err.message : 'Could not save expense.',
                        });
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.7rem' }}>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="exp-cat">Category</label>
                        <select
                          id="exp-cat"
                          className="gh-select"
                          value={expCategory}
                          onChange={(e) => setExpCategory(e.target.value)}
                        >
                          <option value="Canopy, Chairs & PA System">Canopy, Chairs &amp; PA System</option>
                          <option value="Refreshments, Water & Catering">Refreshments, Water &amp; Catering</option>
                          <option value="Tribute Brochure & Posters">Tribute Brochure &amp; Posters</option>
                          <option value="Venue, Ambulance & Protocol">Venue, Ambulance &amp; Protocol</option>
                          <option value="Thanksgiving Seed / Charity">Thanksgiving Seed / Charity</option>
                        </select>
                      </div>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="exp-ven">Vendor / Payee Name</label>
                        <input
                          id="exp-ven"
                          className="gh-input"
                          value={expVendor}
                          onChange={(e) => setExpVendor(e.target.value)}
                          placeholder="e.g. Akuapem Royal Rentals"
                          required
                        />
                      </div>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="exp-amt">Amount Paid (GHS)</label>
                        <input
                          id="exp-amt"
                          className="gh-input"
                          inputMode="decimal"
                          value={expAmountGhs}
                          onChange={(e) => setExpAmountGhs(e.target.value)}
                          required
                        />
                      </div>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="exp-chan">Channel</label>
                        <select
                          id="exp-chan"
                          className="gh-select"
                          value={expChannel}
                          onChange={(e) => setExpChannel(e.target.value as PaymentChannel)}
                        >
                          <option value="MOMO">Mobile Money</option>
                          <option value="CASH_TABLE">Cash Voucher</option>
                          <option value="BANK_TRANSFER">Bank Transfer</option>
                        </select>
                      </div>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor="exp-ref">Invoice / Voucher Ref</label>
                        <input
                          id="exp-ref"
                          className="gh-input"
                          value={expRef}
                          onChange={(e) => setExpRef(e.target.value)}
                          placeholder="INV-4410"
                          required
                        />
                      </div>
                    </div>
                    <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>
                      Append Expense Record
                    </button>
                  </form>
                </div>
              )}

              <div className="gh-card">
                <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>Append-Only Expense Ledger</h2>
                <div style={{ display: 'grid', gap: '0.55rem' }}>
                  {(snap?.expenses ?? []).map((ex) => {
                    const alreadyRev = reversedExpenseIds.has(ex.id);
                    return (
                      <div
                        key={ex.id}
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
                          <strong>
                            {ex.vendorName} — {ex.category}
                          </strong>{' '}
                          <span
                            className={`gh-badge ${
                              ex.entryType === 'EXPENSE_REVERSAL' ? 'gh-badge-red' : 'gh-badge-amber'
                            }`}
                          >
                            {ex.entryType}
                          </span>
                          <div className="gh-hint">
                            {ex.channel} • Ref: {ex.receiptRef} • {ex.businessDate}
                            {ex.reversalReason ? ` • Reversed: ${ex.reversalReason}` : ''}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                          <strong>{formatGHS(ex.amountPesewas)}</strong>
                          {isFinance && ex.entryType === 'EXPENSE' && !alreadyRev && (
                            <button
                              type="button"
                              className="gh-btn gh-btn-danger"
                              style={{ padding: '0.35rem 0.65rem' }}
                              onClick={() => {
                                setRevExpense(ex);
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

        {/* 9. Announcements */}
        <Route
          path="/announcements"
          element={
            <div>
              <PageHeader
                title="Event Programme & Committee Announcements"
                description="Share attire notices, sitting times, and thanksgiving programme updates."
              />
              {isCommittee && snap?.event && (
                <div className="gh-card">
                  <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>Post Announcement</h2>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setBusy(true);
                      try {
                        await eventService.postAnnouncement({
                          actor: user,
                          actorRole: role,
                          eventId: snap.event!.id,
                          title: annTitle,
                          body: annBody,
                          audience: annAudience,
                          pinned: annPinned,
                        });
                        setAnnTitle('');
                        setAnnBody('');
                        await refresh(user.uid);
                        setBanner({ kind: 'success', text: 'Announcement published.' });
                      } catch (err) {
                        setBanner({
                          kind: 'danger',
                          text: err instanceof Error ? err.message : 'Failed to post announcement.',
                        });
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <div className="gh-field">
                      <label className="gh-label" htmlFor="ann-title">Title</label>
                      <input
                        id="ann-title"
                        className="gh-input"
                        value={annTitle}
                        onChange={(e) => setAnnTitle(e.target.value)}
                        required
                      />
                    </div>
                    <div className="gh-field">
                      <label className="gh-label" htmlFor="ann-body">Message</label>
                      <textarea
                        id="ann-body"
                        className="gh-textarea"
                        rows={3}
                        value={annBody}
                        onChange={(e) => setAnnBody(e.target.value)}
                        required
                      />
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', marginBottom: '0.75rem' }}>
                      <select
                        className="gh-select"
                        style={{ maxWidth: 240 }}
                        value={annAudience}
                        onChange={(e) =>
                          setAnnAudience(e.target.value as 'ALL_MEMBERS' | 'COMMITTEE_ONLY')
                        }
                        aria-label="Announcement audience"
                      >
                        <option value="ALL_MEMBERS">All Family &amp; Event Members</option>
                        <option value="COMMITTEE_ONLY">Planning Committee Only</option>
                      </select>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minHeight: 44 }}>
                        <input
                          type="checkbox"
                          checked={annPinned}
                          onChange={(e) => setAnnPinned(e.target.checked)}
                        />
                        <span>Pin to Dashboard</span>
                      </label>
                    </div>
                    <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>
                      Publish Notice
                    </button>
                  </form>
                </div>
              )}

              <div style={{ display: 'grid', gap: '0.65rem' }}>
                {(snap?.announcements ?? []).map((a) => (
                  <div key={a.id} className="gh-card" style={{ marginBottom: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                      <strong>{a.title}</strong>
                      <span className="gh-badge gh-badge-blue">{a.audience}</span>
                    </div>
                    <p style={{ margin: '0.4rem 0' }}>{a.body}</p>
                    <div className="gh-hint">
                      Posted by {a.postedByName} • {formatAccraDateTime(a.createdAt)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          }
        />

        {/* 10. Reports & Audit History */}
        <Route
          path="/reports"
          element={
            <div>
              <PageHeader
                title="Reconciliation Reports & Audit Trail"
                description="Publish immutable committee finance snapshots and export full CSV accounts."
                actions={
                  recon ? (
                    <button
                      type="button"
                      className="gh-btn gh-btn-secondary"
                      onClick={() => {
                        const csv = [
                          'Metric,AmountGHS',
                          `Expected (Levies + Pledges),${(recon.expectedTotalPesewas / 100).toFixed(2)}`,
                          `Promised Pledges Only,${(recon.pledgedNetPesewas / 100).toFixed(2)}`,
                          `Received Contributions Net,${(recon.receivedNetPesewas / 100).toFixed(2)}`,
                          `Outstanding Commitments,${(recon.outstandingTotalPesewas / 100).toFixed(2)}`,
                          `Expenses Net,${(recon.expensesNetPesewas / 100).toFixed(2)}`,
                          `Remaining Balance,${(recon.remainingBalancePesewas / 100).toFixed(2)}`,
                        ].join('\n');
                        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `event-reconciliation-${refDate}.csv`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                    >
                      Export CSV Account Sheet
                    </button>
                  ) : undefined
                }
              />

              {isFinance && snap?.event && (
                <div className="gh-card">
                  <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>
                    Publish Official Reconciliation Snapshot
                  </h2>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                    <input
                      className="gh-input"
                      style={{ flex: '1 1 240px' }}
                      value={repTitle}
                      onChange={(e) => setRepTitle(e.target.value)}
                      placeholder="e.g. Post-Thanksgiving Final Family Account"
                      aria-label="Report snapshot title"
                    />
                    <button
                      type="button"
                      className="gh-btn gh-btn-primary"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await eventService.publishReportSnapshot({
                            actor: user,
                            actorRole: role,
                            eventId: snap.event!.id,
                            reportTitle: repTitle,
                            members: snap.members,
                            pledges: snap.pledges,
                            contributions: snap.contributions,
                            expenses: snap.expenses,
                          });
                          setRepTitle('');
                          await refresh(user.uid);
                          setBanner({ kind: 'success', text: 'Reconciliation report published.' });
                        } catch (err) {
                          setBanner({
                            kind: 'danger',
                            text: err instanceof Error ? err.message : 'Could not publish report.',
                          });
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      Publish Snapshot
                    </button>
                  </div>
                </div>
              )}

              <div className="gh-card">
                <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>Published Snapshots</h2>
                <div style={{ display: 'grid', gap: '0.55rem' }}>
                  {(snap?.reports ?? []).map((r) => (
                    <div
                      key={r.id}
                      style={{
                        padding: '0.7rem',
                        border: '1px solid var(--gh-border)',
                        borderRadius: 10,
                      }}
                    >
                      <strong>{r.reportTitle}</strong> ({r.asOfDate})
                      <div className="gh-hint">
                        Expected {formatGHS(r.expectedTotalPesewas)} • Received {formatGHS(r.receivedNetPesewas)} • Outstanding {formatGHS(r.outstandingTotalPesewas)} • Expenses {formatGHS(r.expensesNetPesewas)} • Remaining <strong>{formatGHS(r.remainingBalancePesewas)}</strong>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="gh-card">
                <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>Append-Only Audit Trail</h2>
                <div style={{ display: 'grid', gap: '0.45rem' }}>
                  {(snap?.auditLogs ?? []).map((a) => (
                    <div
                      key={a.id}
                      style={{
                        padding: '0.6rem',
                        border: '1px solid var(--gh-border)',
                        borderRadius: 8,
                      }}
                    >
                      <strong>{a.action}</strong> — {a.actorName} ({formatAccraDateTime(a.createdAt)})
                      <div className="gh-hint">{a.details}</div>
                    </div>
                  ))}
                </div>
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
                title="Event Settings & Support"
                description="Control viewer donor privacy, respectful wording assistant, and platform support."
              />
              {isOwner && snap?.event && (
                <div className="gh-card">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setBusy(true);
                      try {
                        await eventService.updateSettings({
                          actor: user,
                          actorRole: role,
                          eventId: snap.event!.id,
                          aiWordingEnabled: setAiEnabled,
                          showDonorAmountsToViewers: setShowDonors,
                          defaultAcknowledgementPrefix: setAckPrefix,
                        });
                        await refresh(user.uid);
                        setBanner({ kind: 'success', text: 'Event settings saved.' });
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
                      <label className="gh-label" htmlFor="set-ack">Default Appreciation Greeting</label>
                      <input
                        id="set-ack"
                        className="gh-input"
                        value={setAckPrefix}
                        onChange={(e) => setSetAckPrefix(e.target.value)}
                      />
                    </div>
                    <div className="gh-field">
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minHeight: 44 }}>
                        <input
                          type="checkbox"
                          checked={setShowDonors}
                          onChange={(e) => setSetShowDonors(e.target.checked)}
                        />
                        <span>Show individual contribution amounts to Member Viewers</span>
                      </label>
                    </div>
                    <div className="gh-field">
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minHeight: 44 }}>
                        <input
                          type="checkbox"
                          checked={setAiEnabled}
                          onChange={(e) => setSetAiEnabled(e.target.checked)}
                        />
                        <span>Enable Optional Wording Assistant Preview (Never computes financial totals)</span>
                      </label>
                    </div>
                    <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>
                      Save Settings
                    </button>
                  </form>
                </div>
              )}

              {!eventService.isFirebaseConfigured() && (
                <div className="gh-card">
                  <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.05rem' }}>Demo Role Switcher</h2>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                    <button
                      type="button"
                      className="gh-btn gh-btn-secondary"
                      onClick={() => void switchRole('usr_abusuapanyin_owner', '/')}
                    >
                      Owner (Osei)
                    </button>
                    <button
                      type="button"
                      className="gh-btn gh-btn-secondary"
                      onClick={() => void switchRole('usr_adwoa_treasurer', '/')}
                    >
                      Treasurer (Adwoa)
                    </button>
                    <button
                      type="button"
                      className="gh-btn gh-btn-secondary"
                      onClick={() => void switchRole('usr_yaw_organiser', '/')}
                    >
                      Organiser (Yaw)
                    </button>
                    <button
                      type="button"
                      className="gh-btn gh-btn-secondary"
                      onClick={() => void switchRole('usr_akua_viewer', '/')}
                    >
                      Viewer (Akua)
                    </button>
                    <button
                      type="button"
                      className="gh-btn gh-btn-secondary"
                      onClick={() => void switchRole('usr_evt_admin', '/admin')}
                    >
                      Platform Admin
                    </button>
                  </div>
                </div>
              )}

              <div className="gh-card">
                <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>Contact Platform Support</h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setBusy(true);
                    try {
                      await eventService.createSupportTicket({
                        actor: user,
                        eventTitle: snap?.event?.title ?? 'General Event',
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
                        text: err instanceof Error ? err.message : 'Ticket failed.',
                      });
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <div className="gh-field">
                    <label className="gh-label" htmlFor="etkt-sub">Subject</label>
                    <input
                      id="etkt-sub"
                      className="gh-input"
                      value={tktSubject}
                      onChange={(e) => setTktSubject(e.target.value)}
                      required
                    />
                  </div>
                  <div className="gh-field">
                    <label className="gh-label" htmlFor="etkt-msg">Message</label>
                    <textarea
                      id="etkt-msg"
                      className="gh-textarea"
                      rows={3}
                      value={tktMessage}
                      onChange={(e) => setTktMessage(e.target.value)}
                      required
                    />
                  </div>
                  <button type="submit" className="gh-btn gh-btn-secondary" disabled={busy}>
                    Submit Support Request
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
                  description="Platform Administration is restricted to verified platform administrators."
                />
                <Link to="/" className="gh-btn gh-btn-primary">
                  Back to Event Dashboard
                </Link>
              </div>
            ) : (
              <div>
                <PageHeader
                  title="Platform Support Moderation"
                  description="Private family, funeral, and church event ledgers remain strictly isolated from platform support."
                />
                <div className="gh-card">
                  <h2 style={{ margin: '0 0 0.65rem', fontSize: '1.05rem' }}>Support Tickets</h2>
                  {(snap?.supportTickets ?? []).map((t) => (
                    <div
                      key={t.id}
                      style={{
                        padding: '0.75rem',
                        border: '1px solid var(--gh-border)',
                        borderRadius: 10,
                        marginBottom: '0.6rem',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <strong>
                          {t.eventTitle} — {t.subject}
                        </strong>
                        <span className="gh-badge gh-badge-blue">{t.status}</span>
                      </div>
                      <p style={{ margin: '0.35rem 0' }}>{t.message}</p>
                      <div className="gh-field">
                        <label className="gh-label" htmlFor={`ec-note-${t.id}`}>Resolution Note</label>
                        <input
                          id={`ec-note-${t.id}`}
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
                        onClick={async () => {
                          await eventService.resolveSupportTicket({
                            actor: user,
                            ticket: t,
                            status: 'resolved',
                            resolutionNote: adminNotes[t.id] ?? t.resolutionNote,
                          });
                          await refresh(user.uid);
                          setBanner({ kind: 'success', text: 'Ticket resolved.' });
                        }}
                      >
                        Mark Resolved
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {/* Pledge Reversal Modal */}
      {revPledge && (
        <div className="gh-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="rev-plg-t">
          <div className="gh-modal">
            <h2 id="rev-plg-t" style={{ margin: '0 0 0.5rem', fontSize: '1.1rem' }}>
              Reverse Promised Pledge
            </h2>
            <div className="gh-field">
              <label className="gh-label" htmlFor="rev-plg-r">Reason</label>
              <input
                id="rev-plg-r"
                className="gh-input"
                value={revReason}
                onChange={(e) => setRevReason(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button type="button" className="gh-btn gh-btn-secondary" onClick={() => setRevPledge(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="gh-btn gh-btn-danger"
                onClick={async () => {
                  try {
                    await eventService.reversePledge({
                      actor: user,
                      actorRole: role,
                      original: revPledge,
                      allPledges: snap?.pledges ?? [],
                      reason: revReason,
                    });
                    setRevPledge(null);
                    await refresh(user.uid);
                  } catch (err) {
                    setBanner({
                      kind: 'danger',
                      text: err instanceof Error ? err.message : 'Reversal failed.',
                    });
                  }
                }}
              >
                Confirm Reversal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contribution Reversal Modal */}
      {revContrib && (
        <div className="gh-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="rev-cnt-t">
          <div className="gh-modal">
            <h2 id="rev-cnt-t" style={{ margin: '0 0 0.5rem', fontSize: '1.1rem' }}>
              Reverse Received Contribution
            </h2>
            <div className="gh-field">
              <label className="gh-label" htmlFor="rev-cnt-r">Reason</label>
              <input
                id="rev-cnt-r"
                className="gh-input"
                value={revReason}
                onChange={(e) => setRevReason(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button type="button" className="gh-btn gh-btn-secondary" onClick={() => setRevContrib(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="gh-btn gh-btn-danger"
                onClick={async () => {
                  try {
                    await eventService.reverseContribution({
                      actor: user,
                      actorRole: role,
                      original: revContrib,
                      allContributions: snap?.contributions ?? [],
                      reason: revReason,
                    });
                    setRevContrib(null);
                    await refresh(user.uid);
                  } catch (err) {
                    setBanner({
                      kind: 'danger',
                      text: err instanceof Error ? err.message : 'Reversal failed.',
                    });
                  }
                }}
              >
                Confirm Reversal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Expense Reversal Modal */}
      {revExpense && (
        <div className="gh-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="rev-exp-t">
          <div className="gh-modal">
            <h2 id="rev-exp-t" style={{ margin: '0 0 0.5rem', fontSize: '1.1rem' }}>
              Reverse Event Expense
            </h2>
            <div className="gh-field">
              <label className="gh-label" htmlFor="rev-exp-r">Reason</label>
              <input
                id="rev-exp-r"
                className="gh-input"
                value={revReason}
                onChange={(e) => setRevReason(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button type="button" className="gh-btn gh-btn-secondary" onClick={() => setRevExpense(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="gh-btn gh-btn-danger"
                onClick={async () => {
                  try {
                    await eventService.reverseExpense({
                      actor: user,
                      actorRole: role,
                      original: revExpense,
                      allExpenses: snap?.expenses ?? [],
                      reason: revReason,
                    });
                    setRevExpense(null);
                    await refresh(user.uid);
                  } catch (err) {
                    setBanner({
                      kind: 'danger',
                      text: err instanceof Error ? err.message : 'Reversal failed.',
                    });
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
