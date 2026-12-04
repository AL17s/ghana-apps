import {
  AppShell,
  ConfirmDialog,
  EmptyState,
  LoadingState,
  NavItem,
  PageHeader,
  StatCard,
  formatAccraDateTime
} from '@ghana-apps/core';
import { Activity, BadgeCheck, History, Home, PlusCircle, RotateCcw, ShieldCheck, Users } from 'lucide-react';
import { FormEvent, ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { BrowserRouter, HashRouter, Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import {
  CELL_SIZE_DEGREES,
  CLUSTER_WINDOW_MINUTES,
  STATUS_LABELS,
  UTILITY_LABELS,
  buildOutageClusters,
  isProviderStatus,
  minutesAgo
} from './domain/outageClustering';
import { UtilitySnapshot, isStaff, utilityService } from './services/utilityService';
import { OfficialKind, OfficialUpdate, OutageCluster, ReportKind, UtilityReport, UtilityRole, UtilityType } from './types';

const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter;

const UTILITIES: UtilityType[] = ['electricity', 'water', 'mobile_network'];

/** Community items: amber, dashed border, people icon. */
function CommunityTag({ children }: { children: ReactNode }) {
  return (
    <span
      className="gh-badge gh-badge-amber"
      style={{ border: '1px dashed #b45309', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
    >
      <Users size={13} aria-hidden="true" /> {children}
    </span>
  );
}

/** Provider-confirmed items: solid blue, check icon. Never used for pending updates. */
function ProviderTag({ children }: { children: ReactNode }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.25rem',
        background: '#1e3a8a',
        color: '#fff',
        borderRadius: '999px',
        padding: '0.2rem 0.6rem',
        fontSize: '0.76rem',
        fontWeight: 700
      }}
    >
      <BadgeCheck size={13} aria-hidden="true" /> {children}
    </span>
  );
}

function ClusterStatusTag({ cluster }: { cluster: OutageCluster }) {
  return isProviderStatus(cluster.status) ? (
    <ProviderTag>{STATUS_LABELS[cluster.status]}</ProviderTag>
  ) : (
    <CommunityTag>{STATUS_LABELS[cluster.status]}</CommunityTag>
  );
}

function OfficialUpdateCard({ update, nowMs }: { update: OfficialUpdate; nowMs: number }) {
  const verified = update.verificationStatus === 'verified';
  return (
    <div
      className="gh-card"
      style={{
        marginBottom: '0.6rem',
        borderLeft: verified ? '5px solid #1e3a8a' : '5px dashed #94a3b8',
        background: verified ? '#eff6ff' : undefined
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.4rem', flexWrap: 'wrap' }}>
        <strong>{update.providerName}</strong>
        {verified ? (
          <ProviderTag>Provider-confirmed</ProviderTag>
        ) : (
          <span className="gh-badge">{update.verificationStatus === 'pending' ? 'Awaiting moderator verification' : 'Rejected'}</span>
        )}
      </div>
      <p style={{ margin: '0.35rem 0' }}>{update.message}</p>
      <p className="gh-hint" style={{ margin: 0 }}>
        {UTILITY_LABELS[update.utilityType]} • {update.kind.replace(/_/g, ' ')} • {update.areaName} • {minutesAgo(update.publishedAt, nowMs)} min ago
      </p>
    </div>
  );
}

function ClusterCard({ cluster, nowMs }: { cluster: OutageCluster; nowMs: number }) {
  const provider = isProviderStatus(cluster.status);
  return (
    <article
      className="gh-card"
      style={{ borderLeft: provider ? '5px solid #1e3a8a' : '5px dashed #d97706', marginBottom: '0.75rem' }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
        <h3 style={{ margin: 0, fontSize: '1rem' }}>
          {UTILITY_LABELS[cluster.utilityType]} — {cluster.areaName}
        </h3>
        <ClusterStatusTag cluster={cluster} />
      </div>
      <p style={{ margin: '0.4rem 0' }}>
        <strong>{cluster.outageReporterCount}</strong> community reporter{cluster.outageReporterCount === 1 ? '' : 's'} in the last{' '}
        {CLUSTER_WINDOW_MINUTES / 60} hours
        {cluster.restoredReporterCount > 0 && ` • ${cluster.restoredReporterCount} say restored`}
      </p>
      <p className="gh-hint" style={{ margin: '0 0 0.5rem' }}>
        First report {minutesAgo(cluster.firstReportedAt, nowMs)} min ago • latest {minutesAgo(cluster.latestOutageAt, nowMs)} min ago
      </p>
      <Link className="gh-btn gh-btn-secondary" to={`/cluster/${encodeURIComponent(cluster.clusterKey)}`}>
        View details
      </Link>
    </article>
  );
}

function UtilityWorkspace() {
  const navigate = useNavigate();
  const [role, setRole] = useState<UtilityRole>('community_reporter');
  const [snap, setSnap] = useState<UtilitySnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [utilityFilter, setUtilityFilter] = useState<'ALL' | UtilityType>('ALL');

  const [repUtility, setRepUtility] = useState<UtilityType>('electricity');
  const [repLocation, setRepLocation] = useState('loc-madina');
  const [repNote, setRepNote] = useState('');

  const [updProvider, setUpdProvider] = useState('prov-ecg');
  const [updKind, setUpdKind] = useState<OfficialKind>('fault_acknowledged');
  const [updLocation, setUpdLocation] = useState('loc-madina');
  const [updMessage, setUpdMessage] = useState('');

  const [pendingHide, setPendingHide] = useState<UtilityReport | null>(null);

  const reload = useCallback(async (r?: UtilityRole) => {
    setLoading(true);
    try {
      setSnap(await utilityService.loadSnapshot(r));
      setNowMs(Date.now());
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Could not load outage data.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload(role);
  }, [reload, role]);

  const clusters = useMemo(
    () => (snap ? buildOutageClusters(snap.reports, snap.officialUpdates, nowMs) : []),
    [snap, nowMs]
  );
  const visibleClusters = clusters.filter((c) => utilityFilter === 'ALL' || c.utilityType === utilityFilter);
  const staff = snap ? isStaff(snap.currentUser.role) : false;
  const verifiedUpdates = snap?.officialUpdates.filter((u) => u.verificationStatus === 'verified') ?? [];

  async function submitReport(kind: ReportKind, e: FormEvent) {
    e.preventDefault();
    if (!snap || busy) return;
    const location = snap.locations.find((l) => l.id === repLocation);
    if (!location) {
      setFeedback({ type: 'error', text: 'Choose your area.' });
      return;
    }
    setBusy(true);
    try {
      await utilityService.submitReport({ user: snap.currentUser, utilityType: repUtility, kind, location, note: repNote });
      setRepNote('');
      await reload();
      setFeedback({
        type: 'success',
        text: kind === 'outage' ? `Outage report recorded for ${location.name}.` : `Thank you — restored service recorded for ${location.name}.`
      });
      navigate('/');
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Report failed.' });
    } finally {
      setBusy(false);
    }
  }

  function renderReportForm(kind: ReportKind) {
    if (!snap) return null;
    if (snap.currentUser.role === 'public_user') {
      return (
        <div className="gh-alert gh-alert-warning">
          You are browsing as a guest. Switch the role to “Community reporter” (sign in) to submit a report.
        </div>
      );
    }
    return (
      <form className="gh-card" onSubmit={(e) => void submitReport(kind, e)}>
        <div className="gh-grid gh-grid-2">
          <div>
            <label className="gh-label" htmlFor={`${kind}-utility`}>Utility</label>
            <select id={`${kind}-utility`} className="gh-input" value={repUtility} onChange={(e) => setRepUtility(e.target.value as UtilityType)}>
              {UTILITIES.map((u) => <option key={u} value={u}>{UTILITY_LABELS[u]}</option>)}
            </select>
          </div>
          <div>
            <label className="gh-label" htmlFor={`${kind}-loc`}>Area</label>
            <select id={`${kind}-loc`} className="gh-input" value={repLocation} onChange={(e) => setRepLocation(e.target.value)}>
              {snap.locations.map((l) => <option key={l.id} value={l.id}>{l.name} ({l.region})</option>)}
            </select>
          </div>
        </div>
        <label className="gh-label" htmlFor={`${kind}-note`} style={{ marginTop: '0.75rem' }}>
          Note (optional, max 280 characters)
        </label>
        <textarea id={`${kind}-note`} rows={3} maxLength={280} className="gh-input" value={repNote} onChange={(e) => setRepNote(e.target.value)} />
        <p className="gh-hint">The time is recorded automatically (Africa/Accra). Your name is never shown publicly.</p>
        <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>
          {busy ? 'Saving…' : kind === 'outage' ? 'Report outage' : 'Report service restored'}
        </button>
      </form>
    );
  }

  const navItems: NavItem[] = [
    { to: '/', label: 'Current outages', shortLabel: 'Outages', icon: <Activity size={18} />, primaryMobile: true },
    { to: '/report', label: 'Report outage', shortLabel: 'Report', icon: <PlusCircle size={18} />, primaryMobile: true },
    { to: '/my-area', label: 'My area', shortLabel: 'My area', icon: <Home size={18} />, primaryMobile: true },
    { to: '/provider-updates', label: 'Provider updates', shortLabel: 'Provider', icon: <BadgeCheck size={18} />, primaryMobile: true },
    { to: '/restored', label: 'Restored service report', icon: <RotateCcw size={18} /> },
    { to: '/history', label: 'Outage history', icon: <History size={18} /> },
    { to: '/admin', label: 'Admin moderation', icon: <ShieldCheck size={18} />, adminOnly: true }
  ];

  if (loading || !snap) return <LoadingState message="Loading recent outage reports…" />;

  const homeLoc = snap.locations.find((l) => l.id === snap.currentUser.homeLocationId);
  const myClusters = homeLoc ? clusters.filter((c) => c.cellId === homeLoc.cellId) : [];
  const myUpdates = homeLoc ? verifiedUpdates.filter((u) => u.cellIds.includes(homeLoc.cellId)) : [];

  return (
    <AppShell
      appName="UtilityWatch GH"
      appShortMark="UW"
      subtitle="Is it just me, or the whole area?"
      roleLabel={snap.currentUser.displayName}
      dataModeLabel={snap.dataMode === 'firebase' ? 'Firebase Spark' : 'Local Demo Data'}
      bannerNotice="Amber dashed = community reports. Solid blue with ✓ = provider-confirmed after moderator verification."
      navItems={navItems}
      isAdmin={staff}
      headerActions={
        <select
          aria-label="Switch demo role"
          className="gh-input"
          style={{ minHeight: '44px', width: 'auto', padding: '0.3rem 0.5rem' }}
          value={role}
          onChange={(e) => {
            setFeedback(null);
            setRole(e.target.value as UtilityRole);
          }}
        >
          <option value="public_user">Public user</option>
          <option value="community_reporter">Community reporter</option>
          <option value="provider">Provider account</option>
          <option value="moderator">Moderator</option>
          <option value="administrator">Administrator</option>
        </select>
      }
    >
      {feedback && (
        <div className={`gh-alert ${feedback.type === 'success' ? 'gh-alert-success' : 'gh-alert-error'}`} role="status" style={{ marginBottom: '1rem' }}>
          {feedback.text}
        </div>
      )}

      <Routes>
        <Route
          path="/"
          element={
            <section>
              <PageHeader
                title="Current outages"
                description={`Reports in the same ~1.1 km grid cell (${CELL_SIZE_DEGREES}°) within ${CLUSTER_WINDOW_MINUTES / 60} hours are grouped.`}
                actions={<button type="button" className="gh-btn gh-btn-secondary" onClick={() => void reload()}>Refresh</button>}
              />
              <div className="gh-grid gh-grid-3" style={{ marginBottom: '1rem' }}>
                <StatCard label="Active areas" value={String(clusters.filter((c) => !c.status.includes('restored')).length)} />
                <StatCard label="Likely outages (2+ reporters)" value={String(clusters.filter((c) => c.status === 'likely_outage').length)} tone="warning" />
                <StatCard label="Provider-confirmed" value={String(clusters.filter((c) => c.status === 'provider_confirmed').length)} tone="positive" />
              </div>
              <label className="gh-label" htmlFor="filter-utility">Utility</label>
              <select id="filter-utility" className="gh-input" style={{ marginBottom: '1rem' }} value={utilityFilter} onChange={(e) => setUtilityFilter(e.target.value as 'ALL' | UtilityType)}>
                <option value="ALL">All utilities</option>
                {UTILITIES.map((u) => <option key={u} value={u}>{UTILITY_LABELS[u]}</option>)}
              </select>
              {visibleClusters.length === 0 ? (
                <EmptyState
                  title="No recent reports"
                  description="Nobody has reported an outage in the last 3 hours for this filter."
                  action={<Link className="gh-btn gh-btn-primary" to="/report">Report an outage</Link>}
                />
              ) : (
                visibleClusters.map((c) => <ClusterCard key={c.clusterKey} cluster={c} nowMs={nowMs} />)
              )}
            </section>
          }
        />

        <Route
          path="/report"
          element={
            <section>
              <PageHeader title="Report an outage" description="One report per person per area every 30 minutes keeps counts honest." />
              {renderReportForm('outage')}
            </section>
          }
        />

        <Route
          path="/restored"
          element={
            <section>
              <PageHeader title="Service restored?" description="Tell neighbours when power, water or network is back." />
              {renderReportForm('restored')}
            </section>
          }
        />

        <Route
          path="/my-area"
          element={
            <section>
              <PageHeader title="My area" description="Save your area to see its status at a glance." />
              <div className="gh-card" style={{ marginBottom: '1rem' }}>
                <label className="gh-label" htmlFor="home-loc">My area</label>
                <select
                  id="home-loc"
                  className="gh-input"
                  value={snap.currentUser.homeLocationId ?? ''}
                  onChange={async (e) => {
                    try {
                      await utilityService.setHomeLocation(snap.currentUser, e.target.value);
                      await reload();
                    } catch (err) {
                      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Could not save area.' });
                    }
                  }}
                >
                  <option value="" disabled>Choose…</option>
                  {snap.locations.map((l) => <option key={l.id} value={l.id}>{l.name} ({l.district})</option>)}
                </select>
              </div>
              {!homeLoc ? (
                <EmptyState title="No area saved" description="Choose your area above." />
              ) : myClusters.length === 0 && myUpdates.length === 0 ? (
                <div className="gh-alert gh-alert-success">No recent reports for {homeLoc.name}. If you have an outage, you may be the first to report it.</div>
              ) : (
                <>
                  {myUpdates.map((u) => <OfficialUpdateCard key={u.id} update={u} nowMs={nowMs} />)}
                  {myClusters.map((c) => <ClusterCard key={c.clusterKey} cluster={c} nowMs={nowMs} />)}
                </>
              )}
            </section>
          }
        />

        <Route path="/cluster/:clusterKey" element={<ClusterDetails clusters={clusters} nowMs={nowMs} />} />

        <Route
          path="/provider-updates"
          element={
            <section>
              <PageHeader title="Provider updates" description="Only moderator-verified updates are shown as provider-confirmed." />
              {verifiedUpdates.length === 0 ? (
                <EmptyState title="No confirmed provider updates" description="Check community reports on the main screen." />
              ) : (
                verifiedUpdates.map((u) => <OfficialUpdateCard key={u.id} update={u} nowMs={nowMs} />)
              )}
              {(snap.currentUser.role === 'provider' || staff) && (
                <form
                  className="gh-card"
                  style={{ marginTop: '1rem' }}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const provider = snap.providers.find((p) => p.id === updProvider);
                    const location = snap.locations.find((l) => l.id === updLocation);
                    if (!provider || !location) return;
                    setBusy(true);
                    try {
                      await utilityService.submitOfficialUpdate({ user: snap.currentUser, provider, kind: updKind, location, message: updMessage });
                      setUpdMessage('');
                      await reload();
                      setFeedback({ type: 'success', text: 'Update submitted. It will show as provider-confirmed once a moderator verifies it.' });
                    } catch (err) {
                      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Submission failed.' });
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <h3 style={{ marginTop: 0 }}>Submit an official update</h3>
                  <div className="gh-grid gh-grid-2">
                    <div>
                      <label className="gh-label" htmlFor="upd-prov">Provider</label>
                      <select id="upd-prov" className="gh-input" value={updProvider} onChange={(e) => setUpdProvider(e.target.value)}>
                        {snap.providers.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="gh-label" htmlFor="upd-kind">Type</label>
                      <select id="upd-kind" className="gh-input" value={updKind} onChange={(e) => setUpdKind(e.target.value as OfficialKind)}>
                        <option value="fault_acknowledged">Fault acknowledged</option>
                        <option value="planned_outage">Planned outage</option>
                        <option value="restored">Restored</option>
                      </select>
                    </div>
                    <div>
                      <label className="gh-label" htmlFor="upd-loc">Area</label>
                      <select id="upd-loc" className="gh-input" value={updLocation} onChange={(e) => setUpdLocation(e.target.value)}>
                        {snap.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                      </select>
                    </div>
                  </div>
                  <label className="gh-label" htmlFor="upd-msg" style={{ marginTop: '0.75rem' }}>Message (10–500 characters)</label>
                  <textarea id="upd-msg" rows={3} maxLength={500} className="gh-input" value={updMessage} onChange={(e) => setUpdMessage(e.target.value)} required />
                  <button type="submit" className="gh-btn gh-btn-primary" style={{ marginTop: '0.75rem' }} disabled={busy}>Submit for verification</button>
                  {snap.officialUpdates.filter((u) => u.verificationStatus !== 'verified').length > 0 && (
                    <div style={{ marginTop: '1rem' }}>
                      <h4>Awaiting verification</h4>
                      {snap.officialUpdates.filter((u) => u.verificationStatus !== 'verified').map((u) => <OfficialUpdateCard key={u.id} update={u} nowMs={nowMs} />)}
                    </div>
                  )}
                </form>
              )}
            </section>
          }
        />

        <Route
          path="/history"
          element={
            <section>
              <PageHeader title="Outage history" description="All community reports loaded from the last 24 hours, newest first." />
              {snap.reports.length === 0 ? (
                <EmptyState title="No history yet" description="Reports will appear here." />
              ) : (
                <div className="gh-card" style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
                    <thead>
                      <tr style={{ textAlign: 'left' }}>
                        <th scope="col">When (Accra)</th>
                        <th scope="col">Utility</th>
                        <th scope="col">Area</th>
                        <th scope="col">Type</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...snap.reports]
                        .filter((r) => r.status === 'active')
                        .sort((a, b) => b.reportedAt.localeCompare(a.reportedAt))
                        .map((r) => (
                          <tr key={r.id} style={{ borderTop: '1px solid #e5e7eb' }}>
                            <td style={{ padding: '0.4rem 0' }}>{formatAccraDateTime(r.reportedAt)}</td>
                            <td>{UTILITY_LABELS[r.utilityType]}</td>
                            <td>{r.areaName}</td>
                            <td><CommunityTag>{r.kind}</CommunityTag></td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          }
        />

        <Route
          path="/admin"
          element={
            !staff ? (
              <div className="gh-alert gh-alert-error">Restricted to moderators and administrators (enforced by Firestore rules and role records).</div>
            ) : (
              <section>
                <PageHeader title="Admin moderation" description="Verify provider updates, moderate reports, review clusters, manage providers." />
                <div className="gh-card" style={{ marginBottom: '1rem' }}>
                  <h3 style={{ marginTop: 0 }}>Official update verification</h3>
                  {snap.officialUpdates.filter((u) => u.verificationStatus === 'pending').length === 0 ? (
                    <p className="gh-hint">No pending updates.</p>
                  ) : (
                    snap.officialUpdates
                      .filter((u) => u.verificationStatus === 'pending')
                      .map((u) => (
                        <div key={u.id} style={{ borderTop: '1px solid #e5e7eb', padding: '0.6rem 0' }}>
                          <OfficialUpdateCard update={u} nowMs={nowMs} />
                          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <button type="button" className="gh-btn gh-btn-primary" onClick={async () => { await utilityService.verifyOfficialUpdate(u, 'verified', snap.currentUser, 'Confirmed with provider.'); await reload(); }}>Verify</button>
                            <button type="button" className="gh-btn gh-btn-secondary" onClick={async () => { await utilityService.verifyOfficialUpdate(u, 'rejected', snap.currentUser, 'Could not confirm with provider.'); await reload(); }}>Reject</button>
                          </div>
                        </div>
                      ))
                  )}
                </div>

                <div className="gh-card" style={{ marginBottom: '1rem' }}>
                  <h3 style={{ marginTop: 0 }}>Cluster review</h3>
                  {clusters.length === 0 ? (
                    <p className="gh-hint">No active clusters.</p>
                  ) : (
                    clusters.map((c) => {
                      const review = snap.clusterReviews.find((r) => r.clusterKey === c.clusterKey);
                      return (
                        <div key={c.clusterKey} style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem', borderTop: '1px solid #e5e7eb', padding: '0.5rem 0' }}>
                          <span>
                            {UTILITY_LABELS[c.utilityType]} — {c.areaName} ({c.outageReporterCount} reporters){' '}
                            {review && <span className="gh-badge">{review.reviewStatus.replace('_', ' ')}</span>}
                          </span>
                          <span style={{ display: 'flex', gap: '0.4rem' }}>
                            <button type="button" className="gh-btn gh-btn-secondary" onClick={async () => { await utilityService.reviewCluster(c.utilityType, c.cellId, 'reviewed', 'Plausible cluster.', snap.currentUser); await reload(); }}>Mark reviewed</button>
                            <button type="button" className="gh-btn gh-btn-secondary" onClick={async () => { await utilityService.reviewCluster(c.utilityType, c.cellId, 'false_alarm', 'Likely false alarm.', snap.currentUser); await reload(); }}>False alarm</button>
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="gh-card" style={{ marginBottom: '1rem' }}>
                  <h3 style={{ marginTop: 0 }}>Report moderation (abuse controls)</h3>
                  <p className="gh-hint">Duplicate reports are blocked automatically (one per person, utility and area per 30 minutes). Hide abusive reports here.</p>
                  {snap.reports.map((r) => (
                    <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem', borderTop: '1px solid #e5e7eb', padding: '0.5rem 0' }}>
                      <span style={{ fontSize: '0.86rem' }}>
                        {UTILITY_LABELS[r.utilityType]} • {r.areaName} • {r.kind} • {r.note || '(no note)'} {r.status === 'hidden' && <span className="gh-badge gh-badge-red">hidden</span>}
                      </span>
                      {r.status === 'active' ? (
                        <button type="button" className="gh-btn gh-btn-secondary" onClick={() => setPendingHide(r)}>Hide</button>
                      ) : (
                        <button type="button" className="gh-btn gh-btn-secondary" onClick={async () => { await utilityService.setReportStatus(r, 'active', snap.currentUser, 'Restored after review.'); await reload(); }}>Restore</button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="gh-card" style={{ marginBottom: '1rem' }}>
                  <h3 style={{ marginTop: 0 }}>Provider records</h3>
                  {snap.providers.map((p) => (
                    <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem', padding: '0.35rem 0' }}>
                      <span>{p.name} • {UTILITY_LABELS[p.utilityType]} <span className="gh-badge">{p.active ? 'active' : 'inactive'}</span></span>
                      <button
                        type="button"
                        className="gh-btn gh-btn-secondary"
                        disabled={snap.currentUser.role !== 'administrator'}
                        title={snap.currentUser.role !== 'administrator' ? 'Administrators only' : undefined}
                        onClick={async () => { await utilityService.toggleProvider(p, snap.currentUser); await reload(); }}
                      >
                        {p.active ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  ))}
                </div>

                <div className="gh-card">
                  <h3 style={{ marginTop: 0 }}>Audit log</h3>
                  {snap.moderationActions.map((a) => (
                    <p key={a.id} style={{ fontSize: '0.85rem', margin: '0.3rem 0' }}>
                      <strong>{a.actionType}</strong> {a.targetId} — {a.reason} ({formatAccraDateTime(a.createdAt)})
                    </p>
                  ))}
                  <button type="button" className="gh-btn gh-btn-secondary" style={{ marginTop: '0.5rem' }} onClick={() => { utilityService.resetDemo(); void reload(); }}>
                    Reset demo data
                  </button>
                </div>
              </section>
            )
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <ConfirmDialog
        open={pendingHide !== null}
        title="Hide this report?"
        message="Hidden reports are excluded from clusters but kept for audit. You can restore it later."
        confirmLabel="Hide report"
        danger
        busy={busy}
        onCancel={() => setPendingHide(null)}
        onConfirm={async () => {
          if (!pendingHide) return;
          setBusy(true);
          await utilityService.setReportStatus(pendingHide, 'hidden', snap.currentUser, 'Abusive or false report.');
          setPendingHide(null);
          setBusy(false);
          await reload();
        }}
      />
    </AppShell>
  );
}

function ClusterDetails({ clusters, nowMs }: { clusters: OutageCluster[]; nowMs: number }) {
  const { clusterKey } = useParams();
  const cluster = clusters.find((c) => c.clusterKey === decodeURIComponent(clusterKey ?? ''));
  if (!cluster) {
    return (
      <EmptyState
        title="Cluster no longer active"
        description="Reports older than 3 hours drop out of the current view."
        action={<Link className="gh-btn gh-btn-primary" to="/">Back to current outages</Link>}
      />
    );
  }
  return (
    <section>
      <PageHeader title={`${UTILITY_LABELS[cluster.utilityType]} — ${cluster.areaName}`} description={`Grid cell ${cluster.cellId}`} />
      <div className="gh-card" style={{ marginBottom: '1rem' }}>
        <ClusterStatusTag cluster={cluster} />
        <div className="gh-grid gh-grid-3" style={{ marginTop: '0.75rem' }}>
          <StatCard label="Outage reporters" value={String(cluster.outageReporterCount)} />
          <StatCard label="Restored reporters" value={String(cluster.restoredReporterCount)} />
          <StatCard label="First report" value={`${minutesAgo(cluster.firstReportedAt, nowMs)} min ago`} />
        </div>
      </div>
      <h3>Provider-confirmed information</h3>
      {cluster.verifiedUpdates.length === 0 ? (
        <p className="gh-hint">No verified provider update for this area yet.</p>
      ) : (
        cluster.verifiedUpdates.map((u) => <OfficialUpdateCard key={u.id} update={u} nowMs={nowMs} />)
      )}
      <h3>Community reports</h3>
      {[...cluster.outageReports, ...cluster.restoredReports]
        .sort((a, b) => b.reportedAt.localeCompare(a.reportedAt))
        .map((r) => (
          <div key={r.id} className="gh-card" style={{ marginBottom: '0.5rem', borderLeft: '4px dashed #d97706' }}>
            <CommunityTag>{r.kind === 'outage' ? 'Community: outage' : 'Community: restored'}</CommunityTag>
            <p style={{ margin: '0.35rem 0' }}>{r.note || 'No note added.'}</p>
            <p className="gh-hint" style={{ margin: 0 }}>{formatAccraDateTime(r.reportedAt)} ({minutesAgo(r.reportedAt, nowMs)} min ago)</p>
          </div>
        ))}
    </section>
  );
}

export default function App() {
  return (
    <Router>
      <UtilityWorkspace />
    </Router>
  );
}
