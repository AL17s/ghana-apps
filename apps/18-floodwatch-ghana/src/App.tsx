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
import {
  AlertTriangle,
  Bell,
  History,
  Map,
  Navigation,
  PhoneCall,
  PlusCircle,
  Route as RouteIcon,
  ShieldCheck
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { BrowserRouter, HashRouter, Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import {
  SEVERITY_LABELS,
  evaluateFloodReportConfidence,
  evaluateRoadPassability
} from './domain/floodConfidenceEngine';
import { FloodSnapshot, floodService } from './services/floodService';
import { imageSeverityAiService } from './services/imageSeverityAiService';
import { EvaluatedFloodReport, FloodReport, FloodRole, SeverityLevel } from './types';

const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter;

function FloodWorkspace() {
  const navigate = useNavigate();
  const [role, setRole] = useState<FloodRole>('community_reporter');
  const [snap, setSnap] = useState<FloodSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [repRoadId, setRepRoadId] = useState('rd-odawna');
  const [repSeverity, setRepSeverity] = useState<SeverityLevel>('knee_deep');
  const [repNote, setRepNote] = useState('');
  const [repPhotoLink, setRepPhotoLink] = useState('');
  const [aiPreviewNote, setAiPreviewNote] = useState('');
  const [pendingHideReport, setPendingHideReport] = useState<FloodReport | null>(null);

  const reload = useCallback(async (r?: FloodRole) => {
    setLoading(true);
    try {
      setSnap(await floodService.loadSnapshot(r));
      setNowMs(Date.now());
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Unable to load FloodWatch Ghana.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload(role);
  }, [reload, role]);

  const evaluated = useMemo(
    () =>
      (snap?.reports ?? []).map((r) => evaluateFloodReportConfidence(r, snap?.confirmations ?? [], nowMs)),
    [snap, nowMs]
  );

  if (loading || !snap) return <LoadingState message="Loading flood reports & official NADMO advisories…" />;
  const isStaff = snap.currentUser.role === 'moderator' || snap.currentUser.role === 'administrator';

  const navItems: NavItem[] = [
    { to: '/', label: 'Flood Map / List', shortLabel: 'Floods', icon: <Map size={18} />, primaryMobile: true },
    { to: '/report', label: 'Report Flood', shortLabel: 'Report', icon: <PlusCircle size={18} />, primaryMobile: true },
    { to: '/roads', label: 'Road Conditions', shortLabel: 'Roads', icon: <RouteIcon size={18} />, primaryMobile: true },
    { to: '/emergency', label: 'Emergency Contacts', shortLabel: '112 SOS', icon: <PhoneCall size={18} />, primaryMobile: true },
    { to: '/alerts', label: 'Nearby Alerts', icon: <Bell size={18} /> },
    { to: '/safe-routes', label: 'Safe Route Info', icon: <Navigation size={18} /> },
    { to: '/history', label: 'Flood History', icon: <History size={18} /> },
    { to: '/admin', label: 'Admin Moderation', icon: <ShieldCheck size={18} />, adminOnly: true }
  ];

  async function handleSubmitReport(e: FormEvent) {
    e.preventDefault();
    if (!snap || busy) return;
    const road = snap.roads.find((x) => x.id === repRoadId);
    const loc = road ? snap.locations.find((l) => l.id === road.locationId) : undefined;
    if (!road || !loc) return;
    setBusy(true);
    try {
      await floodService.submitFloodReport({
        user: snap.currentUser,
        road,
        location: loc,
        severity: repSeverity,
        note: repNote,
        photoLink: repPhotoLink
      });
      setRepNote('');
      setRepPhotoLink('');
      await reload();
      setFeedback({ type: 'success', text: `Flood hazard submitted for ${road.name}.` });
      navigate('/');
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Report failed.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell
      appName="FloodWatch Ghana"
      appShortMark="FW"
      subtitle="Community Flood & Road Hazard Tracker — Confidence Decays Over Time"
      roleLabel={snap.currentUser.displayName}
      dataModeLabel={snap.dataMode === 'firebase' ? 'Firebase Spark' : 'Local Demo Data'}
      bannerNotice="NOT AN EMERGENCY SERVICE: Call NADMO / National Emergency 112, Fire 192, Police 191, or Ambulance 193 immediately if life is at risk."
      navItems={navItems}
      isAdmin={isStaff}
      headerActions={
        <select
          aria-label="Switch demo role"
          className="gh-input"
          style={{ minHeight: '44px', width: 'auto', padding: '0.3rem 0.5rem' }}
          value={role}
          onChange={(e) => {
            setFeedback(null);
            setRole(e.target.value as FloodRole);
          }}
        >
          <option value="public_user">Public User</option>
          <option value="community_reporter">Community Reporter</option>
          <option value="verified_authority">Verified Authority (NADMO)</option>
          <option value="moderator">Moderator</option>
          <option value="administrator">Administrator</option>
        </select>
      }
    >
      {/* Prominent non-emergency disclaimer on main shell */}
      <div className="gh-alert gh-alert-warning" role="alert" style={{ marginBottom: '1rem' }}>
        <AlertTriangle size={16} aria-hidden="true" />{' '}
        <strong>This is not an emergency service.</strong> For active danger or rescue, call{' '}
        <a href="tel:112" style={{ fontWeight: 800 }}>112 (NADMO / Emergency)</a> or open{' '}
        <Link to="/emergency" style={{ fontWeight: 800 }}>Official Emergency Contacts</Link>.
      </div>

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
              <PageHeader title="Current Flood Hazards & Confidence" description="Fresh reports have high confidence; older reports decay automatically unless confirmed." />
              <div className="gh-grid gh-grid-3" style={{ marginBottom: '1rem' }}>
                <StatCard label="Fresh Reports (<=2h)" value={String(evaluated.filter((e) => e.freshness === 'FRESH').length)} tone="danger" />
                <StatCard label="Verified Alerts" value={String(snap.alerts.filter((a) => a.authorityConfirmed).length)} tone="warning" />
                <StatCard label="Receded / Clearing" value={String(evaluated.filter((e) => e.freshness === 'RECEDED').length)} tone="positive" />
              </div>
              {evaluated.length === 0 ? (
                <EmptyState title="No active flood reports" description="Roads currently clear in community reports." />
              ) : (
                evaluated.map((item) => (
                  <article key={item.report.id} className="gh-card" style={{ marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                      <strong>{item.report.roadName}</strong>
                      <span className={`gh-badge ${item.freshness === 'FRESH' ? 'gh-badge-red' : item.freshness === 'RECEDED' ? 'gh-badge-green' : 'gh-badge-amber'}`}>
                        {item.freshness} • {item.confidenceScore}% confidence
                      </span>
                    </div>
                    <p style={{ margin: '0.35rem 0' }}>
                      Severity: <strong>{SEVERITY_LABELS[item.report.severity]}</strong>
                      {item.report.aiConfidenceLabel === 'unverified' && (
                        <span className="gh-badge gh-badge-amber" style={{ marginLeft: '0.4rem' }}>AI/Image: unverified</span>
                      )}
                    </p>
                    <p className="gh-hint">{item.report.note} • {item.ageHours}h ago • {item.stillFloodedCount} still-flooded / {item.waterRecededCount} receded</p>
                    <Link className="gh-btn gh-btn-secondary" to={`/report/${item.report.id}`}>Details &amp; Confirm</Link>
                  </article>
                ))
              )}
            </section>
          }
        />

        <Route
          path="/report"
          element={
            <section>
              <PageHeader title="Report Flood Hazard" description="Community reports help neighbours; AI image severity suggestions stay labelled unverified." />
              {snap.currentUser.role === 'public_user' ? (
                <div className="gh-alert gh-alert-warning">Switch role to Community Reporter to submit a hazard.</div>
              ) : (
                <form className="gh-card" onSubmit={(e) => void handleSubmitReport(e)}>
                  <div className="gh-grid gh-grid-2">
                    <div>
                      <label className="gh-label" htmlFor="fw-road">Road / Crossing</label>
                      <select id="fw-road" className="gh-input" value={repRoadId} onChange={(e) => setRepRoadId(e.target.value)}>
                        {snap.roads.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="gh-label" htmlFor="fw-sev">Water Depth Severity</label>
                      <select id="fw-sev" className="gh-input" value={repSeverity} onChange={(e) => setRepSeverity(e.target.value as SeverityLevel)}>
                        {(Object.keys(SEVERITY_LABELS) as SeverityLevel[]).map((k) => (
                          <option key={k} value={k}>{SEVERITY_LABELS[k]}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <label className="gh-label" htmlFor="fw-note" style={{ marginTop: '0.6rem' }}>Situation Note</label>
                  <textarea id="fw-note" rows={3} className="gh-input" value={repNote} onChange={(e) => setRepNote(e.target.value)} required />
                  <label className="gh-label" htmlFor="fw-photo" style={{ marginTop: '0.6rem' }}>Optional https:// Photo Link</label>
                  <input id="fw-photo" className="gh-input" value={repPhotoLink} onChange={(e) => setRepPhotoLink(e.target.value)} placeholder="https://..." />
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.75rem' }}>
                    <button
                      type="button"
                      className="gh-btn gh-btn-secondary"
                      onClick={async () => {
                        const res = await imageSeverityAiService.assessPhotoLinkSeverity(repPhotoLink, repNote);
                        setAiPreviewNote(`${res.verificationLabel.toUpperCase()}: suggested ${res.suggestedSeverity} — ${res.disclaimer}`);
                      }}
                    >
                      Assess Photo Severity (Unverified)
                    </button>
                    <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>Submit Flood Report</button>
                  </div>
                  {aiPreviewNote && <p className="gh-alert gh-alert-warning" style={{ marginTop: '0.6rem', marginBottom: 0 }}>{aiPreviewNote}</p>}
                </form>
              )}
            </section>
          }
        />

        <Route
          path="/roads"
          element={
            <section>
              <PageHeader title="Road Passability Status" description="Distinguishes authority closures from fresh community impassable estimates and stale reports." />
              {snap.roads.map((road) => {
                const status = evaluateRoadPassability(road, evaluated, snap.officialUpdates);
                return (
                  <div key={road.id} className="gh-card" style={{ marginBottom: '0.6rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                    <span><strong>{road.name}</strong> ({road.corridorType.replace('_', ' ')})</span>
                    <span className={`gh-badge ${status === 'PASSABLE' ? 'gh-badge-green' : status === 'CAUTION' ? 'gh-badge-amber' : 'gh-badge-red'}`}>
                      {status.replace(/_/g, ' ')}
                    </span>
                  </div>
                );
              })}
            </section>
          }
        />

        <Route path="/report/:reportId" element={<ReportDetailView evaluated={evaluated} userUid={snap.currentUser.uid} onReload={() => void reload()} />} />

        <Route
          path="/alerts"
          element={
            <section>
              <PageHeader title="Nearby Alerts & Official Updates" description="Official NADMO advisories vs community reports." />
              {snap.alerts.map((a) => (
                <div key={a.id} className="gh-card" style={{ marginBottom: '0.6rem', borderLeft: a.authorityConfirmed ? '5px solid #0369a1' : '5px dashed #d97706' }}>
                  <strong>{a.title}</strong> ({a.locationName})
                  <p className="gh-hint">{a.issuedByLabel} • {formatAccraDateTime(a.issuedAt)}</p>
                </div>
              ))}
            </section>
          }
        />

        <Route
          path="/safe-routes"
          element={
            <section>
              <PageHeader title="Safe Route Guidance Placeholder (Spark Mode)" description="Live third-party map routing requires paid API billing and is deferred on the Spark free plan." />
              <div className="gh-card">
                <p>Use <Link to="/roads">Road Conditions</Link> to inspect flooded corridors (such as Odawna Underpass vs N1 Highway) before departing.</p>
              </div>
            </section>
          }
        />

        <Route
          path="/history"
          element={
            <section>
              <PageHeader title="Flood History" description="Recent & decayed reports sorted by timestamp." />
              {evaluated.map((e) => (
                <div key={e.report.id} className="gh-card" style={{ marginBottom: '0.5rem' }}>
                  <strong>{e.report.roadName}</strong> — {e.freshness} ({e.confidenceScore}%) • {formatAccraDateTime(e.report.reportedAt)}
                </div>
              ))}
            </section>
          }
        />

        <Route
          path="/emergency"
          element={
            <section>
              <PageHeader title="Verified Official Emergency Contacts (Ghana)" description="FloodWatch Ghana is NOT an emergency service — contact official responders directly." />
              {snap.emergencyContacts.map((c) => (
                <div key={c.id} className="gh-card" style={{ marginBottom: '0.6rem' }}>
                  <strong>{c.agency}</strong> <span className="gh-badge gh-badge-green">Verified Official</span>
                  <p style={{ margin: '0.35rem 0' }}>{c.scope}</p>
                  <a className="gh-btn gh-btn-primary" href={`tel:${c.shortNumber}`}>Call {c.shortNumber} (Alt: {c.altNumber})</a>
                </div>
              ))}
            </section>
          }
        />

        <Route
          path="/admin"
          element={
            !isStaff ? (
              <div className="gh-alert gh-alert-error">Restricted to moderators and administrators.</div>
            ) : (
              <section>
                <PageHeader title="Admin & Report Moderation" description="Severity corrections, report moderation and official updates." />
                {snap.reports.map((r) => (
                  <div key={r.id} className="gh-card" style={{ marginBottom: '0.6rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                    <span><strong>{r.roadName}</strong> ({r.severity}) • {r.moderationStatus}</span>
                    {r.moderationStatus === 'active' ? (
                      <button type="button" className="gh-btn gh-btn-secondary" onClick={() => setPendingHideReport(r)}>Hide Report</button>
                    ) : (
                      <button type="button" className="gh-btn gh-btn-secondary" onClick={async () => { await floodService.moderateReport(r.id, { moderationStatus: 'active' }); await reload(); }}>Restore</button>
                    )}
                  </div>
                ))}
              </section>
            )
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <ConfirmDialog
        open={pendingHideReport !== null}
        title="Hide Flood Report?"
        message="Hidden reports are removed from commuter lists while kept for audit."
        danger
        confirmLabel="Hide Report"
        onCancel={() => setPendingHideReport(null)}
        onConfirm={async () => {
          if (!pendingHideReport) return;
          await floodService.moderateReport(pendingHideReport.id, { moderationStatus: 'hidden' });
          setPendingHideReport(null);
          await reload();
        }}
      />
    </AppShell>
  );
}

function ReportDetailView({
  evaluated,
  userUid,
  onReload
}: {
  evaluated: EvaluatedFloodReport[];
  userUid: string;
  onReload: () => void;
}) {
  const { reportId } = useParams();
  const item = evaluated.find((e) => e.report.id === reportId);
  if (!item) return <EmptyState title="Report not found" description="Return to the flood hazard list." />;
  return (
    <section>
      <PageHeader title={item.report.roadName} description={`Confidence: ${item.confidenceScore}% (${item.freshness})`} />
      <div className="gh-card">
        <p>{item.report.note}</p>
        <p className="gh-hint">Severity: {SEVERITY_LABELS[item.report.severity]} • Still flooded: {item.stillFloodedCount} • Water receded: {item.waterRecededCount}</p>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="gh-btn gh-btn-primary" onClick={async () => { await floodService.addConfirmation(item.report.id, userUid, 'still_flooded', 'Confirmed still flooded'); onReload(); }}>
            Confirm Still Flooded
          </button>
          <button type="button" className="gh-btn gh-btn-secondary" onClick={async () => { await floodService.addConfirmation(item.report.id, userUid, 'water_receded', 'Water has receded'); onReload(); }}>
            Report Water Receded
          </button>
        </div>
      </div>
    </section>
  );
}

export default function App() {
  return (
    <Router>
      <FloodWorkspace />
    </Router>
  );
}
