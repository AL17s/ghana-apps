import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BrowserRouter, HashRouter,
  Link,
  Route,
  Routes,
  useNavigate,
  useParams,
} from 'react-router-dom';
import {
  AlertTriangle,
  Building,
  ClipboardList,
  Compass,
  FolderKanban,
  History,
  Home,
  LogIn,
  MapPin,
  PlusCircle,
  ShieldCheck,
  ThumbsUp,
} from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  AppShell,
  EmptyState,
  StatCard,
  formatGHS,
  tryParseGHSToPesewas,
} from '@ghana-apps/core';
import {
  canRoleChangeOfficialStatus,
  computeDerivedSupportCount,
} from './domain/civicWorkflow';
import { DEMO_CIVIC_USERS } from './data/seedData';
import {
  createCivicIssueReport,
  fetchCivicWorkspace,
  resetDemoCivicState,
  setDemoCivicUser,
  toggleSupportIssueVote,
  transitionOfficialIssueStatus,
  type CivicWorkspaceSnapshot,
} from './services/civicService';
import { getFirebaseBundle } from './services/firebaseClient';
import {
  isIssueAiEnabled,
  suggestCategoryFromDescription,
} from './services/issueClassifierService';
import type { OfficialIssueStatus } from './types';

const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter;

function StatusChip({ status }: { status: OfficialIssueStatus }) {
  const map: Record<OfficialIssueStatus, { bg: string; fg: string }> = {
    SUBMITTED: { bg: '#FEF3C7', fg: '#92400E' },
    UNDER_REVIEW: { bg: '#DBEAFE', fg: '#1E40AF' },
    ASSIGNED: { bg: '#E0E7FF', fg: '#3730A3' },
    IN_PROGRESS: { bg: '#FDE68A', fg: '#78350F' },
    RESOLVED: { bg: '#DCFCE7', fg: '#166534' },
    DUPLICATE: { bg: '#E2E8F0', fg: '#475569' },
  };
  const s = map[status];
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '3px 9px',
        borderRadius: 999,
        fontSize: '0.75rem',
        fontWeight: 700,
        background: s.bg,
        color: s.fg,
      }}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
}

function CivicPrivacyBanner() {
  return (
    <div
      role="note"
      style={{
        background: '#FFFBEB',
        border: '1px solid #D97706',
        borderRadius: 12,
        padding: '10px 14px',
        marginBottom: 14,
        fontSize: '0.84rem',
        color: '#78350F',
      }}
    >
      <strong>Privacy &amp; Spark Rules:</strong> Public pages show <strong>approximate area</strong>{' '}
      and road landmarks only — never reporter identity. Evidence uses external <code>https://</code>{' '}
      photo links (Firebase Storage disabled). Official status updates are restricted strictly to
      verified municipal officers and moderators.
    </div>
  );
}

