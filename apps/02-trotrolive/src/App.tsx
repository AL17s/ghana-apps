import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import {
  AppShell,
  EmptyState,
  LoadingState,
  PageHeader,
  StatCard,
  formatAccraDate,
  formatAccraDateTime,
  formatGHS,
  generateRandomId,
  parseGHSToPesewas,
  todayAccraDate,
  type NavItem,
} from '@ghana-apps/core';
import {
  AlertTriangle,
  Bookmark,
  Bus,
  Compass,
  FileWarning,
  Home,
  MapPin,
  MessageSquareWarning,
  ShieldCheck,
  Sparkles,
  Tag,
  User,
} from 'lucide-react';
import { COVERED_CORRIDORS } from './data/seedData';
import {
  discoverTrotroJourneys,
  evaluateFareFreshness,
  resolveActiveLegFare,
} from './domain/routeGraph';
import { explainComputedJourney } from './services/routeExplainerAiService';
import { trotroService, type TrotroSnapshot } from './services/trotroService';
import type { FreshnessConfidence, RouteConditionType } from './types';

function confidenceBadgeClass(c: FreshnessConfidence): string {
  if (c === 'HIGH') return 'gh-badge gh-badge-green';
  if (c === 'MEDIUM') return 'gh-badge gh-badge-blue';
  if (c === 'CONFLICTING') return 'gh-badge gh-badge-amber';
  return 'gh-badge gh-badge-red';
}

function confidenceLabel(c: FreshnessConfidence): string {
  if (c === 'HIGH') return 'Fresh (Verified <= 14d)';
  if (c === 'MEDIUM') return 'Moderate (15-45d)';
  if (c === 'CONFLICTING') return 'Conflicting Community Report';
  return 'Stale (> 45d — Verify at Bay)';
}

function osmLink(lat: number, lon: number): string {
  return `https://www.openstreetmap.org/?mlat=${lat.toFixed(4)}&mlon=${lon.toFixed(4)}#map=16/${lat.toFixed(4)}/${lon.toFixed(4)}`;
}

