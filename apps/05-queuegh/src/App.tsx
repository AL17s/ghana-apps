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
  Activity,
  BarChart3,
  Bell,
  Building2,
  CheckCircle2,
  Clock,
  Heart,
  LogIn,
  Search,
  Send,
  ShieldAlert,
} from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { AppShell, EmptyState, StatCard, formatGHS } from '@ghana-apps/core';
import {
  COOLDOWN_MINUTES,
  computeWeightedQueueEstimate,
  getRemainingCooldownMinutes,
} from './domain/queueWeighting';
import { DEMO_QUEUE_USERS } from './data/seedData';
import { getFirebaseBundle } from './services/firebaseClient';
import {
  fetchQueueWorkspace,
  moderateQueueReport,
  publishOfficialInstitutionUpdate,
  resetDemoQueueState,
  setDemoQueueUser,
  submitCommunityQueueReport,
  toggleFavouriteFacility,
  type QueueWorkspaceSnapshot,
} from './services/queueService';
import type {
  InstitutionCategory,
  OfficialBannerStatus,
  QueueConfidence,
  QueueLevel,
} from './types';

const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter;

function Pill({
  tone,
  children,
}: {
  tone: 'green' | 'amber' | 'red' | 'blue' | 'slate';
  children: React.ReactNode;
}) {
  const map: Record<string, { bg: string; fg: string }> = {
    green: { bg: '#DCFCE7', fg: '#166534' },
    amber: { bg: '#FEF3C7', fg: '#92400E' },
    red: { bg: '#FEE2E2', fg: '#991B1B' },
    blue: { bg: '#DBEAFE', fg: '#1E40AF' },
    slate: { bg: '#E2E8F0', fg: '#334155' },
  };
  const c = map[tone] ?? map.slate;
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '3px 9px',
        borderRadius: 999,
        fontSize: '0.74rem',
        fontWeight: 700,
        background: c.bg,
        color: c.fg,
      }}
    >
      {children}
    </span>
  );
}

function UnofficialBanner() {
  return (
    <div
      role="note"
      style={{
        background: '#FFFBEB',
        border: '1px solid #F59E0B',
        borderRadius: 12,
        padding: '10px 14px',
        marginBottom: 14,
        fontSize: '0.85rem',
        color: '#78350F',
      }}
    >
      <strong>UNOFFICIAL COMMUNITY REPORTS:</strong> Crowd waiting-time estimates are submitted by
      citizens using a 45-minute half-life recency decay formula and are <strong>not</strong>{' '}
      official hospital, bank, or government agency waiting times. Verified staff announcements are
      separately labelled <strong>OFFICIAL INSTITUTION UPDATE</strong>.
    </div>
  );
}

function confidenceTone(conf: QueueConfidence): 'green' | 'amber' | 'red' | 'slate' {
  if (conf === 'HIGH') return 'green';
  if (conf === 'MEDIUM') return 'amber';
  if (conf === 'CONFLICTING') return 'red';
  return 'slate';
}

function levelTone(level: QueueLevel | null): 'green' | 'amber' | 'red' | 'slate' {
  if (level === 'LIGHT') return 'green';
  if (level === 'MODERATE') return 'amber';
  if (level === 'BUSY' || level === 'VERY_LONG') return 'red';
  return 'slate';
}