function HomeScreen({ workspace }: { workspace: CivicWorkspaceSnapshot }) {
  const openCount = workspace.reports.filter(
    (r) => r.officialStatus !== 'RESOLVED' && r.officialStatus !== 'DUPLICATE',
  ).length;
  const resolvedCount = workspace.reports.filter((r) => r.officialStatus === 'RESOLVED').length;

  return (
    <div className="gh-stack">
      <CivicPrivacyBanner />
      <section className="gh-card" style={{ background: '#78350F', color: '#FFFFFF' }}>
        <h2 style={{ margin: 0 }}>Report &amp; Track Ghana Neighbourhood Infrastructure</h2>
        <p style={{ margin: '6px 0 12px', fontSize: '0.88rem', opacity: 0.9 }}>
          Potholes, broken streetlights, silted storm drains, overflowing skips, and GWCL pipe leaks.
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to="/report" className="gh-btn gh-btn-primary">
            + Report Civic Issue
          </Link>
          <Link to="/nearby" className="gh-btn gh-btn-secondary">
            Nearby Open Issues
          </Link>
        </div>
      </section>

      <div className="gh-grid-2">
        <StatCard
          label="Open Civic Issues"
          value={String(openCount)}
          hint="Across AMA, LaNMMA, KMA & TMA"
        />
        <StatCard
          label="Community Support Votes"
          value={String(workspace.supportVotes.length)}
          hint={`${resolvedCount} resolved to date`}
        />
      </div>

      <section className="gh-card">
        <h3 style={{ marginTop: 0 }}>Recent Public Infrastructure Reports</h3>
        <div className="gh-stack">
          {workspace.reports.map((r) => {
            const votes = computeDerivedSupportCount(r.id, workspace.supportVotes);
            return (
              <div
                key={r.id}
                style={{ border: '1px solid #E2E8F0', borderRadius: 12, padding: 14 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{r.title}</strong>
                  <StatusChip status={r.officialStatus} />
                </div>
                <div style={{ fontSize: '0.84rem', color: '#475569', marginTop: 4 }}>
                  Approximate Area: <strong>{r.approximateArea}</strong> ({r.assemblyCode}) •
                  Resident Identity Hidden
                </div>
                <div style={{ fontSize: '0.84rem', color: '#64748B', marginTop: 3 }}>
                  Landmark: {r.publicLandmark} • {votes} resident support vote(s)
                </div>
                <div style={{ marginTop: 8 }}>
                  <Link to={`/issue/${r.id}`} className="gh-btn gh-btn-secondary">
                    Open Details &amp; Status Timeline
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function ReportProblemScreen({
  workspace,
  onRefresh,
}: {
  workspace: CivicWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const navigate = useNavigate();
  const [categoryId, setCategoryId] = useState(workspace.categories[0]?.id ?? 'cat-pothole');
  const [locationId, setLocationId] = useState(workspace.locations[0]?.id ?? '');
  const [approximateArea, setApproximateArea] = useState('');
  const [publicLandmark, setPublicLandmark] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const loc = workspace.locations.find((l) => l.id === locationId) ?? workspace.locations[0];
    if (!loc) return;
    if (!title.trim() || !description.trim() || !approximateArea.trim() || !publicLandmark.trim()) {
      setError('Fill title, description, approximate area, and public road landmark.');
      return;
    }
    setSaving(true);
    try {
      const created = await createCivicIssueReport(workspace.currentUser, loc, {
        categoryId,
        approximateArea,
        publicLandmark,
        title,
        description,
        photoUrl,
      });
      await onRefresh();
      navigate(`/issue/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create issue.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="gh-stack">
      <CivicPrivacyBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Report Public Infrastructure Problem</h2>
        {error && <div className="gh-alert gh-alert-error">{error}</div>}
        <form onSubmit={handleSubmit} className="gh-stack">
          <div className="gh-grid-2">
            <label className="gh-field">
              <span>Issue Category</span>
              <select
                className="gh-input"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                {workspace.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="gh-field">
              <span>Assembly / District Corridor</span>
              <select
                className="gh-input"
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
              >
                {workspace.locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.assemblyCode} — {l.areaLabel}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="gh-field">
            <span>Issue Title</span>
            <input
              className="gh-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Burst GWCL water pipe flooding outer lane"
              required
            />
          </label>

          <label className="gh-field">
            <span>Detailed Observation</span>
            <textarea
              className="gh-input"
              rows={3}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (e.target.value.length > 15) {
                  setCategoryId(suggestCategoryFromDescription(e.target.value));
                }
              }}
              required
            />
            <span className="gh-hint">
              Keyword category helper ({isIssueAiEnabled() ? 'Fallback' : 'AI Off'}): human choice
              is authoritative.
            </span>
          </label>

          <div className="gh-grid-2">
            <label className="gh-field">
              <span>Approximate Neighbourhood (Shown Publicly — No House Number)</span>
              <input
                className="gh-input"
                value={approximateArea}
                onChange={(e) => setApproximateArea(e.target.value)}
                placeholder="e.g. Dansoman Keep Fit Junction"
                required
              />
            </label>
            <label className="gh-field">
              <span>Public Road Landmark</span>
              <input
                className="gh-input"
                value={publicLandmark}
                onChange={(e) => setPublicLandmark(e.target.value)}
                placeholder="e.g. 50m west of Keep Fit bus stop culvert"
                required
              />
            </label>
          </div>

          <label className="gh-field">
            <span>Optional External Photo Link (https:// only — Storage disabled)</span>
            <input
              className="gh-input"
              value={photoUrl}
              onChange={(e) => setPhotoUrl(e.target.value)}
              placeholder="https://..."
            />
          </label>

          <button type="submit" className="gh-btn gh-btn-primary" disabled={saving}>
            {saving ? 'Submitting Civic Report...' : 'Submit Report (Initial Status: SUBMITTED)'}
          </button>
        </form>
      </section>
    </div>
  );
}

function CategoriesScreen({ workspace }: { workspace: CivicWorkspaceSnapshot }) {
  return (
    <div className="gh-stack">
      <CivicPrivacyBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Infrastructure Categories &amp; Responsible Agencies</h2>
        <div className="gh-stack">
          {workspace.categories.map((c) => {
            const ag = workspace.agencies.find((a) => a.id === c.defaultAgencyId);
            return (
              <div
                key={c.id}
                style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: 12 }}
              >
                <strong>{c.name}</strong>
                <div style={{ fontSize: '0.85rem', color: '#475569', marginTop: 4 }}>
                  Default Routing: {ag?.name ?? c.defaultAgencyId} • Severity: {c.severityHint}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function LocationsScreen({ workspace }: { workspace: CivicWorkspaceSnapshot }) {
  return (
    <div className="gh-stack">
      <CivicPrivacyBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Participating Ghana MMDA Corridors</h2>
        <div className="gh-stack">
          {workspace.locations.map((l) => (
            <div key={l.id} style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: 12 }}>
              <strong>
                {l.assemblyName} ({l.assemblyCode})
              </strong>
              <div style={{ fontSize: '0.85rem', color: '#475569', marginTop: 4 }}>
                {l.city} — {l.areaLabel}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function NearbyReportsScreen({
  workspace,
  onRefresh,
}: {
  workspace: CivicWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const [assemblyFilter, setAssemblyFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | OfficialIssueStatus>('ALL');

  const filtered = useMemo(
    () =>
      workspace.reports.filter(
        (r) =>
          (assemblyFilter === 'ALL' || r.assemblyCode === assemblyFilter) &&
          (statusFilter === 'ALL' || r.officialStatus === statusFilter),
      ),
    [workspace.reports, assemblyFilter, statusFilter],
  );

  return (
    <div className="gh-stack">
      <CivicPrivacyBanner />
      <section className="gh-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <h2 style={{ margin: 0 }}>Nearby &amp; Assembly Issues</h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <select
              aria-label="Filter assembly"
              className="gh-input"
              style={{ width: 'auto' }}
              value={assemblyFilter}
              onChange={(e) => setAssemblyFilter(e.target.value)}
            >
              <option value="ALL">All Assemblies</option>
              <option value="AMA">AMA (Accra)</option>
              <option value="LaNMMA">LaNMMA (Madina)</option>
              <option value="KMA">KMA (Kumasi)</option>
              <option value="TMA">TMA (Tema)</option>
            </select>
            <select
              aria-label="Filter official status"
              className="gh-input"
              style={{ width: 'auto' }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | OfficialIssueStatus)}
            >
              <option value="ALL">All Statuses</option>
              <option value="SUBMITTED">SUBMITTED</option>
              <option value="ASSIGNED">ASSIGNED</option>
              <option value="IN_PROGRESS">IN_PROGRESS</option>
              <option value="RESOLVED">RESOLVED</option>
            </select>
          </div>
        </div>

        <div className="gh-stack" style={{ marginTop: 12 }}>
          {filtered.map((r) => {
            const votes = computeDerivedSupportCount(r.id, workspace.supportVotes);
            const supported = workspace.supportVotes.some(
              (v) => v.reportId === r.id && v.uid === workspace.currentUser.uid,
            );
            return (
              <div
                key={r.id}
                style={{ border: '1px solid #E2E8F0', borderRadius: 12, padding: 14 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{r.title}</strong>
                  <StatusChip status={r.officialStatus} />
                </div>
                <div style={{ fontSize: '0.85rem', color: '#475569', marginTop: 4 }}>
                  Approximate Location: {r.approximateArea} — {r.publicLandmark}
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                  <button
                    type="button"
                    className={`gh-btn ${supported ? 'gh-btn-primary' : 'gh-btn-secondary'}`}
                    onClick={async () => {
                      await toggleSupportIssueVote(workspace.currentUser, r.id);
                      await onRefresh();
                    }}
                  >
                    <ThumbsUp size={16} /> {supported ? 'Supported' : 'Support'} ({votes})
                  </button>
                  <Link to={`/issue/${r.id}`} className="gh-btn gh-btn-secondary">
                    Timeline
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function ReportDetailsScreen({
  workspace,
  onRefresh,
}: {
  workspace: CivicWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const { id } = useParams<{ id: string }>();
  const report = workspace.reports.find((r) => r.id === id) ?? workspace.reports[0];
  if (!report) return <EmptyState title="Issue Not Found" description="Return to Nearby." />;

  const votes = computeDerivedSupportCount(report.id, workspace.supportVotes);
  const photos = workspace.photoLinks.filter((p) => p.reportId === report.id);
  const updates = workspace.statusUpdates
    .filter((u) => u.reportId === report.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const agency = workspace.agencies.find((a) => a.id === report.assignedAgencyId);

  return (
    <div className="gh-stack">
      <CivicPrivacyBanner />
      <section className="gh-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
          <h2 style={{ margin: 0 }}>{report.title}</h2>
          <StatusChip status={report.officialStatus} />
        </div>
        <div style={{ fontSize: '0.86rem', color: '#475569', marginTop: 6 }}>
          Approximate Public Location: <strong>{report.approximateArea}</strong> ({report.assemblyCode})
          • Landmark: {report.publicLandmark}
        </div>
        <p style={{ margin: '10px 0' }}>{report.description}</p>
        <div style={{ fontSize: '0.85rem', color: '#334155' }}>
          Assigned Agency: <strong>{agency?.name ?? 'Pending Municipal Assignment'}</strong>
          {report.estimatedRepairCostPesewas > 0
            ? ` • Est. Municipal Works Budget: ${formatGHS(report.estimatedRepairCostPesewas)}`
            : ''}
        </div>
        {photos.map((ph) => (
          <div key={ph.id} style={{ marginTop: 8, fontSize: '0.85rem' }}>
            External Photo Link:{' '}
            <a href={ph.photoUrl} target="_blank" rel="noreferrer">
              {ph.photoUrl}
            </a>
          </div>
        ))}
        <div style={{ marginTop: 12 }}>
          <button
            type="button"
            className="gh-btn gh-btn-primary"
            onClick={async () => {
              await toggleSupportIssueVote(workspace.currentUser, report.id);
              await onRefresh();
            }}
          >
            <ThumbsUp size={16} /> Community Support Votes: {votes}
          </button>
        </div>
      </section>

      <section className="gh-card">
        <h3 style={{ marginTop: 0 }}>Official Municipal &amp; Moderator Status Timeline</h3>
        {updates.length === 0 ? (
          <p className="gh-hint">
            Awaiting initial review by municipal engineering desk. Residents cannot self-edit
            official statuses.
          </p>
        ) : (
          <div className="gh-stack">
            {updates.map((u) => (
              <div
                key={u.id}
                style={{ borderLeft: '4px solid #D97706', paddingLeft: 12, paddingBottom: 6 }}
              >
                <strong>
                  {u.previousStatus} → {u.nextStatus}
                </strong>{' '}
                <span className="gh-hint">by {u.actorRoleTitle}</span>
                <div style={{ fontSize: '0.88rem', marginTop: 3 }}>{u.publicNote}</div>
                <div className="gh-hint">{u.createdAt}</div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function SupportPrioritiesScreen({
  workspace,
  onRefresh,
}: {
  workspace: CivicWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const ranked = [...workspace.reports].sort(
    (a, b) =>
      computeDerivedSupportCount(b.id, workspace.supportVotes) -
      computeDerivedSupportCount(a.id, workspace.supportVotes),
  );
  return (
    <div className="gh-stack">
      <CivicPrivacyBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Support Existing Open Issues (Prevent Duplicate Reports)</h2>
        <div className="gh-stack">
          {ranked.map((r) => (
            <div key={r.id} style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: 12 }}>
              <strong>{r.title}</strong> ({r.approximateArea})
              <div style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className="gh-btn gh-btn-primary"
                  onClick={async () => {
                    await toggleSupportIssueVote(workspace.currentUser, r.id);
                    await onRefresh();
                  }}
                >
                  Upvote Priority ({computeDerivedSupportCount(r.id, workspace.supportVotes)})
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function MyReportsScreen({ workspace }: { workspace: CivicWorkspaceSnapshot }) {
  const mine = workspace.reports.filter((r) => r.reporterUid === workspace.currentUser.uid);
  return (
    <div className="gh-stack">
      <CivicPrivacyBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>My Submitted Reports ({mine.length})</h2>
        {mine.length === 0 ? (
          <EmptyState
            title="You Have Not Submitted Any Issues Yet"
            description="Open Report Problem to log a road, drainage, or lighting hazard."
          />
        ) : (
          <div className="gh-stack">
            {mine.map((r) => (
              <div
                key={r.id}
                style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: 12 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <Link to={`/issue/${r.id}`}>
                    <strong>{r.title}</strong>
                  </Link>
                  <StatusChip status={r.officialStatus} />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function StatusTimelineFeedScreen({ workspace }: { workspace: CivicWorkspaceSnapshot }) {
  return (
    <div className="gh-stack">
      <CivicPrivacyBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Public Official Status Timeline</h2>
        <div className="gh-stack">
          {workspace.statusUpdates.map((u) => {
            const rep = workspace.reports.find((r) => r.id === u.reportId);
            return (
              <div
                key={u.id}
                style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: 12 }}
              >
                <strong>{rep?.title ?? u.reportId}</strong>: {u.previousStatus} → {u.nextStatus}
                <div style={{ fontSize: '0.86rem', color: '#475569', marginTop: 4 }}>
                  {u.publicNote} ({u.actorRoleTitle})
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function MunicipalDashboardScreen({
  workspace,
  onRefresh,
}: {
  workspace: CivicWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const canManage = canRoleChangeOfficialStatus(workspace.currentUser.role);
  const [reportId, setReportId] = useState(workspace.reports[0]?.id ?? '');
  const [nextStatus, setNextStatus] = useState<OfficialIssueStatus>('IN_PROGRESS');
  const [agencyId, setAgencyId] = useState(workspace.agencies[0]?.id ?? '');
  const [budgetGhs, setBudgetGhs] = useState('0');
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!canManage) {
    return (
      <div className="gh-stack">
        <CivicPrivacyBanner />
        <EmptyState
          title="Municipal Officer / Moderator Access Only"
          description="Enforced in both UI and Firestore rules: residents cannot modify official statuses. Switch to Ing. Abena Tetteh (AMA Urban Roads) in Auth/Demo."
        />
      </div>
    );
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setError(null);
    const target = workspace.reports.find((r) => r.id === reportId);
    if (!target || !note.trim()) {
      setError('Select an issue and write a clear public resolution/dispatch note.');
      return;
    }
    const costPesewas = tryParseGHSToPesewas(budgetGhs) ?? 0;
    try {
      await transitionOfficialIssueStatus(workspace.currentUser, target, {
        nextStatus,
        assignedAgencyId: agencyId,
        publicNote: note,
        estimatedRepairCostPesewas: costPesewas,
      });
      setNote('');
      setMsg('Official status updated and recorded in public timeline.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status transition rejected.');
    }
  };

  return (
    <div className="gh-stack">
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Municipal Engineering &amp; Dispatch Console</h2>
        {error && <div className="gh-alert gh-alert-error">{error}</div>}
        {msg && <div className="gh-alert gh-alert-success">{msg}</div>}
        <form onSubmit={handleUpdate} className="gh-stack">
          <label className="gh-field">
            <span>Select Issue</span>
            <select
              className="gh-input"
              value={reportId}
              onChange={(e) => setReportId(e.target.value)}
            >
              {workspace.reports.map((r) => (
                <option key={r.id} value={r.id}>
                  [{r.officialStatus}] {r.title} ({r.assemblyCode})
                </option>
              ))}
            </select>
          </label>
          <div className="gh-grid-2">
            <label className="gh-field">
              <span>Next Official Status</span>
              <select
                className="gh-input"
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as OfficialIssueStatus)}
              >
                <option value="UNDER_REVIEW">UNDER_REVIEW</option>
                <option value="ASSIGNED">ASSIGNED</option>
                <option value="IN_PROGRESS">IN_PROGRESS</option>
                <option value="RESOLVED">RESOLVED</option>
                <option value="DUPLICATE">DUPLICATE</option>
              </select>
            </label>
            <label className="gh-field">
              <span>Assigned Public Agency</span>
              <select
                className="gh-input"
                value={agencyId}
                onChange={(e) => setAgencyId(e.target.value)}
              >
                {workspace.agencies.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="gh-field">
            <span>Optional Works Estimate (GHS)</span>
            <input
              className="gh-input"
              inputMode="decimal"
              value={budgetGhs}
              onChange={(e) => setBudgetGhs(e.target.value)}
            />
          </label>
          <label className="gh-field">
            <span>Public Status / Resolution Note</span>
            <textarea
              className="gh-input"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Patching asphalt crew dispatched from AMA Kaneshie depot."
              required
            />
          </label>
          <button type="submit" className="gh-btn gh-btn-primary">
            Publish Official Status Transition
          </button>
        </form>
      </section>
    </div>
  );
}

function AdminScreen({ workspace }: { workspace: CivicWorkspaceSnapshot }) {
  if (!canRoleChangeOfficialStatus(workspace.currentUser.role)) {
    return (
      <EmptyState
        title="Admin / Moderator Access Required"
        description="Residents cannot read moderation logs."
      />
    );
  }
  return (
    <div className="gh-stack">
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Civic Governance &amp; Moderation Audit Log</h2>
        {workspace.moderationActions.map((m) => (
          <div key={m.id} style={{ padding: '6px 0', fontSize: '0.86rem' }}>
            <strong>{m.action}</strong> on <code>{m.targetId}</code> — {m.reason} ({m.createdAt})
          </div>
        ))}
      </section>
    </div>
  );
}

function AuthAndRoleScreen({
  workspace,
  onRefresh,
}: {
  workspace: CivicWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const bundle = getFirebaseBundle();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  return (
    <div className="gh-stack">
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Demo Role Switcher (Resident, Municipal Officer &amp; Admin)</h2>
        <div className="gh-stack">
          {Object.values(DEMO_CIVIC_USERS).map((u) => {
            const active = workspace.currentUser.uid === u.uid;
            return (
              <button
                key={u.uid}
                type="button"
                className={`gh-btn ${active ? 'gh-btn-primary' : 'gh-btn-secondary'}`}
                onClick={async () => {
                  setDemoCivicUser(u.uid);
                  await onRefresh();
                }}
              >
                {u.displayName} ({u.role}) {active ? '— ACTIVE' : ''}
              </button>
            );
          })}
          <button
            type="button"
            className="gh-btn gh-btn-secondary"
            onClick={async () => {
              resetDemoCivicState();
              await onRefresh();
            }}
          >
            Reset Demo Seed Data
          </button>
        </div>
      </section>

      <section className="gh-card">
        <h3 style={{ marginTop: 0 }}>Firebase Spark Email Sign-In</h3>
        <form
          className="gh-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!bundle.auth) return;
            try {
              await signInWithEmailAndPassword(bundle.auth, email, password);
            } catch {
              await createUserWithEmailAndPassword(bundle.auth, email, password);
            }
            await onRefresh();
          }}
        >
          <label className="gh-field">
            <span>Email</span>
            <input
              className="gh-input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label className="gh-field">
            <span>Password</span>
            <input
              className="gh-input"
              type="password"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" className="gh-btn gh-btn-primary">
              Sign In / Register
            </button>
            {bundle.auth?.currentUser && (
              <button
                type="button"
                className="gh-btn gh-btn-secondary"
                onClick={async () => {
                  if (bundle.auth) await signOut(bundle.auth);
                  await onRefresh();
                }}
              >
                Sign Out
              </button>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}

export function App() {
  const [authUid, setAuthUid] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<CivicWorkspaceSnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const snap = await fetchCivicWorkspace(authUid);
    setWorkspace(snap);
    setLoading(false);
  }, [authUid]);

  useEffect(() => {
    const bundle = getFirebaseBundle();
    if (!bundle.auth) {
      void refresh();
      return;
    }
    return onAuthStateChanged(bundle.auth, (u) => setAuthUid(u?.uid ?? null));
  }, [refresh]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const navItems = [
    { to: '/', label: 'Home', icon: <Home size={18} />, primaryMobile: true },
    { to: '/report', label: 'Report Issue', shortLabel: 'Report', icon: <PlusCircle size={18} />, primaryMobile: true },
    { to: '/nearby', label: 'Nearby Open', shortLabel: 'Nearby', icon: <Compass size={18} />, primaryMobile: true },
    { to: '/timeline', label: 'Status Timeline', shortLabel: 'Timeline', icon: <History size={18} />, primaryMobile: true },
    { to: '/support', label: 'Support Priorities', icon: <ThumbsUp size={18} /> },
    { to: '/my-reports', label: 'My Reports', icon: <ClipboardList size={18} /> },
    { to: '/categories', label: 'Categories', icon: <FolderKanban size={18} /> },
    { to: '/locations', label: 'MMDA Locations', icon: <MapPin size={18} /> },
    { to: '/municipal', label: 'Municipal Desk', icon: <Building size={18} /> },
    { to: '/admin', label: 'Admin Audit', icon: <ShieldCheck size={18} />, adminOnly: true },
    { to: '/auth', label: 'Auth / Demo Role', icon: <LogIn size={18} /> },
  ];

  const isOfficial = workspace
    ? canRoleChangeOfficialStatus(workspace.currentUser.role)
    : false;

  return (
    <Router>
      <AppShell
        appName="FixMyArea Ghana"
        appShortMark="FM"
        subtitle="Civic Infrastructure Reporting & Official MMDA Status Timelines"
        roleLabel={workspace?.currentUser.role ?? 'loading'}
        dataModeLabel={workspace?.isLiveFirebase ? 'Firebase Spark' : 'Demo Seed'}
        navItems={navItems}
        isAdmin={isOfficial}
      >
        {loading || !workspace ? (
          <div className="gh-card">
            <AlertTriangle size={18} /> Loading FixMyArea Ghana civic reports...
          </div>
        ) : (
          <Routes>
            <Route path="/" element={<HomeScreen workspace={workspace} />} />
            <Route
              path="/report"
              element={<ReportProblemScreen workspace={workspace} onRefresh={refresh} />}
            />
            <Route path="/categories" element={<CategoriesScreen workspace={workspace} />} />
            <Route path="/locations" element={<LocationsScreen workspace={workspace} />} />
            <Route
              path="/nearby"
              element={<NearbyReportsScreen workspace={workspace} onRefresh={refresh} />}
            />
            <Route
              path="/issue/:id"
              element={<ReportDetailsScreen workspace={workspace} onRefresh={refresh} />}
            />
            <Route
              path="/support"
              element={<SupportPrioritiesScreen workspace={workspace} onRefresh={refresh} />}
            />
            <Route path="/my-reports" element={<MyReportsScreen workspace={workspace} />} />
            <Route path="/timeline" element={<StatusTimelineFeedScreen workspace={workspace} />} />
            <Route
              path="/municipal"
              element={<MunicipalDashboardScreen workspace={workspace} onRefresh={refresh} />}
            />
            <Route path="/admin" element={<AdminScreen workspace={workspace} />} />
            <Route
              path="/auth"
              element={<AuthAndRoleScreen workspace={workspace} onRefresh={refresh} />}
            />
          </Routes>
        )}
      </AppShell>
    </Router>
  );
}
export default App;