export function App() {
  const navigate = useNavigate();
  const [uid, setUid] = useState<string | null>('usr_kweku_passenger');
  const [snap, setSnap] = useState<TrotroSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [aiPreviewToggle, setAiPreviewToggle] = useState(false);

  const notify = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
  };

  const refresh = useCallback(async (targetUid: string | null) => {
    setLoading(true);
    try {
      const data = await trotroService.loadSnapshot(targetUid);
      setSnap(data);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to load transit data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = trotroService.subscribeAuth((nextUid) => {
      setUid(nextUid);
      void refresh(nextUid);
    });
    return unsub;
  }, [refresh]);

  const navItems: NavItem[] = useMemo(
    () => [
      { to: '/', label: 'Home & Coverage', shortLabel: 'Home', icon: <Home size={16} />, primaryMobile: true },
      { to: '/search', label: 'Find Trotro Route', shortLabel: 'Search', icon: <Compass size={16} />, primaryMobile: true },
      { to: '/stations', label: 'Station Directory', shortLabel: 'Stations', icon: <MapPin size={16} />, primaryMobile: true },
      { to: '/fares', label: 'Fare Tariff Guide', shortLabel: 'Fares', icon: <Tag size={16} />, primaryMobile: true },
      { to: '/report-fare', label: 'Report Paid Fare', icon: <FileWarning size={16} /> },
      { to: '/report-route', label: 'Report Route Condition', icon: <MessageSquareWarning size={16} /> },
      { to: '/community', label: 'Community Reports', icon: <AlertTriangle size={16} /> },
      { to: '/saved', label: 'Saved Routes', icon: <Bookmark size={16} /> },
      { to: '/profile', label: 'Commuter Profile', icon: <User size={16} /> },
      { to: '/admin', label: 'Admin Route & Fare Editor', icon: <ShieldCheck size={16} />, adminOnly: true },
    ],
    []
  );

  if (loading || !snap) {
    return (
      <div style={{ maxWidth: 680, margin: '2rem auto', padding: '1rem' }}>
        <LoadingState message="Loading TrotroLive Greater Accra corridor graph..." />
      </div>
    );
  }

  const stationMap = new Map(snap.stations.map((s) => [s.id, s]));
  const routeMap = new Map(snap.routes.map((r) => [r.id, r]));
  const refDate = todayAccraDate();

  return (
    <AppShell
      appName="TrotroLive"
      appShortMark="TL"
      subtitle="Greater Accra Trotro Routes, Fares & Community Conditions"
      roleLabel={snap.currentUser ? snap.currentUser.role.toUpperCase() : 'GUEST'}
      dataModeLabel={snap.mode === 'firebase' ? 'Spark Firestore' : 'Greater Accra Seed'}
      bannerNotice="COVERAGE & TRACKING NOTICE: Covers 4 Greater Accra corridors (Circle, Madina, 37, Kaneshie, Kasoa, Lapaz, Achimota, Tema Station, Spintex). Static station graph & community reports only — NO live GPS vehicle tracking."
      navItems={navItems}
      isAdmin={snap.isModeratorOrAdmin}
      headerActions={
        snap.currentUser ? (
          <Link to="/profile" className="gh-btn gh-btn-secondary" style={{ padding: '0.4rem 0.65rem' }}>
            {snap.currentUser.fullName.split(' ')[0]}
          </Link>
        ) : (
          <Link to="/login" className="gh-btn gh-btn-primary" style={{ padding: '0.4rem 0.65rem' }}>
            Sign In
          </Link>
        )
      }
    >
      {toast && (
        <div
          className={`gh-alert ${toast.type === 'ok' ? 'gh-alert-success' : 'gh-alert-danger'}`}
          role="status"
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            className="gh-btn gh-btn-secondary"
            style={{ padding: '0.25rem 0.55rem', minHeight: 34 }}
            onClick={() => setToast(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      <Routes>
        <Route
          path="/login"
          element={
            <LoginScreen
              snap={snap}
              onSwitchDemo={(nextUid) => {
                trotroService.switchDemoRole(nextUid);
                setUid(nextUid);
                void refresh(nextUid);
                notify('ok', 'Switched commuter session.');
                navigate('/');
              }}
              onAuthDone={async () => {
                await refresh(uid);
                navigate('/');
              }}
              notify={notify}
            />
          }
        />

        <Route
          path="/"
          element={
            <HomeScreen
              snap={snap}
              refDate={refDate}
              onQuickSearch={(orig, dest) =>
                navigate(`/results?from=${encodeURIComponent(orig)}&to=${encodeURIComponent(dest)}`)
              }
            />
          }
        />

        <Route
          path="/search"
          element={
            <RouteSearchScreen
              snap={snap}
              onSearch={(orig, dest, sort) =>
                navigate(
                  `/results?from=${encodeURIComponent(orig)}&to=${encodeURIComponent(dest)}&sort=${sort}`
                )
              }
            />
          }
        />

        <Route
          path="/results"
          element={
            <RouteResultsScreen
              snap={snap}
              refDate={refDate}
              aiPreviewToggle={aiPreviewToggle}
              setAiPreviewToggle={setAiPreviewToggle}
              onSavedChange={async () => refresh(uid)}
              notify={notify}
            />
          }
        />

        <Route
          path="/routes/:routeId"
          element={
            <RouteDetailsScreen
              snap={snap}
              stationMap={stationMap}
              refDate={refDate}
              onSavedChange={async () => refresh(uid)}
              notify={notify}
            />
          }
        />

        <Route path="/stations" element={<StationDirectoryScreen snap={snap} refDate={refDate} />} />

        <Route
          path="/stations/:stationId"
          element={<StationDetailsScreen snap={snap} stationMap={stationMap} refDate={refDate} />}
        />

        <Route
          path="/fares"
          element={<FareGuideScreen snap={snap} routeMap={routeMap} refDate={refDate} />}
        />

        <Route
          path="/report-fare"
          element={
            <ReportFareScreen
              snap={snap}
              onSubmitted={async () => {
                await refresh(uid);
                notify('ok', 'Community fare report submitted for moderator review.');
                navigate('/community');
              }}
              notify={notify}
            />
          }
        />

        <Route
          path="/report-route"
          element={
            <ReportRouteConditionScreen
              snap={snap}
              onSubmitted={async () => {
                await refresh(uid);
                notify('ok', 'Community route condition posted (marked Pending Review).');
                navigate('/community');
              }}
              notify={notify}
            />
          }
        />

        <Route
          path="/saved"
          element={
            <SavedRoutesScreen
              snap={snap}
              stationMap={stationMap}
              onChanged={async () => refresh(uid)}
              notify={notify}
            />
          }
        />

        <Route
          path="/community"
          element={<CommunityReportsScreen snap={snap} routeMap={routeMap} />}
        />

        <Route
          path="/profile"
          element={
            <ProfileScreen
              snap={snap}
              onSignOut={async () => {
                await trotroService.signOutUser();
                setUid(null);
                await refresh(null);
                notify('ok', 'Signed out cleanly.');
                navigate('/login');
              }}
              onSwitchDemo={(nextUid) => {
                trotroService.switchDemoRole(nextUid);
                setUid(nextUid);
                void refresh(nextUid);
                notify('ok', 'Switched active role.');
              }}
              onResetDemo={async () => {
                trotroService.resetDemoData();
                setUid('usr_kweku_passenger');
                await refresh('usr_kweku_passenger');
                notify('ok', 'Restored default Greater Accra trotro seed data.');
              }}
            />
          }
        />

        <Route
          path="/admin"
          element={
            snap.isModeratorOrAdmin && snap.currentUser ? (
              <AdminEditorScreen
                snap={snap}
                routeMap={routeMap}
                onUpdated={async () => refresh(uid)}
                notify={notify}
              />
            ) : (
              <EmptyState
                title="Moderator or Administrator Access Required"
                description="Only verified corridor moderators and platform administrators can edit official routes, effective fares, or review community reports."
                action={
                  <Link to="/login" className="gh-btn gh-btn-primary">
                    Switch Role / Sign In
                  </Link>
                }
              />
            )
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}

function LoginScreen({
  snap,
  onSwitchDemo,
  onAuthDone,
  notify,
}: {
  snap: TrotroSnapshot;
  onSwitchDemo: (uid: string) => void;
  onAuthDone: () => Promise<void>;
  notify: (t: 'ok' | 'err', msg: string) => void;
}) {
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('kweku.baffour@commuter.gh');
  const [password, setPassword] = useState('Commuter123!');
  const [corridor, setCorridor] = useState<string>(COVERED_CORRIDORS[0]);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'signin') {
        await trotroService.signInEmail(email, password);
      } else {
        await trotroService.registerEmail(fullName, email, password, corridor);
      }
      await onAuthDone();
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ maxWidth: 540, margin: '0 auto' }}>
      <PageHeader
        title="Sign In to TrotroLive"
        description="Save frequent Greater Accra commutes, submit community fare updates, or moderate corridor data."
      />

      {!trotroService.isFirebaseConfigured() && (
        <div className="gh-card" style={{ marginBottom: '1rem' }}>
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Quick Demo Role Switcher (Offline Seed)</h2>
          <p className="gh-hint">
            Test every permission boundary (Passenger, Contributor, Moderator, Administrator):
          </p>
          <div style={{ display: 'grid', gap: '0.5rem' }}>
            <button
              type="button"
              className="gh-btn gh-btn-secondary"
              onClick={() => onSwitchDemo('usr_kweku_passenger')}
            >
              Passenger — Kweku Baffour (Circle / Madina Commuter)
            </button>
            <button
              type="button"
              className="gh-btn gh-btn-secondary"
              onClick={() => onSwitchDemo('usr_mabel_contributor')}
            >
              Community Contributor — Mabel Osei-Tutu (Kasoa / Kaneshie)
            </button>
            <button
              type="button"
              className="gh-btn gh-btn-secondary"
              onClick={() => onSwitchDemo('usr_mensah_mod')}
            >
              Corridor Moderator — Station Master Tetteh Quarcoopome
            </button>
            <button
              type="button"
              className="gh-btn gh-btn-secondary"
              onClick={() => onSwitchDemo('usr_naa_admin')}
            >
              Platform Admin — Naa Ayeley Ankrah
            </button>
          </div>
        </div>
      )}

      <div className="gh-card">
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
          <button
            type="button"
            className={`gh-btn ${mode === 'signin' ? 'gh-btn-primary' : 'gh-btn-secondary'}`}
            onClick={() => setMode('signin')}
          >
            Email Sign-In
          </button>
          <button
            type="button"
            className={`gh-btn ${mode === 'register' ? 'gh-btn-primary' : 'gh-btn-secondary'}`}
            onClick={() => setMode('register')}
          >
            Create Commuter Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="gh-form-grid">
          {mode === 'register' && (
            <>
              <div className="gh-field">
                <label htmlFor="tl-fullname">Full Name</label>
                <input
                  id="tl-fullname"
                  className="gh-input"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Kwesi Boateng"
                  required
                />
              </div>
              <div className="gh-field">
                <label htmlFor="tl-corridor">Usual Commute Corridor</label>
                <select
                  id="tl-corridor"
                  className="gh-select"
                  value={corridor}
                  onChange={(e) => setCorridor(e.target.value)}
                >
                  {COVERED_CORRIDORS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div className="gh-field">
            <label htmlFor="tl-email">Email Address</label>
            <input
              id="tl-email"
              type="email"
              className="gh-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="gh-field">
            <label htmlFor="tl-pass">Password</label>
            <input
              id="tl-pass"
              type="password"
              className="gh-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>
            {busy ? 'Signing in...' : mode === 'signin' ? 'Sign In' : 'Register as Passenger'}
          </button>

          <button
            type="button"
            className="gh-btn gh-btn-secondary"
            disabled={!trotroService.isFirebaseConfigured() || busy}
            title={
              trotroService.isFirebaseConfigured()
                ? 'Sign in with Google'
                : 'Disabled in offline seed mode — add Firebase Spark keys in .env to enable Google Sign-In'
            }
            onClick={async () => {
              try {
                await trotroService.signInGoogle();
                await onAuthDone();
              } catch (err) {
                notify('err', err instanceof Error ? err.message : 'Google Sign-In failed.');
              }
            }}
          >
            {trotroService.isFirebaseConfigured()
              ? 'Continue with Google'
              : 'Google Sign-In (Requires .env Spark Keys)'}
          </button>
        </form>
        {snap.currentUser && (
          <p className="gh-hint" style={{ marginTop: '0.75rem' }}>
            Currently signed in as <strong>{snap.currentUser.fullName}</strong> ({snap.currentUser.role}).
          </p>
        )}
      </div>
    </div>
  );
}

function HomeScreen({
  snap,
  refDate,
  onQuickSearch,
}: {
  snap: TrotroSnapshot;
  refDate: string;
  onQuickSearch: (orig: string, dest: string) => void;
}) {
  const [originId, setOriginId] = useState('stn_lapaz_nyamekye');
  const [destId, setDestId] = useState('stn_madina_zongo');

  const staleCount = snap.fares.filter((f) => {
    const res = evaluateFareFreshness({
      verifiedAtIso: f.verifiedAt,
      officialPesewas: f.amountPesewas,
      routeFareReports: snap.fareReports.filter((r) => r.routeId === f.routeId),
      referenceDateYmd: refDate,
    });
    return res.confidence === 'STALE' || res.confidence === 'CONFLICTING';
  }).length;

  return (
    <div>
      <PageHeader
        title="Greater Accra Trotro Guide"
        description="Find boarding lorry parks, mate call-outs, 1-transfer interchanges, and union fares."
        actions={
          <>
            <Link to="/report-fare" className="gh-btn gh-btn-secondary">
              Report Paid Fare
            </Link>
            <Link to="/report-route" className="gh-btn gh-btn-primary">
              Report Route Condition
            </Link>
          </>
        }
      />

      <div className="gh-grid-stats" style={{ marginBottom: '1rem' }}>
        <StatCard
          label="Covered Stations"
          value={String(snap.stations.filter((s) => s.covered && s.active).length)}
          hint="Greater Accra hubs"
          tone="positive"
        />
        <StatCard
          label="Active Trotro Routes"
          value={String(snap.routes.filter((r) => r.active).length)}
          hint="Direct & 1-transfer graph"
        />
        <StatCard
          label="Fares Needing Check"
          value={String(staleCount)}
          hint="Stale (>45d) or conflicting"
          tone={staleCount > 0 ? 'warning' : 'positive'}
        />
        <StatCard
          label="Community Reports"
          value={String(snap.routeReports.length + snap.fareReports.length)}
          hint="Moderated commuter feed"
        />
      </div>

      <div className="gh-card" style={{ marginBottom: '1rem' }}>
        <h2 style={{ fontSize: '1.05rem', marginTop: 0 }}>Quick Route & Transfer Finder</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onQuickSearch(originId, destId);
          }}
          className="gh-form-grid"
        >
          <div className="gh-grid-2">
            <div className="gh-field">
              <label htmlFor="home-orig">Boarding Station (Origin)</label>
              <select
                id="home-orig"
                className="gh-select"
                value={originId}
                onChange={(e) => setOriginId(e.target.value)}
              >
                {snap.stations.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="gh-field">
              <label htmlFor="home-dest">Alighting Station (Destination)</label>
              <select
                id="home-dest"
                className="gh-select"
                value={destId}
                onChange={(e) => setDestId(e.target.value)}
              >
                {snap.stations.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <button
            type="submit"
            className="gh-btn gh-btn-primary"
            disabled={originId === destId}
          >
            {originId === destId
              ? 'Select Two Different Stations'
              : 'Find Direct & 1-Transfer Trotros'}
          </button>
        </form>
      </div>

      <div className="gh-grid-2">
        <div className="gh-card">
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Explicitly Covered Areas (MVP)</h2>
          <p className="gh-hint">
            Routes outside these 4 Greater Accra corridors are not yet covered. No live GPS bus positions are tracked.
          </p>
          <ul style={{ paddingLeft: '1.2rem', margin: '0.5rem 0 0' }}>
            {COVERED_CORRIDORS.map((c) => (
              <li key={c} style={{ marginBottom: '0.4rem', fontWeight: 600 }}>
                {c}
              </li>
            ))}
          </ul>
        </div>

        <div className="gh-card">
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Latest Community Route Reports</h2>
          {snap.routeReports.slice(0, 3).map((rr) => (
            <div
              key={rr.id}
              style={{
                borderBottom: '1px solid var(--gh-border)',
                paddingBottom: '0.6rem',
                marginBottom: '0.6rem',
              }}
            >
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.2rem' }}>
                <span className="gh-badge gh-badge-amber">
                  {rr.status === 'verified'
                    ? 'Moderator Verified'
                    : 'Community Report — Not Official'}
                </span>
                <span className="gh-badge gh-badge-blue">{rr.reportType}</span>
              </div>
              <p style={{ margin: '0.2rem 0', fontSize: '0.9rem' }}>{rr.summary}</p>
              <span className="gh-hint">
                Reported {formatAccraDateTime(rr.createdAt)} by {rr.reporterName}
              </span>
            </div>
          ))}
          <Link to="/community" className="gh-btn gh-btn-secondary" style={{ width: '100%' }}>
            View All Community Reports
          </Link>
        </div>
      </div>
    </div>
  );
}

function RouteSearchScreen({
  snap,
  onSearch,
}: {
  snap: TrotroSnapshot;
  onSearch: (orig: string, dest: string, sort: 'FEWEST_TRANSFERS' | 'LOWEST_FARE') => void;
}) {
  const [originId, setOriginId] = useState('stn_kasoa_new_market');
  const [destId, setDestId] = useState('stn_circle_neoplan');
  const [sortBy, setSortBy] = useState<'FEWEST_TRANSFERS' | 'LOWEST_FARE'>('FEWEST_TRANSFERS');

  return (
    <div style={{ maxWidth: 640, margin: '0 auto' }}>
      <PageHeader
        title="Search Trotro Routes"
        description="Computes direct routes and 1-transfer interchanges across covered Greater Accra stations."
      />
      <div className="gh-card">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSearch(originId, destId, sortBy);
          }}
          className="gh-form-grid"
        >
          <div className="gh-field">
            <label htmlFor="srch-orig">Where are you boarding from?</label>
            <select
              id="srch-orig"
              className="gh-select"
              value={originId}
              onChange={(e) => setOriginId(e.target.value)}
            >
              {snap.stations.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.localCallName})
                </option>
              ))}
            </select>
          </div>

          <div className="gh-field">
            <label htmlFor="srch-dest">Where are you alighting?</label>
            <select
              id="srch-dest"
              className="gh-select"
              value={destId}
              onChange={(e) => setDestId(e.target.value)}
            >
              {snap.stations.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.localCallName})
                </option>
              ))}
            </select>
          </div>

          <div className="gh-field">
            <label htmlFor="srch-sort">Sort Results By</label>
            <select
              id="srch-sort"
              className="gh-select"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'FEWEST_TRANSFERS' | 'LOWEST_FARE')
              }
            >
              <option value="FEWEST_TRANSFERS">Fewest Transfers First</option>
              <option value="LOWEST_FARE">Lowest Total Fare First</option>
            </select>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="gh-btn gh-btn-secondary"
              onClick={() => {
                setOriginId(destId);
                setDestId(originId);
              }}
            >
              Swap Origin / Destination
            </button>
            <button
              type="submit"
              className="gh-btn gh-btn-primary"
              disabled={originId === destId}
            >
              Compute Routes & Fares
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function RouteResultsScreen({
  snap,
  refDate,
  aiPreviewToggle,
  setAiPreviewToggle,
  onSavedChange,
  notify,
}: {
  snap: TrotroSnapshot;
  refDate: string;
  aiPreviewToggle: boolean;
  setAiPreviewToggle: (v: boolean) => void;
  onSavedChange: () => Promise<void>;
  notify: (t: 'ok' | 'err', msg: string) => void;
}) {
  const [params] = useSearchParams();
  const fromId = params.get('from') || 'stn_lapaz_nyamekye';
  const toId = params.get('to') || 'stn_madina_zongo';
  const sortParam =
    params.get('sort') === 'LOWEST_FARE' ? 'LOWEST_FARE' : 'FEWEST_TRANSFERS';
  const [savingId, setSavingId] = useState<string | null>(null);

  const journeys = useMemo(
    () =>
      discoverTrotroJourneys({
        originStationId: fromId,
        destinationStationId: toId,
        stations: snap.stations,
        routes: snap.routes,
        stops: snap.stops,
        fares: snap.fares,
        fareReports: snap.fareReports,
        routeReports: snap.routeReports,
        referenceDateYmd: refDate,
        sortBy: sortParam,
      }),
    [fromId, toId, snap, refDate, sortParam]
  );

  const origStation = snap.stations.find((s) => s.id === fromId);
  const destStation = snap.stations.find((s) => s.id === toId);

  return (
    <div>
      <PageHeader
        title="Computed Trotro Journeys"
        description={`${origStation?.name ?? fromId} -> ${destStation?.name ?? toId} (Static route graph — no live vehicle tracking)`}
        actions={
          <Link to="/search" className="gh-btn gh-btn-secondary">
            Change Stations
          </Link>
        }
      />

      {import.meta.env.VITE_ENABLE_AI === 'true' && (
        <div className="gh-card" style={{ marginBottom: '1rem' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={aiPreviewToggle}
              onChange={(e) => setAiPreviewToggle(e.target.checked)}
            />
            <Sparkles size={16} /> Preview Mock Gemini Wording (Reads Computed Route Only)
          </label>
        </div>
      )}

      {journeys.length === 0 ? (
        <EmptyState
          title="No Direct or 1-Transfer Trotro Found in Covered Graph"
          description="This pair may require 2+ transfers or fall outside the 4 covered Greater Accra corridors. Check the Station Directory or ask a station master."
          action={
            <Link to="/stations" className="gh-btn gh-btn-primary">
              Browse Covered Stations
            </Link>
          }
        />
      ) : (
        <div style={{ display: 'grid', gap: '1rem' }}>
          {journeys.map((j) => {
            const explanation = explainComputedJourney(j, aiPreviewToggle);
            const isSaved = snap.savedRoutes.some(
              (sr) =>
                sr.originStationId === j.originStation.id &&
                sr.destinationStationId === j.destinationStation.id
            );

            return (
              <div key={j.id} className="gh-card">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    flexWrap: 'wrap',
                    gap: '0.5rem',
                    marginBottom: '0.6rem',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.35rem' }}>
                      <span className="gh-badge gh-badge-blue">
                        {j.transferCount === 0 ? 'Direct Trotro (0 Transfers)' : `1 Transfer at ${j.transferStation?.localCallName}`}
                      </span>
                      <span className={confidenceBadgeClass(j.overallConfidence)}>
                        {confidenceLabel(j.overallConfidence)}
                      </span>
                    </div>
                    <h2 style={{ fontSize: '1.1rem', margin: 0 }}>
                      Est. Total Fare: {formatGHS(j.totalFarePesewas)} · ~{j.totalEstimatedMinutes} mins typical
                    </h2>
                  </div>

                  <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                    <Link
                      to={`/routes/${j.legs[0].route.id}`}
                      className="gh-btn gh-btn-secondary"
                    >
                      Leg 1 Details
                    </Link>
                    <button
                      type="button"
                      className="gh-btn gh-btn-primary"
                      disabled={!snap.currentUser || savingId === j.id}
                      title={
                        snap.currentUser
                          ? 'Save or remove this commute'
                          : 'Sign in to save personal commute routes'
                      }
                      onClick={async () => {
                        if (!snap.currentUser) return;
                        setSavingId(j.id);
                        try {
                          const res = await trotroService.toggleSavedRoute({
                            actor: snap.currentUser,
                            label: `${j.originStation.localCallName} -> ${j.destinationStation.localCallName}`,
                            originStationId: j.originStation.id,
                            destinationStationId: j.destinationStation.id,
                            preferredRouteId: j.legs[0].route.id,
                          });
                          await onSavedChange();
                          notify('ok', res === 'saved' ? 'Saved to My Routes.' : 'Removed from Saved Routes.');
                        } catch (err) {
                          notify('err', err instanceof Error ? err.message : 'Could not update saved route.');
                        } finally {
                          setSavingId(null);
                        }
                      }}
                    >
                      {isSaved ? 'Saved ✓' : 'Save Route'}
                    </button>
                  </div>
                </div>

                {j.legs.map((leg, i) => (
                  <div
                    key={leg.route.id + i}
                    style={{
                      background: 'var(--gh-surface-muted, #f8fafc)',
                      padding: '0.65rem 0.8rem',
                      borderRadius: 8,
                      marginBottom: '0.55rem',
                    }}
                  >
                    <strong>
                      Leg {i + 1} ({leg.route.code}): {leg.boardStation.localCallName} {'->'}{' '}
                      {leg.alightStation.localCallName}
                    </strong>{' '}
                    — <strong>{formatGHS(leg.farePesewas)}</strong> (Effective {formatAccraDate(leg.fareEffectiveFrom)}, verified{' '}
                    {formatAccraDate(leg.fareVerifiedAt)})
                    <div className="gh-hint">
                      Mate Call-Out: &ldquo;{leg.route.mateCallOut}&rdquo; · Union: {leg.route.unionName}
                    </div>
                    {leg.conflictingReportedPesewas && (
                      <div className="gh-alert gh-alert-warning" style={{ marginTop: '0.4rem', padding: '0.4rem 0.65rem' }}>
                        Community Report (Not Official): A commuter recently reported paying{' '}
                        <strong>{formatGHS(leg.conflictingReportedPesewas)}</strong> on this leg. Pending moderator verification.
                      </div>
                    )}
                  </div>
                ))}

                <div style={{ marginTop: '0.5rem' }}>
                  <strong style={{ fontSize: '0.9rem' }}>Step-by-Step Boarding Guide:</strong>
                  <ol style={{ margin: '0.35rem 0 0', paddingLeft: '1.25rem', fontSize: '0.9rem' }}>
                    {j.instructions.map((step, idx) => (
                      <li key={idx} style={{ marginBottom: '0.25rem' }}>
                        {step}
                      </li>
                    ))}
                  </ol>
                  <p className="gh-hint" style={{ marginTop: '0.4rem' }}>
                    {explanation.disclaimer}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function RouteDetailsScreen({
  snap,
  stationMap,
  refDate,
  onSavedChange,
  notify,
}: {
  snap: TrotroSnapshot;
  stationMap: Map<string, TrotroSnapshot['stations'][number]>;
  refDate: string;
  onSavedChange: () => Promise<void>;
  notify: (t: 'ok' | 'err', msg: string) => void;
}) {
  const { routeId } = useParams();
  const route = snap.routes.find((r) => r.id === routeId);

  if (!route) {
    return (
      <EmptyState
        title="Route Not Found"
        description="This trotro route ID does not exist in the covered Greater Accra directory."
        action={
          <Link to="/search" className="gh-btn gh-btn-primary">
            Back to Route Search
          </Link>
        }
      />
    );
  }

  const routeStops = snap.stops
    .filter((s) => s.routeId === route.id)
    .sort((a, b) => a.stopOrder - b.stopOrder);
  const routeSegments = snap.segments
    .filter((s) => s.routeId === route.id)
    .sort((a, b) => a.sequence - b.sequence);
  const activeFare = resolveActiveLegFare(
    route.id,
    route.originStationId,
    route.destinationStationId,
    snap.fares
  );
  const routeFareReports = snap.fareReports.filter((r) => r.routeId === route.id);
  const freshness = evaluateFareFreshness({
    verifiedAtIso: activeFare?.verifiedAt || route.lastVerifiedAt,
    officialPesewas: activeFare?.amountPesewas ?? 0,
    routeFareReports,
    referenceDateYmd: refDate,
  });
  const originStn = stationMap.get(route.originStationId);

  return (
    <div>
      <PageHeader
        title={`${route.code}: ${route.name}`}
        description={`Mate Call-Out: "${route.mateCallOut}" · ${route.unionName}`}
        actions={
          <>
            <Link to="/report-fare" className="gh-btn gh-btn-secondary">
              Report Fare on {route.code}
            </Link>
            <button
              type="button"
              className="gh-btn gh-btn-primary"
              disabled={!snap.currentUser}
              onClick={async () => {
                if (!snap.currentUser) return;
                const res = await trotroService.toggleSavedRoute({
                  actor: snap.currentUser,
                  label: route.name,
                  originStationId: route.originStationId,
                  destinationStationId: route.destinationStationId,
                  preferredRouteId: route.id,
                });
                await onSavedChange();
                notify('ok', res === 'saved' ? 'Route saved.' : 'Route removed from saved list.');
              }}
            >
              Bookmark Route
            </button>
          </>
        }
      />

      <div className="gh-grid-stats" style={{ marginBottom: '1rem' }}>
        <StatCard
          label="Full Corridor Fare"
          value={activeFare ? formatGHS(activeFare.amountPesewas) : 'Unlisted'}
          hint={activeFare ? `Effective ${formatAccraDate(activeFare.effectiveFrom)}` : ''}
          tone="positive"
        />
        <StatCard
          label="Data Freshness"
          value={freshness.confidence}
          hint={`Verified ${freshness.ageDays}d ago`}
          tone={freshness.confidence === 'HIGH' ? 'positive' : 'warning'}
        />
        <StatCard
          label="Typical Travel Time"
          value={`~${route.estimatedMinutes} mins`}
          hint="Static estimate (not live GPS)"
        />
      </div>

      <div className="gh-card" style={{ marginBottom: '1rem' }}>
        <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Schematic Stop Sequence ({route.corridor})</h2>
        <ol style={{ paddingLeft: '1.25rem', margin: '0.5rem 0' }}>
          {routeStops.map((st) => (
            <li key={st.id} style={{ marginBottom: '0.5rem' }}>
              <Link to={`/stations/${st.stationId}`} style={{ fontWeight: 700 }}>
                {st.stopName}
              </Link>{' '}
              — <span className="gh-hint">Landmark: {st.alightLandmark}</span>{' '}
              {st.isTransferHub && <span className="gh-badge gh-badge-blue">Transfer Hub</span>}
            </li>
          ))}
        </ol>
        {originStn && (
          <p className="gh-hint" style={{ marginTop: '0.75rem' }}>
            Boarding Coordinates:{' '}
            <a href={osmLink(originStn.latitude, originStn.longitude)} target="_blank" rel="noreferrer">
              Open Boarding Bay on OpenStreetMap
            </a>{' '}
            (Map data © OpenStreetMap contributors — tile-free link to conserve mobile data).
          </p>
        )}
      </div>

      {routeSegments.length > 0 && (
        <div className="gh-card">
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Road Segments</h2>
          {routeSegments.map((seg) => (
            <div key={seg.id} style={{ marginBottom: '0.5rem' }}>
              <strong>Segment {seg.sequence}:</strong> {seg.roadVia} ({seg.distanceKm} km · ~
              {seg.typicalMinutes} mins)
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StationDirectoryScreen({
  snap,
  refDate,
}: {
  snap: TrotroSnapshot;
  refDate: string;
}) {
  const [queryText, setQueryText] = useState('');
  const [corridorFilter, setCorridorFilter] = useState('ALL');

  const filtered = snap.stations.filter((s) => {
    if (!s.active) return false;
    if (corridorFilter !== 'ALL' && s.corridor !== corridorFilter) return false;
    const q = queryText.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.localCallName.toLowerCase().includes(q) ||
      s.landmark.toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <PageHeader
        title="Covered Station Directory"
        description="Verified Greater Accra trotro lorry parks, local mate call-names, and landmarks."
      />

      <div className="gh-card" style={{ marginBottom: '1rem' }}>
        <div className="gh-grid-2">
          <div className="gh-field">
            <label htmlFor="stn-q">Search Station or Landmark</label>
            <input
              id="stn-q"
              className="gh-input"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="e.g. Neoplan, Zongo Junction, Footbridge..."
            />
          </div>
          <div className="gh-field">
            <label htmlFor="stn-cor">Filter by Covered Corridor</label>
            <select
              id="stn-cor"
              className="gh-select"
              value={corridorFilter}
              onChange={(e) => setCorridorFilter(e.target.value)}
            >
              <option value="ALL">All 4 Covered Greater Accra Corridors</option>
              {COVERED_CORRIDORS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No Matching Covered Station"
          description="Try clearing your search or selecting All Covered Corridors."
        />
      ) : (
        <div className="gh-grid-2">
          {filtered.map((s) => {
            const fresh = evaluateFareFreshness({
              verifiedAtIso: s.lastVerifiedAt,
              officialPesewas: 100,
              routeFareReports: [],
              referenceDateYmd: refDate,
            });
            return (
              <div key={s.id} className="gh-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <h2 style={{ fontSize: '1.02rem', margin: 0 }}>{s.name}</h2>
                  <span className={confidenceBadgeClass(fresh.confidence)}>
                    {fresh.confidence}
                  </span>
                </div>
                <p style={{ margin: '0.35rem 0', fontWeight: 600 }}>
                  Local Call: &ldquo;{s.localCallName}&rdquo;
                </p>
                <p className="gh-hint" style={{ margin: '0 0 0.5rem' }}>
                  Landmark: {s.landmark} · Verified {formatAccraDate(s.lastVerifiedAt)}
                </p>
                <Link to={`/stations/${s.id}`} className="gh-btn gh-btn-secondary">
                  Inspect Departing Bays
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function StationDetailsScreen({
  snap,
  stationMap,
  refDate,
}: {
  snap: TrotroSnapshot;
  stationMap: Map<string, TrotroSnapshot['stations'][number]>;
  refDate: string;
}) {
  const { stationId } = useParams();
  const station = stationId ? stationMap.get(stationId) : undefined;

  if (!station) {
    return (
      <EmptyState
        title="Station Not Found"
        description="Return to the covered station directory."
        action={
          <Link to="/stations" className="gh-btn gh-btn-primary">
            Station Directory
          </Link>
        }
      />
    );
  }

  const servingStopRouteIds = new Set(
    snap.stops.filter((st) => st.stationId === station.id).map((st) => st.routeId)
  );
  const servingRoutes = snap.routes.filter(
    (r) =>
      r.active &&
      (r.originStationId === station.id ||
        r.destinationStationId === station.id ||
        servingStopRouteIds.has(r.id))
  );

  const stFresh = evaluateFareFreshness({
    verifiedAtIso: station.lastVerifiedAt,
    officialPesewas: 100,
    routeFareReports: [],
    referenceDateYmd: refDate,
  });

  return (
    <div>
      <PageHeader
        title={station.name}
        description={`Local Name: "${station.localCallName}" · ${station.corridor}`}
        actions={
          <Link to="/search" className="gh-btn gh-btn-primary">
            Plan Journey From Here
          </Link>
        }
      />

      <div className="gh-card" style={{ marginBottom: '1rem' }}>
        <p style={{ margin: '0 0 0.4rem' }}>
          <strong>Landmark:</strong> {station.landmark}
        </p>
        <p style={{ margin: '0 0 0.4rem' }}>
          <strong>Coverage Status:</strong>{' '}
          <span className="gh-badge gh-badge-green">Covered Greater Accra Hub</span>{' '}
          <span className={confidenceBadgeClass(stFresh.confidence)}>
            Verified {formatAccraDate(station.lastVerifiedAt)}
          </span>
        </p>
        <p className="gh-hint" style={{ margin: 0 }}>
          Map Reference:{' '}
          <a href={osmLink(station.latitude, station.longitude)} target="_blank" rel="noreferrer">
            View {station.localCallName} on OpenStreetMap ({station.latitude.toFixed(4)},{' '}
            {station.longitude.toFixed(4)})
          </a>{' '}
          — © OpenStreetMap contributors.
        </p>
      </div>

      <div className="gh-card">
        <h2 style={{ fontSize: '1.05rem', marginTop: 0 }}>
          Routes Boarding or Stopping Here ({servingRoutes.length})
        </h2>
        {servingRoutes.map((r) => (
          <div
            key={r.id}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem',
              padding: '0.6rem 0',
              borderBottom: '1px solid var(--gh-border)',
            }}
          >
            <div>
              <strong>
                <Bus size={15} style={{ verticalAlign: 'middle' }} /> {r.code}: {r.name}
              </strong>
              <div className="gh-hint">Mate Call-Out: &ldquo;{r.mateCallOut}&rdquo;</div>
            </div>
            <Link to={`/routes/${r.id}`} className="gh-btn gh-btn-secondary">
              View Stops & Fare
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}

function FareGuideScreen({
  snap,
  routeMap,
  refDate,
}: {
  snap: TrotroSnapshot;
  routeMap: Map<string, TrotroSnapshot['routes'][number]>;
  refDate: string;
}) {
  return (
    <div>
      <PageHeader
        title="Effective Trotro Fare Guide (GHS)"
        description="Stored in integer pesewas with effective dates and community conflict alerts."
        actions={
          <Link to="/report-fare" className="gh-btn gh-btn-primary">
            Report Fare Difference
          </Link>
        }
      />

      <div style={{ display: 'grid', gap: '0.75rem' }}>
        {snap.fares
          .filter((f) => f.active)
          .map((f) => {
            const route = routeMap.get(f.routeId);
            const freshness = evaluateFareFreshness({
              verifiedAtIso: f.verifiedAt,
              officialPesewas: f.amountPesewas,
              routeFareReports: snap.fareReports.filter((r) => r.routeId === f.routeId),
              referenceDateYmd: refDate,
            });
            return (
              <div key={f.id} className="gh-card">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.5rem',
                  }}
                >
                  <div>
                    <strong>{route ? `${route.code}: ${route.name}` : f.routeId}</strong>
                    <div className="gh-hint">
                      Source: {f.source} · Effective {formatAccraDate(f.effectiveFrom)} · Last verified{' '}
                      {formatAccraDate(f.verifiedAt)}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '1.2rem', fontWeight: 800 }}>
                      {formatGHS(f.amountPesewas)}
                    </div>
                    <span className={confidenceBadgeClass(freshness.confidence)}>
                      {confidenceLabel(freshness.confidence)}
                    </span>
                  </div>
                </div>
                {freshness.conflictingReportedPesewas && (
                  <div className="gh-alert gh-alert-warning" style={{ marginTop: '0.5rem' }}>
                    Conflicting Community Report (Not Official): Commuter reported{' '}
                    <strong>{formatGHS(freshness.conflictingReportedPesewas)}</strong>. Awaiting moderator verification.
                  </div>
                )}
              </div>
            );
          })}
      </div>
    </div>
  );
}

function ReportFareScreen({
  snap,
  onSubmitted,
  notify,
}: {
  snap: TrotroSnapshot;
  onSubmitted: () => Promise<void>;
  notify: (t: 'ok' | 'err', msg: string) => void;
}) {
  const [routeId, setRouteId] = useState(snap.routes[0]?.id ?? '');
  const [ghsAmount, setGhsAmount] = useState('8.50');
  const [mateNote, setMateNote] = useState('');
  const [submissionKey] = useState(() => generateRandomId('sub'));
  const [busy, setBusy] = useState(false);

  if (!snap.currentUser) {
    return (
      <EmptyState
        title="Sign In Required to Submit Fare Reports"
        description="Sign in as a passenger or contributor so community fare reports remain accountable."
        action={
          <Link to="/login" className="gh-btn gh-btn-primary">
            Sign In
          </Link>
        }
      />
    );
  }

  return (
    <div style={{ maxWidth: 580, margin: '0 auto' }}>
      <PageHeader
        title="Report Paid Trotro Fare"
        description="Labelled 'Community Report — Not Official' until verified by a corridor moderator."
      />
      <div className="gh-card">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const route = snap.routes.find((r) => r.id === routeId);
            if (!route || !snap.currentUser) return;
            setBusy(true);
            try {
              const pesewas = parseGHSToPesewas(ghsAmount);
              await trotroService.submitFareReport({
                actor: snap.currentUser,
                route,
                reportedPesewas: pesewas,
                mateNote,
                submissionKey,
              });
              await onSubmitted();
            } catch (err) {
              notify('err', err instanceof Error ? err.message : 'Could not submit fare report.');
            } finally {
              setBusy(false);
            }
          }}
          className="gh-form-grid"
        >
          <div className="gh-field">
            <label htmlFor="rf-route">Trotro Route</label>
            <select
              id="rf-route"
              className="gh-select"
              value={routeId}
              onChange={(e) => setRouteId(e.target.value)}
            >
              {snap.routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code}: {r.name}
                </option>
              ))}
            </select>
          </div>

          <div className="gh-field">
            <label htmlFor="rf-amt">Fare Paid (GHS)</label>
            <input
              id="rf-amt"
              className="gh-input"
              inputMode="decimal"
              value={ghsAmount}
              onChange={(e) => setGhsAmount(e.target.value)}
              placeholder="e.g. 8.50"
              required
            />
          </div>

          <div className="gh-field">
            <label htmlFor="rf-note">Boarding Bay / Union Tariff Note</label>
            <textarea
              id="rf-note"
              className="gh-textarea"
              rows={3}
              value={mateNote}
              onChange={(e) => setMateNote(e.target.value)}
              placeholder="e.g. Paid GHS 8.50 at Circle Neoplan Bay 2, GPRTU tariff sticker displayed."
              required
            />
          </div>

          <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>
            {busy ? 'Submitting...' : 'Submit Community Fare Report'}
          </button>
        </form>
      </div>
    </div>
  );
}

function ReportRouteConditionScreen({
  snap,
  onSubmitted,
  notify,
}: {
  snap: TrotroSnapshot;
  onSubmitted: () => Promise<void>;
  notify: (t: 'ok' | 'err', msg: string) => void;
}) {
  const [routeId, setRouteId] = useState(snap.routes[0]?.id ?? '');
  const [stationId, setStationId] = useState<string>(snap.stations[0]?.id ?? '');
  const [reportType, setReportType] = useState<RouteConditionType>('HEAVY_TRAFFIC');
  const [summary, setSummary] = useState('');
  const [submissionKey] = useState(() => generateRandomId('sub'));
  const [busy, setBusy] = useState(false);

  if (!snap.currentUser) {
    return (
      <EmptyState
        title="Sign In Required to Report Route Conditions"
        description="Sign in to share road diversions, queue delays, or bay relocations."
        action={
          <Link to="/login" className="gh-btn gh-btn-primary">
            Sign In
          </Link>
        }
      />
    );
  }

  return (
    <div style={{ maxWidth: 580, margin: '0 auto' }}>
      <PageHeader
        title="Report Route Change or Condition"
        description="Helps fellow passengers plan around traffic, flooding, or temporary bay shifts."
      />
      <div className="gh-card">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!snap.currentUser) return;
            setBusy(true);
            try {
              await trotroService.submitRouteConditionReport({
                actor: snap.currentUser,
                routeId,
                stationId: stationId || null,
                reportType,
                summary,
                submissionKey,
              });
              await onSubmitted();
            } catch (err) {
              notify('err', err instanceof Error ? err.message : 'Submission failed.');
            } finally {
              setBusy(false);
            }
          }}
          className="gh-form-grid"
        >
          <div className="gh-field">
            <label htmlFor="rc-route">Affected Route</label>
            <select
              id="rc-route"
              className="gh-select"
              value={routeId}
              onChange={(e) => setRouteId(e.target.value)}
            >
              {snap.routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code}: {r.name}
                </option>
              ))}
            </select>
          </div>

          <div className="gh-field">
            <label htmlFor="rc-stn">Nearest Covered Station (Optional)</label>
            <select
              id="rc-stn"
              className="gh-select"
              value={stationId}
              onChange={(e) => setStationId(e.target.value)}
            >
              <option value="">En route between stations</option>
              {snap.stations.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="gh-field">
            <label htmlFor="rc-type">Condition Type</label>
            <select
              id="rc-type"
              className="gh-select"
              value={reportType}
              onChange={(e) => setReportType(e.target.value as RouteConditionType)}
            >
              <option value="HEAVY_TRAFFIC">Heavy Traffic / Gridlock</option>
              <option value="LONG_QUEUE">Long Passenger Queue at Bay</option>
              <option value="DIVERSION">Police / Roadworks Diversion</option>
              <option value="FLOODING">Rainwater / Drain Flooding</option>
              <option value="BAY_MOVED">Loading Bay Relocated</option>
            </select>
          </div>

          <div className="gh-field">
            <label htmlFor="rc-sum">What should passengers know?</label>
            <textarea
              id="rc-sum"
              className="gh-textarea"
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="e.g. Roadworks under Circle Overhead; Kasoa cars loading 80m west by VIP."
              required
            />
          </div>

          <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>
            {busy ? 'Posting...' : 'Post Community Condition Report'}
          </button>
        </form>
      </div>
    </div>
  );
}

function SavedRoutesScreen({
  snap,
  stationMap,
  onChanged,
  notify,
}: {
  snap: TrotroSnapshot;
  stationMap: Map<string, TrotroSnapshot['stations'][number]>;
  onChanged: () => Promise<void>;
  notify: (t: 'ok' | 'err', msg: string) => void;
}) {
  if (!snap.currentUser) {
    return (
      <EmptyState
        title="Sign In to View Saved Routes"
        description="Your saved routes are strictly private to your commuter account."
        action={
          <Link to="/login" className="gh-btn gh-btn-primary">
            Sign In
          </Link>
        }
      />
    );
  }

  return (
    <div>
      <PageHeader
        title="My Saved Commutes"
        description="Private to your account — even corridor moderators cannot read your saved routes."
      />
      {snap.savedRoutes.length === 0 ? (
        <EmptyState
          title="No Saved Routes Yet"
          description="Search between two stations and tap Save Route for one-tap access."
          action={
            <Link to="/search" className="gh-btn gh-btn-primary">
              Find a Route
            </Link>
          }
        />
      ) : (
        <div style={{ display: 'grid', gap: '0.75rem' }}>
          {snap.savedRoutes.map((sr) => {
            const orig = stationMap.get(sr.originStationId);
            const dest = stationMap.get(sr.destinationStationId);
            return (
              <div key={sr.id} className="gh-card">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.5rem',
                  }}
                >
                  <div>
                    <strong>{sr.label}</strong>
                    <div className="gh-hint">
                      {orig?.name ?? sr.originStationId} {'->'} {dest?.name ?? sr.destinationStationId}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.45rem' }}>
                    <Link
                      to={`/results?from=${encodeURIComponent(sr.originStationId)}&to=${encodeURIComponent(sr.destinationStationId)}`}
                      className="gh-btn gh-btn-primary"
                    >
                      Open Route
                    </Link>
                    <button
                      type="button"
                      className="gh-btn gh-btn-danger"
                      onClick={async () => {
                        if (!snap.currentUser) return;
                        await trotroService.toggleSavedRoute({
                          actor: snap.currentUser,
                          label: sr.label,
                          originStationId: sr.originStationId,
                          destinationStationId: sr.destinationStationId,
                          preferredRouteId: sr.preferredRouteId,
                        });
                        await onChanged();
                        notify('ok', 'Removed saved commute.');
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CommunityReportsScreen({
  snap,
  routeMap,
}: {
  snap: TrotroSnapshot;
  routeMap: Map<string, TrotroSnapshot['routes'][number]>;
}) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'pending_review' | 'verified' | 'disputed'>('ALL');

  const fareList = snap.fareReports.filter(
    (r) => statusFilter === 'ALL' || r.status === statusFilter
  );
  const condList = snap.routeReports.filter(
    (r) => statusFilter === 'ALL' || r.status === statusFilter
  );

  return (
    <div>
      <PageHeader
        title="Community Fare & Route Reports"
        description="Unverified submissions are clearly marked 'Community Report — Not Official'. Conflicting data is never hidden."
        actions={
          <select
            aria-label="Filter community reports by verification status"
            className="gh-select"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(
                e.target.value as 'ALL' | 'pending_review' | 'verified' | 'disputed'
              )
            }
          >
            <option value="ALL">All Statuses</option>
            <option value="pending_review">Pending Moderator Review</option>
            <option value="verified">Moderator Verified</option>
            <option value="disputed">Disputed / Outdated</option>
          </select>
        }
      />

      <div className="gh-grid-2">
        <div className="gh-card">
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Fare Reports ({fareList.length})</h2>
          {fareList.map((fr) => (
            <div
              key={fr.id}
              style={{
                borderBottom: '1px solid var(--gh-border)',
                paddingBottom: '0.65rem',
                marginBottom: '0.65rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.4rem' }}>
                <strong>{routeMap.get(fr.routeId)?.name ?? fr.routeId}</strong>
                <strong>{formatGHS(fr.reportedPesewas)}</strong>
              </div>
              <span
                className={`gh-badge ${
                  fr.status === 'verified'
                    ? 'gh-badge-green'
                    : fr.status === 'disputed'
                      ? 'gh-badge-red'
                      : 'gh-badge-amber'
                }`}
              >
                {fr.status === 'verified'
                  ? 'Moderator Verified'
                  : fr.status === 'disputed'
                    ? 'Disputed'
                    : 'Community Report — Not Official'}
              </span>
              <p style={{ margin: '0.35rem 0', fontSize: '0.9rem' }}>{fr.mateNote}</p>
              <div className="gh-hint">
                By {fr.reporterName} · {formatAccraDateTime(fr.createdAt)}
                {fr.moderationNote ? ` · Mod Note: ${fr.moderationNote}` : ''}
              </div>
            </div>
          ))}
        </div>

        <div className="gh-card">
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Route Conditions ({condList.length})</h2>
          {condList.map((rr) => (
            <div
              key={rr.id}
              style={{
                borderBottom: '1px solid var(--gh-border)',
                paddingBottom: '0.65rem',
                marginBottom: '0.65rem',
              }}
            >
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                <span className="gh-badge gh-badge-blue">{rr.reportType}</span>
                <span
                  className={`gh-badge ${
                    rr.status === 'verified' ? 'gh-badge-green' : 'gh-badge-amber'
                  }`}
                >
                  {rr.status === 'verified'
                    ? 'Moderator Verified'
                    : 'Community Report — Not Official'}
                </span>
              </div>
              <div style={{ fontWeight: 700, marginTop: '0.25rem' }}>
                {routeMap.get(rr.routeId)?.name ?? rr.routeId}
              </div>
              <p style={{ margin: '0.25rem 0', fontSize: '0.9rem' }}>{rr.summary}</p>
              <div className="gh-hint">
                By {rr.reporterName} · {formatAccraDateTime(rr.createdAt)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ProfileScreen({
  snap,
  onSignOut,
  onSwitchDemo,
  onResetDemo,
}: {
  snap: TrotroSnapshot;
  onSignOut: () => Promise<void>;
  onSwitchDemo: (uid: string) => void;
  onResetDemo: () => Promise<void>;
}) {
  if (!snap.currentUser) {
    return <Navigate to="/login" replace />;
  }

  const myFareCount = snap.fareReports.filter(
    (r) => r.reporterUid === snap.currentUser?.uid
  ).length;
  const myCondCount = snap.routeReports.filter(
    (r) => r.reporterUid === snap.currentUser?.uid
  ).length;

  return (
    <div style={{ maxWidth: 620, margin: '0 auto' }}>
      <PageHeader
        title="Commuter Profile & Privacy"
        description="Minimal personal data stored in line with Ghana's Data Protection Act, 2012 (Act 843)."
      />
      <div className="gh-card" style={{ marginBottom: '1rem' }}>
        <p style={{ margin: '0 0 0.4rem' }}>
          <strong>Full Name:</strong> {snap.currentUser.fullName}
        </p>
        <p style={{ margin: '0 0 0.4rem' }}>
          <strong>Email:</strong> {snap.currentUser.email}
        </p>
        <p style={{ margin: '0 0 0.4rem' }}>
          <strong>Role:</strong> <span className="gh-badge gh-badge-green">{snap.currentUser.role}</span>
        </p>
        <p style={{ margin: '0 0 0.8rem' }}>
          <strong>Usual Corridor:</strong> {snap.currentUser.homeCorridor}
        </p>
        <p className="gh-hint">
          Submitted Reports: {myFareCount} fare report(s), {myCondCount} route condition report(s),{' '}
          {snap.savedRoutes.length} private saved route(s).
        </p>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.8rem' }}>
          <button type="button" className="gh-btn gh-btn-danger" onClick={onSignOut}>
            Sign Out
          </button>
          {!trotroService.isFirebaseConfigured() && (
            <button type="button" className="gh-btn gh-btn-secondary" onClick={onResetDemo}>
              Reset Greater Accra Seed Data
            </button>
          )}
        </div>
      </div>

      {!trotroService.isFirebaseConfigured() && (
        <div className="gh-card">
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Demo Role Switcher</h2>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="gh-btn gh-btn-secondary"
              onClick={() => onSwitchDemo('usr_kweku_passenger')}
            >
              Passenger
            </button>
            <button
              type="button"
              className="gh-btn gh-btn-secondary"
              onClick={() => onSwitchDemo('usr_mensah_mod')}
            >
              Corridor Moderator
            </button>
            <button
              type="button"
              className="gh-btn gh-btn-secondary"
              onClick={() => onSwitchDemo('usr_naa_admin')}
            >
              Administrator
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminEditorScreen({
  snap,
  routeMap,
  onUpdated,
  notify,
}: {
  snap: TrotroSnapshot;
  routeMap: Map<string, TrotroSnapshot['routes'][number]>;
  onUpdated: () => Promise<void>;
  notify: (t: 'ok' | 'err', msg: string) => void;
}) {
  const [stnName, setStnName] = useState('');
  const [stnLocal, setStnLocal] = useState('');
  const [stnCorridor, setStnCorridor] = useState<string>(COVERED_CORRIDORS[0]);
  const [stnLandmark, setStnLandmark] = useState('');

  const [rteCode, setRteCode] = useState('ACC-510');
  const [rteCall, setRteCall] = useState('');
  const [rteOrig, setRteOrig] = useState(snap.stations[0]?.id ?? '');
  const [rteDest, setRteDest] = useState(snap.stations[2]?.id ?? '');
  const [rteFareGhs, setRteFareGhs] = useState('7.00');
  const [rteMins, setRteMins] = useState('30');

  const pendingFares = snap.fareReports.filter((r) => r.status === 'pending_review');
  const pendingConds = snap.routeReports.filter((r) => r.status === 'pending_review');

  return (
    <div>
      <PageHeader
        title="Admin Route Editor & Moderation Queue"
        description="Verify community fare/route reports, publish official corridor fares, and review audit logs."
      />

      <div className="gh-grid-2" style={{ marginBottom: '1rem' }}>
        <div className="gh-card">
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>
            Pending Fare Reports ({pendingFares.length})
          </h2>
          {pendingFares.length === 0 ? (
            <p className="gh-hint">All community fare reports have been reviewed.</p>
          ) : (
            pendingFares.map((fr) => (
              <div
                key={fr.id}
                style={{
                  borderBottom: '1px solid var(--gh-border)',
                  paddingBottom: '0.7rem',
                  marginBottom: '0.7rem',
                }}
              >
                <strong>
                  {routeMap.get(fr.routeId)?.name ?? fr.routeId} — {formatGHS(fr.reportedPesewas)}
                </strong>
                <p style={{ margin: '0.25rem 0', fontSize: '0.88rem' }}>{fr.mateNote}</p>
                <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="gh-btn gh-btn-primary"
                    onClick={async () => {
                      if (!snap.currentUser) return;
                      await trotroService.moderateFareReport({
                        actor: snap.currentUser,
                        isModeratorOrAdmin: snap.isModeratorOrAdmin,
                        report: fr,
                        nextStatus: 'verified',
                        moderationNote: 'Verified & promoted to official corridor tariff',
                        promoteOfficialFare: true,
                      });
                      await onUpdated();
                      notify('ok', 'Fare verified and official route tariff updated.');
                    }}
                  >
                    Verify & Update Tariff
                  </button>
                  <button
                    type="button"
                    className="gh-btn gh-btn-danger"
                    onClick={async () => {
                      if (!snap.currentUser) return;
                      await trotroService.moderateFareReport({
                        actor: snap.currentUser,
                        isModeratorOrAdmin: snap.isModeratorOrAdmin,
                        report: fr,
                        nextStatus: 'disputed',
                        moderationNote: 'Unauthorised overcharge — GPRTU union tariff unchanged',
                        promoteOfficialFare: false,
                      });
                      await onUpdated();
                      notify('ok', 'Marked fare report as Disputed.');
                    }}
                  >
                    Mark Disputed
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="gh-card">
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>
            Pending Route Conditions ({pendingConds.length})
          </h2>
          {pendingConds.length === 0 ? (
            <p className="gh-hint">No pending route condition alerts.</p>
          ) : (
            pendingConds.map((rr) => (
              <div
                key={rr.id}
                style={{
                  borderBottom: '1px solid var(--gh-border)',
                  paddingBottom: '0.7rem',
                  marginBottom: '0.7rem',
                }}
              >
                <strong>
                  [{rr.reportType}] {routeMap.get(rr.routeId)?.name ?? rr.routeId}
                </strong>
                <p style={{ margin: '0.25rem 0', fontSize: '0.88rem' }}>{rr.summary}</p>
                <div style={{ display: 'flex', gap: '0.45rem' }}>
                  <button
                    type="button"
                    className="gh-btn gh-btn-primary"
                    onClick={async () => {
                      if (!snap.currentUser) return;
                      await trotroService.moderateRouteReport({
                        actor: snap.currentUser,
                        isModeratorOrAdmin: snap.isModeratorOrAdmin,
                        report: rr,
                        nextStatus: 'verified',
                        moderationNote: 'Confirmed with corridor station master',
                      });
                      await onUpdated();
                      notify('ok', 'Route condition verified.');
                    }}
                  >
                    Verify Alert
                  </button>
                  <button
                    type="button"
                    className="gh-btn gh-btn-secondary"
                    onClick={async () => {
                      if (!snap.currentUser) return;
                      await trotroService.moderateRouteReport({
                        actor: snap.currentUser,
                        isModeratorOrAdmin: snap.isModeratorOrAdmin,
                        report: rr,
                        nextStatus: 'resolved',
                        moderationNote: 'Cleared / normal operations resumed',
                      });
                      await onUpdated();
                      notify('ok', 'Marked condition resolved.');
                    }}
                  >
                    Mark Resolved
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="gh-grid-2" style={{ marginBottom: '1rem' }}>
        <div className="gh-card">
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Add Covered Station</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!snap.currentUser) return;
              try {
                await trotroService.createStationAndRouteAdmin({
                  actor: snap.currentUser,
                  isModeratorOrAdmin: snap.isModeratorOrAdmin,
                  stationName: stnName,
                  localCallName: stnLocal,
                  corridor: stnCorridor,
                  landmark: stnLandmark,
                  latitude: 5.59,
                  longitude: -0.2,
                });
                setStnName('');
                setStnLocal('');
                setStnLandmark('');
                await onUpdated();
                notify('ok', 'Added new covered station.');
              } catch (err) {
                notify('err', err instanceof Error ? err.message : 'Failed to add station.');
              }
            }}
            className="gh-form-grid"
          >
            <div className="gh-field">
              <label htmlFor="adm-stn-name">Station Name</label>
              <input
                id="adm-stn-name"
                className="gh-input"
                value={stnName}
                onChange={(e) => setStnName(e.target.value)}
                placeholder="e.g. Legon Okponglo Bus Stop"
                required
              />
            </div>
            <div className="gh-field">
              <label htmlFor="adm-stn-local">Local Mate Call Name</label>
              <input
                id="adm-stn-local"
                className="gh-input"
                value={stnLocal}
                onChange={(e) => setStnLocal(e.target.value)}
                placeholder="e.g. Okponglo / Legon Stadium"
              />
            </div>
            <div className="gh-field">
              <label htmlFor="adm-stn-cor">Covered Corridor</label>
              <select
                id="adm-stn-cor"
                className="gh-select"
                value={stnCorridor}
                onChange={(e) => setStnCorridor(e.target.value)}
              >
                {COVERED_CORRIDORS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="gh-field">
              <label htmlFor="adm-stn-lm">Landmark</label>
              <input
                id="adm-stn-lm"
                className="gh-input"
                value={stnLandmark}
                onChange={(e) => setStnLandmark(e.target.value)}
                placeholder="e.g. Opposite University of Ghana Sports Stadium"
                required
              />
            </div>
            <button type="submit" className="gh-btn gh-btn-primary">
              Publish Covered Station
            </button>
          </form>
        </div>

        <div className="gh-card">
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Publish Route & Effective Fare</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!snap.currentUser) return;
              const orig = snap.stations.find((s) => s.id === rteOrig);
              const dest = snap.stations.find((s) => s.id === rteDest);
              if (!orig || !dest) return;
              try {
                const pesewas = parseGHSToPesewas(rteFareGhs);
                await trotroService.createRouteWithEffectiveFareAdmin({
                  actor: snap.currentUser,
                  isModeratorOrAdmin: snap.isModeratorOrAdmin,
                  code: rteCode,
                  mateCallOut: rteCall,
                  origin: orig,
                  destination: dest,
                  unionName: 'GPRTU Greater Accra',
                  estimatedMinutes: Number(rteMins) || 30,
                  farePesewas: pesewas,
                });
                await onUpdated();
                notify('ok', 'Published route, stops, segment, and effective fare.');
              } catch (err) {
                notify('err', err instanceof Error ? err.message : 'Failed to publish route.');
              }
            }}
            className="gh-form-grid"
          >
            <div className="gh-grid-2">
              <div className="gh-field">
                <label htmlFor="adm-rte-code">Route Code</label>
                <input
                  id="adm-rte-code"
                  className="gh-input"
                  value={rteCode}
                  onChange={(e) => setRteCode(e.target.value)}
                  required
                />
              </div>
              <div className="gh-field">
                <label htmlFor="adm-rte-fare">Effective Fare (GHS)</label>
                <input
                  id="adm-rte-fare"
                  className="gh-input"
                  value={rteFareGhs}
                  onChange={(e) => setRteFareGhs(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="gh-field">
              <label htmlFor="adm-rte-orig">Origin Station</label>
              <select
                id="adm-rte-orig"
                className="gh-select"
                value={rteOrig}
                onChange={(e) => setRteOrig(e.target.value)}
              >
                {snap.stations.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="gh-field">
              <label htmlFor="adm-rte-dest">Destination Station</label>
              <select
                id="adm-rte-dest"
                className="gh-select"
                value={rteDest}
                onChange={(e) => setRteDest(e.target.value)}
              >
                {snap.stations.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="gh-grid-2">
              <div className="gh-field">
                <label htmlFor="adm-rte-call">Mate Call-Out</label>
                <input
                  id="adm-rte-call"
                  className="gh-input"
                  value={rteCall}
                  onChange={(e) => setRteCall(e.target.value)}
                  placeholder="e.g. Madina! Zongo!"
                  required
                />
              </div>
              <div className="gh-field">
                <label htmlFor="adm-rte-mins">Est. Minutes</label>
                <input
                  id="adm-rte-mins"
                  type="number"
                  min={5}
                  max={300}
                  className="gh-input"
                  value={rteMins}
                  onChange={(e) => setRteMins(e.target.value)}
                  required
                />
              </div>
            </div>
            <button type="submit" className="gh-btn gh-btn-primary">
              Publish Route & Tariff
            </button>
          </form>
        </div>
      </div>

      <div className="gh-card">
        <h2 style={{ fontSize: '1rem', marginTop: 0 }}>
          Append-Only Moderation Audit Log ({snap.auditLogs.length})
        </h2>
        {snap.auditLogs.map((a) => (
          <div
            key={a.id}
            style={{
              padding: '0.45rem 0',
              borderBottom: '1px solid var(--gh-border)',
              fontSize: '0.88rem',
            }}
          >
            <strong>{a.action}</strong> on <code>{a.targetCollection}/{a.targetId}</code> — {a.details}{' '}
            <span className="gh-hint">
              ({a.actorName} · {formatAccraDateTime(a.createdAt)})
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