function NearbySearchScreen({ workspace }: { workspace: QueueWorkspaceSnapshot }) {
  const [search, setSearch] = useState('');
  const [city, setCity] = useState('ALL');
  const [category, setCategory] = useState<'ALL' | InstitutionCategory>('ALL');
  const nowMs = Date.now();

  const matches = useMemo(() => {
    return workspace.locations.filter((loc) => {
      if (city !== 'ALL' && loc.city !== city) return false;
      if (category !== 'ALL' && loc.category !== category) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        loc.branchName.toLowerCase().includes(q) ||
        loc.institutionName.toLowerCase().includes(q) ||
        loc.neighbourhood.toLowerCase().includes(q)
      );
    });
  }, [workspace.locations, city, category, search]);

  return (
    <div className="gh-stack">
      <UnofficialBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Find Ghana Service Centre Queue Conditions</h2>
        <div className="gh-grid-2">
          <label className="gh-field">
            <span>Search Hospital, Bank, DVLA, NIA or Branch</span>
            <input
              className="gh-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="e.g. Korle Bu, DVLA 37, GCB Kejetia..."
            />
          </label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <label className="gh-field" style={{ flex: 1 }}>
              <span>City</span>
              <select
                className="gh-input"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              >
                <option value="ALL">All Cities</option>
                <option value="Accra">Accra</option>
                <option value="Kumasi">Kumasi</option>
                <option value="Tema">Tema</option>
              </select>
            </label>
            <label className="gh-field" style={{ flex: 1 }}>
              <span>Sector</span>
              <select
                className="gh-input"
                value={category}
                onChange={(e) => setCategory(e.target.value as 'ALL' | InstitutionCategory)}
              >
                <option value="ALL">All Sectors</option>
                <option value="HOSPITAL">Hospitals / NHIS</option>
                <option value="GOVERNMENT">Passport / DVLA / NIA</option>
                <option value="BANK">Banks</option>
                <option value="UTILITY">ECG / Utilities</option>
              </select>
            </label>
          </div>
        </div>
      </section>

      {matches.length === 0 ? (
        <EmptyState
          title="No Matching Service Centres"
          description="Clear search filters or open the full Facility Directory."
          action={
            <Link to="/directory" className="gh-btn gh-btn-primary">
              Browse Full Directory
            </Link>
          }
        />
      ) : (
        <div className="gh-stack">
          {matches.map((loc) => {
            const est = computeWeightedQueueEstimate(loc.id, workspace.reports, nowMs);
            const official = workspace.officialUpdates.find((u) => u.locationId === loc.id);
            return (
              <div key={loc.id} className="gh-card" style={{ marginBottom: 0 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <strong>{loc.branchName}</strong>
                    <div style={{ fontSize: '0.84rem', color: '#475569' }}>
                      {loc.neighbourhood}, {loc.city} • {loc.openingHours}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <Pill tone="amber">UNOFFICIAL COMMUNITY</Pill>
                    <Pill tone={confidenceTone(est.confidence)}>Confidence: {est.confidence}</Pill>
                  </div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                    gap: 10,
                    marginTop: 12,
                    fontSize: '0.88rem',
                  }}
                >
                  <div>
                    <span style={{ color: '#64748B' }}>Est. Wait:</span>{' '}
                    <strong>
                      {est.estimatedWaitMinutes !== null
                        ? `~${est.estimatedWaitMinutes} mins`
                        : 'Stale / No recent reports'}
                    </strong>
                  </div>
                  <div>
                    <span style={{ color: '#64748B' }}>Queue Level:</span>{' '}
                    <Pill tone={levelTone(est.derivedQueueLevel)}>
                      {est.derivedQueueLevel ?? 'STALE (>3h)'}
                    </Pill>
                  </div>
                  <div>
                    <span style={{ color: '#64748B' }}>Reports (3h):</span>{' '}
                    <strong>
                      {est.activeReportCount} report(s)
                      {est.freshestReportAgeMinutes !== null
                        ? ` • ${est.freshestReportAgeMinutes}m ago`
                        : ''}
                    </strong>
                  </div>
                </div>

                {official && (
                  <div
                    style={{
                      marginTop: 10,
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: '#EFF6FF',
                      border: '1px solid #93C5FD',
                      fontSize: '0.83rem',
                      color: '#1E3A8A',
                    }}
                  >
                    <strong>OFFICIAL INSTITUTION UPDATE ({official.statusBanner}):</strong>{' '}
                    {official.message}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                  <Link to={`/facility/${loc.id}`} className="gh-btn gh-btn-primary">
                    View Details &amp; Reports
                  </Link>
                  <Link to={`/report?loc=${loc.id}`} className="gh-btn gh-btn-secondary">
                    Two-Tap Report
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DirectoryScreen({ workspace }: { workspace: QueueWorkspaceSnapshot }) {
  return (
    <div className="gh-stack">
      <UnofficialBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Ghana Service Centre Directory ({workspace.locations.length})</h2>
        <div className="gh-stack">
          {workspace.locations.map((loc) => {
            const inst = workspace.institutions.find((i) => i.id === loc.institutionId);
            return (
              <div
                key={loc.id}
                style={{ border: '1px solid #E2E8F0', borderRadius: 12, padding: 14 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{loc.branchName}</strong>
                  <Pill tone={inst?.isVerified ? 'blue' : 'slate'}>
                    {inst?.isVerified ? 'Verified Facility' : 'Community Listed'}
                  </Pill>
                </div>
                <div style={{ fontSize: '0.85rem', color: '#475569', marginTop: 4 }}>
                  {loc.institutionName} • {loc.neighbourhood}, {loc.city}
                </div>
                <div style={{ fontSize: '0.83rem', color: '#64748B', marginTop: 4 }}>
                  Landmark: {loc.landmarkDirections}
                  {inst && inst.standardFeeNotePesewas > 0
                    ? ` • Indicative Statutory Fee Ref: ${formatGHS(inst.standardFeeNotePesewas)}`
                    : ''}
                </div>
                <div style={{ marginTop: 10 }}>
                  <Link to={`/facility/${loc.id}`} className="gh-btn gh-btn-primary">
                    Open Queue Details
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

function FacilityDetailsScreen({
  workspace,
  onRefresh,
}: {
  workspace: QueueWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const { id } = useParams<{ id: string }>();
  const location = workspace.locations.find((l) => l.id === id) ?? workspace.locations[0];
  if (!location) {
    return <EmptyState title="Facility Not Found" description="Return to directory." />;
  }

  const nowMs = Date.now();
  const est = computeWeightedQueueEstimate(location.id, workspace.reports, nowMs);
  const facReports = workspace.reports
    .filter((r) => r.locationId === location.id && r.moderationStatus !== 'ARCHIVED')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const officialUpdates = workspace.officialUpdates.filter((u) => u.locationId === location.id);
  const isFav = workspace.favourites.some((f) => f.locationId === location.id);

  return (
    <div className="gh-stack">
      <UnofficialBanner />
      <section className="gh-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h2 style={{ margin: 0 }}>{location.branchName}</h2>
            <div style={{ fontSize: '0.86rem', color: '#475569', marginTop: 4 }}>
              {location.neighbourhood}, {location.city} • {location.landmarkDirections}
            </div>
          </div>
          <button
            type="button"
            className="gh-btn gh-btn-secondary"
            onClick={async () => {
              await toggleFavouriteFacility(workspace.currentUser, location.id);
              await onRefresh();
            }}
          >
            <Heart size={16} /> {isFav ? 'Saved in Favourites' : 'Save Favourite'}
          </button>
        </div>

        <div className="gh-grid-2" style={{ marginTop: 14 }}>
          <StatCard
            label="UNOFFICIAL Weighted Wait Estimate"
            value={
              est.estimatedWaitMinutes !== null
                ? `~${est.estimatedWaitMinutes} mins`
                : 'Stale (>180m)'
            }
            hint={
              est.freshestReportAgeMinutes !== null
                ? `Freshest report ${est.freshestReportAgeMinutes} min(s) ago`
                : 'Submit a fresh report on arrival'
            }
          />
          <StatCard
            label="Supporting Reports & Confidence"
            value={`${est.activeReportCount} active • ${est.confidence}`}
            hint={`Effective recency weight sum: ${est.effectiveWeightSum}`}
          />
        </div>

        {est.confidence === 'CONFLICTING' && (
          <div className="gh-alert gh-alert-warning" style={{ marginTop: 12 }}>
            <strong>Conflicting Recent Crowd Reports Detected:</strong> Observed waits in the past
            60 minutes differ by {est.recentSpreadMinutes} minutes across desks. Both reports remain
            visible below so you can inspect desk-specific differences.
          </div>
        )}

        <div style={{ marginTop: 12 }}>
          <Link to={`/report?loc=${location.id}`} className="gh-btn gh-btn-primary">
            Submit Queue Observation for This Branch
          </Link>
        </div>
      </section>

      <section className="gh-card">
        <h3 style={{ marginTop: 0 }}>Official Institution Updates ({officialUpdates.length})</h3>
        {officialUpdates.length === 0 ? (
          <p className="gh-hint">
            No official announcement posted by verified staff today. Relying on unofficial community
            observations below.
          </p>
        ) : (
          <div className="gh-stack">
            {officialUpdates.map((u) => (
              <div
                key={u.id}
                style={{
                  border: '1px solid #93C5FD',
                  background: '#EFF6FF',
                  borderRadius: 10,
                  padding: 12,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>OFFICIAL INSTITUTION UPDATE — {u.statusBanner}</strong>
                  <Pill tone="blue">{u.authorTitle}</Pill>
                </div>
                <p style={{ margin: '6px 0 0', fontSize: '0.88rem' }}>{u.message}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="gh-card">
        <h3 style={{ marginTop: 0 }}>Recent Unofficial Community Reports ({facReports.length})</h3>
        {facReports.length === 0 ? (
          <EmptyState
            title="No Community Reports Yet"
            description="Be the first visitor at this branch to share queue conditions."
          />
        ) : (
          <div className="gh-stack">
            {facReports.map((r) => {
              const ageMin = Math.max(0, Math.round((nowMs - Date.parse(r.createdAt)) / 60_000));
              const isStale = ageMin > 180;
              return (
                <div
                  key={r.id}
                  style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: 12 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <strong>
                      {r.serviceDesk} — ~{r.observedWaitMinutes} mins ({r.queueLevel})
                    </strong>
                    <Pill tone={isStale ? 'slate' : 'amber'}>
                      {isStale ? `STALE (${ageMin}m ago)` : `UNOFFICIAL • ${ageMin}m ago`}
                    </Pill>
                  </div>
                  <div style={{ fontSize: '0.84rem', color: '#475569', marginTop: 4 }}>
                    Reporter: {r.reporterHandle} • ~{r.peopleAheadEstimate} people ahead
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function CurrentStatusBoardScreen({ workspace }: { workspace: QueueWorkspaceSnapshot }) {
  const nowMs = Date.now();
  const rows = workspace.locations.map((loc) => ({
    loc,
    est: computeWeightedQueueEstimate(loc.id, workspace.reports, nowMs),
  }));

  return (
    <div className="gh-stack">
      <UnofficialBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Live Unofficial Queue Status Board</h2>
        <div className="gh-stack">
          {rows.map(({ loc, est }) => (
            <div
              key={loc.id}
              style={{
                border: '1px solid #E2E8F0',
                borderRadius: 10,
                padding: 12,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <div>
                <strong>{loc.branchName}</strong>
                <div style={{ fontSize: '0.83rem', color: '#64748B' }}>
                  {loc.city} • {est.activeReportCount} active unofficial report(s)
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <Pill tone={levelTone(est.derivedQueueLevel)}>
                  {est.estimatedWaitMinutes !== null
                    ? `${est.derivedQueueLevel} (~${est.estimatedWaitMinutes}m)`
                    : 'STALE'}
                </Pill>
                <Link to={`/facility/${loc.id}`} className="gh-btn gh-btn-secondary">
                  Inspect
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function SubmitReportScreen({
  workspace,
  onRefresh,
}: {
  workspace: QueueWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const navigate = useNavigate();
  const [locationId, setLocationId] = useState(workspace.locations[0]?.id ?? '');
  const [queueLevel, setQueueLevel] = useState<QueueLevel>('MODERATE');
  const [waitMinutes, setWaitMinutes] = useState('30');
  const [peopleAhead, setPeopleAhead] = useState('12');
  const [serviceDesk, setServiceDesk] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedLocation =
    workspace.locations.find((l) => l.id === locationId) ?? workspace.locations[0];

  const cooldownRem = selectedLocation
    ? getRemainingCooldownMinutes(
        workspace.reports,
        workspace.currentUser.uid,
        selectedLocation.id,
        Date.now(),
      )
    : 0;

  const quickPresets: { level: QueueLevel; label: string; defaultMins: string }[] = [
    { level: 'LIGHT', label: 'Light (<20m)', defaultMins: '15' },
    { level: 'MODERATE', label: 'Moderate (~35m)', defaultMins: '35' },
    { level: 'BUSY', label: 'Busy (~70m)', defaultMins: '70' },
    { level: 'VERY_LONG', label: 'Very Long (120m+)', defaultMins: '125' },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLocation) return;
    setError(null);
    setSaving(true);
    try {
      await submitCommunityQueueReport(
        workspace.currentUser,
        selectedLocation,
        workspace.reports,
        {
          queueLevel,
          observedWaitMinutes: Number(waitMinutes),
          peopleAheadEstimate: Number(peopleAhead),
          serviceDesk: serviceDesk || selectedLocation.serviceDesks[0] || 'Main Queue',
        },
      );
      await onRefresh();
      navigate(`/facility/${selectedLocation.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit report.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="gh-stack">
      <UnofficialBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Two-Tap Unofficial Queue Report</h2>
        <p className="gh-hint">
          Rate-limit rule: 1 report per user per facility every {COOLDOWN_MINUTES} minutes.
        </p>
        {cooldownRem > 0 && (
          <div className="gh-alert gh-alert-warning" style={{ marginBottom: 12 }}>
            Cooldown active for this facility: please wait <strong>{cooldownRem} minute(s)</strong>{' '}
            before submitting another report here.
          </div>
        )}
        {error && <div className="gh-alert gh-alert-error">{error}</div>}
        <form onSubmit={handleSubmit} className="gh-stack">
          <label className="gh-field">
            <span>1. Select Facility Branch</span>
            <select
              className="gh-input"
              value={locationId}
              onChange={(e) => {
                setLocationId(e.target.value);
                setServiceDesk('');
              }}
            >
              {workspace.locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.branchName} ({l.city})
                </option>
              ))}
            </select>
          </label>

          <div>
            <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>2. Tap Queue Level</span>
            <div className="gh-grid-2" style={{ marginTop: 8 }}>
              {quickPresets.map((p) => (
                <button
                  key={p.level}
                  type="button"
                  className={`gh-btn ${
                    queueLevel === p.level ? 'gh-btn-primary' : 'gh-btn-secondary'
                  }`}
                  onClick={() => {
                    setQueueLevel(p.level);
                    setWaitMinutes(p.defaultMins);
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="gh-grid-2">
            <label className="gh-field">
              <span>Observed Wait (Minutes, 0–480)</span>
              <input
                className="gh-input"
                type="number"
                min={0}
                max={480}
                value={waitMinutes}
                onChange={(e) => setWaitMinutes(e.target.value)}
                required
              />
            </label>
            <label className="gh-field">
              <span>Approx. People Ahead</span>
              <input
                className="gh-input"
                type="number"
                min={0}
                max={500}
                value={peopleAhead}
                onChange={(e) => setPeopleAhead(e.target.value)}
                required
              />
            </label>
          </div>

          {selectedLocation && (
            <label className="gh-field">
              <span>Service Counter / Window</span>
              <select
                className="gh-input"
                value={serviceDesk}
                onChange={(e) => setServiceDesk(e.target.value)}
              >
                {selectedLocation.serviceDesks.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
          )}

          <button
            type="submit"
            className="gh-btn gh-btn-primary"
            disabled={saving || cooldownRem > 0}
          >
            {saving ? 'Submitting Unofficial Report...' : 'Submit Unofficial Queue Report'}
          </button>
        </form>
      </section>
    </div>
  );
}

function FavouritesScreen({
  workspace,
  onRefresh,
}: {
  workspace: QueueWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const favLocations = workspace.locations.filter((l) =>
    workspace.favourites.some((f) => f.locationId === l.id),
  );
  const nowMs = Date.now();

  return (
    <div className="gh-stack">
      <UnofficialBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>My Saved Service Centres ({favLocations.length})</h2>
        {favLocations.length === 0 ? (
          <EmptyState
            title="No Saved Favourites Yet"
            description="Open any hospital, bank, or DVLA/NIA branch and tap Save Favourite."
          />
        ) : (
          <div className="gh-stack">
            {favLocations.map((loc) => {
              const est = computeWeightedQueueEstimate(loc.id, workspace.reports, nowMs);
              return (
                <div
                  key={loc.id}
                  style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: 12 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <strong>{loc.branchName}</strong>
                    <Pill tone={confidenceTone(est.confidence)}>{est.confidence}</Pill>
                  </div>
                  <div style={{ fontSize: '0.85rem', color: '#475569', marginTop: 4 }}>
                    Unofficial Est:{' '}
                    {est.estimatedWaitMinutes !== null
                      ? `~${est.estimatedWaitMinutes} mins`
                      : 'Stale'}
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                    <Link to={`/facility/${loc.id}`} className="gh-btn gh-btn-primary">
                      Open
                    </Link>
                    <button
                      type="button"
                      className="gh-btn gh-btn-secondary"
                      onClick={async () => {
                        await toggleFavouriteFacility(workspace.currentUser, loc.id);
                        await onRefresh();
                      }}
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
    </div>
  );
}

function HistoricalPatternsScreen({ workspace }: { workspace: QueueWorkspaceSnapshot }) {
  return (
    <div className="gh-stack">
      <UnofficialBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Historical Waiting Time Patterns by Day &amp; Time</h2>
        <div className="gh-stack">
          {workspace.patterns.map((p) => {
            const loc = workspace.locations.find((l) => l.id === p.locationId);
            return (
              <div
                key={p.id}
                style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: 12 }}
              >
                <strong>{loc?.branchName ?? p.locationId}</strong>
                <div style={{ fontSize: '0.86rem', color: '#475569', marginTop: 4 }}>
                  {p.dayOfWeek} • {p.timeSlot.replace(/_/g, ' ')} → Typical Wait:{' '}
                  <strong>~{p.typicalWaitMinutes} mins</strong> ({p.sampleCount} historical
                  observations)
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function InstitutionDashboardScreen({
  workspace,
  onRefresh,
}: {
  workspace: QueueWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const canPost =
    workspace.currentUser.role === 'institution_operator' ||
    workspace.currentUser.role === 'moderator' ||
    workspace.currentUser.role === 'admin';

  const permittedLocations = workspace.locations.filter(
    (l) =>
      workspace.currentUser.role === 'admin' ||
      workspace.currentUser.role === 'moderator' ||
      l.institutionId === workspace.currentUser.assignedInstitutionId,
  );

  const [locationId, setLocationId] = useState(permittedLocations[0]?.id ?? '');
  const [statusBanner, setStatusBanner] = useState<OfficialBannerStatus>('NORMAL_OPERATIONS');
  const [authorTitle, setAuthorTitle] = useState('OPD / Branch Supervisor');
  const [message, setMessage] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!canPost) {
    return (
      <div className="gh-stack">
        <UnofficialBanner />
        <EmptyState
          title="Verified Institution Operator Role Required"
          description="Switch to Nurse Kwame Boateng (Korle Bu Operator) in Auth/Demo to post verified official announcements."
        />
      </div>
    );
  }

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const loc = permittedLocations.find((l) => l.id === locationId) ?? permittedLocations[0];
    if (!loc || !message.trim()) {
      setError('Select an assigned branch and enter a clear service update message.');
      return;
    }
    try {
      await publishOfficialInstitutionUpdate(workspace.currentUser, loc, {
        authorTitle,
        statusBanner,
        message,
      });
      setMessage('');
      setFeedback('Official institution update published.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish official update.');
    }
  };

  return (
    <div className="gh-stack">
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Verified Institution Operator Desk</h2>
        {error && <div className="gh-alert gh-alert-error">{error}</div>}
        {feedback && <div className="gh-alert gh-alert-success">{feedback}</div>}
        <form onSubmit={handlePublish} className="gh-stack">
          <label className="gh-field">
            <span>Assigned Branch</span>
            <select
              className="gh-input"
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
            >
              {permittedLocations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.branchName}
                </option>
              ))}
            </select>
          </label>
          <div className="gh-grid-2">
            <label className="gh-field">
              <span>Operational Status Banner</span>
              <select
                className="gh-input"
                value={statusBanner}
                onChange={(e) => setStatusBanner(e.target.value as OfficialBannerStatus)}
              >
                <option value="NORMAL_OPERATIONS">Normal Operations</option>
                <option value="HIGH_DEMAND">High Visitor Demand</option>
                <option value="SYSTEM_SLOWDOWN">Network / System Slowdown</option>
                <option value="CLOSED">Counter Closed for Day</option>
              </select>
            </label>
            <label className="gh-field">
              <span>Staff Role Title</span>
              <input
                className="gh-input"
                value={authorTitle}
                onChange={(e) => setAuthorTitle(e.target.value)}
                required
              />
            </label>
          </div>
          <label className="gh-field">
            <span>Official Public Service Message</span>
            <textarea
              className="gh-input"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="e.g. Biometric capture resumed on Counters 2 & 3 after link restoration."
              required
            />
          </label>
          <button type="submit" className="gh-btn gh-btn-primary">
            Publish Official Institution Update
          </button>
        </form>
      </section>
    </div>
  );
}

function NotificationsScreen({ workspace }: { workspace: QueueWorkspaceSnapshot }) {
  return (
    <div className="gh-stack">
      <UnofficialBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Queue Alerts &amp; Official Announcements</h2>
        <div className="gh-stack">
          {workspace.officialUpdates.map((u) => {
            const loc = workspace.locations.find((l) => l.id === u.locationId);
            return (
              <div
                key={u.id}
                style={{ border: '1px solid #93C5FD', borderRadius: 10, padding: 12 }}
              >
                <strong>
                  [OFFICIAL] {loc?.branchName ?? u.locationId} — {u.statusBanner}
                </strong>
                <div style={{ fontSize: '0.86rem', marginTop: 4 }}>{u.message}</div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function AdminModerationScreen({
  workspace,
  onRefresh,
}: {
  workspace: QueueWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const isMod =
    workspace.currentUser.role === 'admin' || workspace.currentUser.role === 'moderator';
  if (!isMod) {
    return (
      <EmptyState
        title="Moderator / Administrator Access Only"
        description="Ordinary users cannot access report moderation or audit logs."
      />
    );
  }

  return (
    <div className="gh-stack">
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>QueueGH Moderation &amp; Suspicious Report Review</h2>
        <p className="gh-hint">
          Archive suspicious reports instead of deleting them so full audit history is preserved.
        </p>
        <div className="gh-stack">
          {workspace.reports.map((r) => (
            <div
              key={r.id}
              style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: 12 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <strong>
                  {r.locationId} — {r.observedWaitMinutes}m ({r.queueLevel}) by {r.reporterHandle}
                </strong>
                <Pill tone={r.moderationStatus === 'ACTIVE' ? 'green' : 'red'}>
                  {r.moderationStatus}
                </Pill>
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                {r.moderationStatus !== 'FLAGGED' && (
                  <button
                    type="button"
                    className="gh-btn gh-btn-secondary"
                    onClick={async () => {
                      await moderateQueueReport(
                        workspace.currentUser,
                        r.id,
                        'FLAGGED',
                        'Flagged for outlier dispersion review',
                      );
                      await onRefresh();
                    }}
                  >
                    Flag Suspicious
                  </button>
                )}
                {r.moderationStatus !== 'ARCHIVED' && (
                  <button
                    type="button"
                    className="gh-btn gh-btn-danger"
                    onClick={async () => {
                      await moderateQueueReport(
                        workspace.currentUser,
                        r.id,
                        'ARCHIVED',
                        'Archived outlier spam report',
                      );
                      await onRefresh();
                    }}
                  >
                    Archive Report
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="gh-card">
        <h3 style={{ marginTop: 0 }}>
          Moderation Audit Log ({workspace.moderationActions.length})
        </h3>
        {workspace.moderationActions.map((m) => (
          <div key={m.id} style={{ fontSize: '0.85rem', padding: '6px 0' }}>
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
  workspace: QueueWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const bundle = getFirebaseBundle();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bundle.auth) {
      setMsg('Running in offline Ghana demo mode (.env.local unconfigured).');
      return;
    }
    try {
      await signInWithEmailAndPassword(bundle.auth, email, password);
      await onRefresh();
    } catch {
      await createUserWithEmailAndPassword(bundle.auth, email, password);
      await onRefresh();
    }
  };

  return (
    <div className="gh-stack">
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Demo Role Switcher (Test Reporter, Operator &amp; Admin)</h2>
        <div className="gh-stack">
          {Object.values(DEMO_QUEUE_USERS).map((u) => {
            const active = workspace.currentUser.uid === u.uid;
            return (
              <button
                key={u.uid}
                type="button"
                className={`gh-btn ${active ? 'gh-btn-primary' : 'gh-btn-secondary'}`}
                onClick={async () => {
                  setDemoQueueUser(u.uid);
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
              resetDemoQueueState();
              await onRefresh();
            }}
          >
            Reset Demo Seed Reports
          </button>
        </div>
      </section>

      <section className="gh-card">
        <h3 style={{ marginTop: 0 }}>Firebase Spark Email Sign-In</h3>
        {msg && <div className="gh-alert gh-alert-info">{msg}</div>}
        <form onSubmit={handleSignIn} className="gh-stack">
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
  const [workspace, setWorkspace] = useState<QueueWorkspaceSnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const snap = await fetchQueueWorkspace(authUid);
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
    { to: '/', label: 'Nearby / Search', shortLabel: 'Search', icon: <Search size={18} />, primaryMobile: true },
    { to: '/status', label: 'Current Queues', shortLabel: 'Status', icon: <Activity size={18} />, primaryMobile: true },
    { to: '/report', label: 'Submit Report', shortLabel: 'Report', icon: <Send size={18} />, primaryMobile: true },
    { to: '/favourites', label: 'Favourites', shortLabel: 'Saved', icon: <Heart size={18} />, primaryMobile: true },
    { to: '/directory', label: 'Facility Directory', icon: <Building2 size={18} /> },
    { to: '/patterns', label: 'Historical Pattern', icon: <BarChart3 size={18} /> },
    { to: '/institution', label: 'Institution Desk', icon: <CheckCircle2 size={18} /> },
    { to: '/notifications', label: 'Notifications', icon: <Bell size={18} /> },
    { to: '/admin', label: 'Admin Moderation', icon: <ShieldAlert size={18} />, adminOnly: true },
    { to: '/auth', label: 'Auth / Demo Role', icon: <LogIn size={18} /> },
  ];

  const isAdmin =
    workspace?.currentUser.role === 'admin' || workspace?.currentUser.role === 'moderator';

  return (
    <Router>
      <AppShell
        appName="QueueGH"
        appShortMark="QG"
        subtitle="Unofficial Community Queue Estimates & Verified Updates"
        roleLabel={workspace?.currentUser.role ?? 'loading'}
        dataModeLabel={workspace?.isLiveFirebase ? 'Firebase Spark' : 'Demo Seed'}
        navItems={navItems}
        isAdmin={isAdmin}
      >
        {loading || !workspace ? (
          <div className="gh-card">
            <Clock size={18} /> Loading QueueGH service centres...
          </div>
        ) : (
          <Routes>
            <Route path="/" element={<NearbySearchScreen workspace={workspace} />} />
            <Route path="/directory" element={<DirectoryScreen workspace={workspace} />} />
            <Route
              path="/facility/:id"
              element={<FacilityDetailsScreen workspace={workspace} onRefresh={refresh} />}
            />
            <Route path="/status" element={<CurrentStatusBoardScreen workspace={workspace} />} />
            <Route
              path="/report"
              element={<SubmitReportScreen workspace={workspace} onRefresh={refresh} />}
            />
            <Route
              path="/favourites"
              element={<FavouritesScreen workspace={workspace} onRefresh={refresh} />}
            />
            <Route path="/patterns" element={<HistoricalPatternsScreen workspace={workspace} />} />
            <Route
              path="/institution"
              element={<InstitutionDashboardScreen workspace={workspace} onRefresh={refresh} />}
            />
            <Route
              path="/notifications"
              element={<NotificationsScreen workspace={workspace} />}
            />
            <Route
              path="/admin"
              element={<AdminModerationScreen workspace={workspace} onRefresh={refresh} />}
            />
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
