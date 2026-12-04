import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BrowserRouter, HashRouter,
  Link,
  Route,
  Routes,
  useParams,
} from 'react-router-dom';
import {
  BookCheck,
  Building2,
  Calculator,
  CheckSquare,
  FileCheck2,
  History,
  Home,
  LogIn,
  MessageSquareQuote,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { AppShell, EmptyState, StatCard } from '@ghana-apps/core';
import {
  computeStatutoryFeeSelectionTotal,
  formatVerifiedStatutoryFee,
} from './domain/govGuideEngine';
import { DEMO_GOV_USERS } from './data/seedData';
import { getFirebaseBundle } from './services/firebaseClient';
import {
  fetchGovWorkspace,
  isStaffRole,
  resetDemoGovState,
  setDemoGovUser,
  submitChangeSuggestion,
  toggleChecklistRequirement,
  verifyAndPublishGuide,
  type GovWorkspaceSnapshot,
} from './services/govService';
import {
  answerFromApprovedKnowledgeBase,
  isGovGuideAiEnabled,
} from './services/groundedGuideAiService';

const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter;

function VerificationBanner() {
  return (
    <div
      role="note"
      style={{
        background: '#EFF6FF',
        border: '1px solid #60A5FA',
        borderRadius: 12,
        padding: '10px 14px',
        marginBottom: 14,
        fontSize: '0.84rem',
        color: '#1E3A8A',
      }}
    >
      <strong>Verified Civic Knowledge Policy:</strong> GovGuide GH publishes only verified
      statutory guides showing their official source and <code>lastVerifiedDate</code>. Any
      unconfirmed fee, requirement, or office is explicitly labelled{' '}
      <strong>&ldquo;not yet verified&rdquo;</strong> — never guessed or fabricated.
    </div>
  );
}

function HomeScreen({ workspace }: { workspace: GovWorkspaceSnapshot }) {
  const [search, setSearch] = useState('');
  const published = workspace.services.filter(
    (s) => s.isPublished && s.verificationStatus === 'VERIFIED',
  );

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return published;
    return published.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.agencyName.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q),
    );
  }, [published, search]);

  return (
    <div className="gh-stack">
      <VerificationBanner />
      <section className="gh-card" style={{ background: '#1E293B', color: '#FFFFFF' }}>
        <h2 style={{ margin: 0 }}>Official Ghana Government Services Guide</h2>
        <p style={{ margin: '6px 0 12px', fontSize: '0.88rem', opacity: 0.9 }}>
          Passports, Ghana Card (NIA), ORC Business Registration, DVLA, NHIS &amp; statutory fees.
        </p>
        <input
          aria-label="Search verified government services"
          className="gh-input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search Passport, Ghana Card, Business Registration..."
          style={{ color: '#0F172A' }}
        />
      </section>

      <div className="gh-grid-2">
        <StatCard
          label="Published Verified Guides"
          value={String(published.length)}
          hint="Source-cited & date-stamped"
        />
        <StatCard
          label="Grounded Q&A Guardrail"
          value="Strict KB Only"
          hint="Refuses fabrication outside approved guides"
        />
      </div>

      <section className="gh-card">
        <h3 style={{ marginTop: 0 }}>Verified Public Service Guides</h3>
        {matches.length === 0 ? (
          <EmptyState
            title="not yet verified"
            description="No verified public service guide matches your search yet. Ask in the Grounded Assistant or suggest a guide for review."
          />
        ) : (
          <div className="gh-stack">
            {matches.map((s) => (
              <div
                key={s.id}
                style={{ border: '1px solid #E2E8F0', borderRadius: 12, padding: 14 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{s.title}</strong>
                  <span className="gh-badge gh-badge-green">
                    Verified: {s.lastVerifiedDate}
                  </span>
                </div>
                <div style={{ fontSize: '0.84rem', color: '#475569', marginTop: 4 }}>
                  {s.agencyName} • Source: {s.sourceCitation}
                </div>
                <p style={{ fontSize: '0.88rem', margin: '8px 0' }}>{s.summary}</p>
                <Link to={`/service/${s.id}`} className="gh-btn gh-btn-primary">
                  View Requirements, Fees &amp; Steps
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function ServicesCatalogueScreen({ workspace }: { workspace: GovWorkspaceSnapshot }) {
  const published = workspace.services.filter(
    (s) => s.isPublished && s.verificationStatus === 'VERIFIED',
  );
  return (
    <div className="gh-stack">
      <VerificationBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>All Verified Public Services ({published.length})</h2>
        <div className="gh-stack">
          {published.map((s) => (
            <div key={s.id} style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: 12 }}>
              <Link to={`/service/${s.id}`}>
                <strong>{s.title}</strong>
              </Link>
              <div style={{ fontSize: '0.84rem', color: '#475569', marginTop: 4 }}>
                {s.agencyName} • Last Verified: <strong>{s.lastVerifiedDate}</strong>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function ServiceDetailScreen({
  workspace,
  onRefresh,
}: {
  workspace: GovWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const { id } = useParams<{ id: string }>();
  const service =
    workspace.services.find((s) => s.id === id) ??
    workspace.services.find((s) => s.isPublished);

  if (!service) {
    return <EmptyState title="not yet verified" description="Service guide not yet verified." />;
  }

  const svcFees = workspace.fees.filter((f) => f.serviceId === service.id);
  const svcOffices = workspace.offices.filter((o) => o.serviceId === service.id);
  const checklist = workspace.checklists.find((c) => c.serviceId === service.id);

  return (
    <div className="gh-stack">
      <VerificationBanner />
      <section className="gh-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h2 style={{ margin: 0 }}>{service.title}</h2>
            <div style={{ fontSize: '0.86rem', color: '#475569', marginTop: 4 }}>
              Agency: <strong>{service.agencyName}</strong>
            </div>
          </div>
          <span className="gh-badge gh-badge-green">
            {service.verificationStatus === 'VERIFIED'
              ? `Last Verified: ${service.lastVerifiedDate}`
              : 'not yet verified'}
          </span>
        </div>

        <div
          style={{
            marginTop: 12,
            padding: 10,
            borderRadius: 8,
            background: '#F8FAFC',
            border: '1px solid #CBD5E1',
            fontSize: '0.84rem',
          }}
        >
          <div>
            <strong>Official Source:</strong> {service.sourceCitation || 'not yet verified'}
          </div>
          <div style={{ marginTop: 4 }}>
            <strong>Official Portal Link:</strong>{' '}
            <a href={service.officialPortalUrl} target="_blank" rel="noreferrer">
              {service.officialPortalUrl}
            </a>
          </div>
        </div>
      </section>

      <section className="gh-card">
        <h3 style={{ marginTop: 0 }}>Verified Requirements (Tap to Track Readiness)</h3>
        <div className="gh-stack">
          {service.requirements.map((req, idx) => {
            const done = checklist?.completedItems.includes(req) ?? false;
            return (
              <label
                key={idx}
                style={{
                  display: 'flex',
                  gap: 10,
                  alignItems: 'center',
                  minHeight: 44,
                  borderBottom: '1px solid #F1F5F9',
                }}
              >
                <input
                  type="checkbox"
                  checked={done}
                  onChange={async () => {
                    await toggleChecklistRequirement(workspace.currentUser, service.id, req);
                    await onRefresh();
                  }}
                />
                <span>{req}</span>
              </label>
            );
          })}
        </div>
      </section>

      <section className="gh-card">
        <h3 style={{ marginTop: 0 }}>Statutory Fees (GHS)</h3>
        <div className="gh-stack">
          {svcFees.map((f) => (
            <div key={f.id} style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <strong>{f.tierLabel}</strong>
                <strong>{formatVerifiedStatutoryFee(f)}</strong>
              </div>
              <div style={{ fontSize: '0.82rem', color: '#64748B', marginTop: 4 }}>
                Source: {f.sourceCitation} • Verified: {f.lastVerifiedDate || 'not yet verified'}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="gh-card">
        <h3 style={{ marginTop: 0 }}>Step-by-Step Application Process</h3>
        <ol style={{ margin: 0, paddingLeft: 20, lineHeight: 1.6 }}>
          {service.steps.map((st, idx) => (
            <li key={idx}>{st}</li>
          ))}
        </ol>
      </section>

      <section className="gh-card">
        <h3 style={{ marginTop: 0 }}>Verified Regional Offices ({svcOffices.length})</h3>
        {svcOffices.map((o) => (
          <div key={o.id} style={{ padding: '8px 0', borderBottom: '1px solid #F1F5F9' }}>
            <strong>{o.isOfficeVerified ? o.officeName : 'not yet verified'}</strong> ({o.city},{' '}
            {o.region})
            <div style={{ fontSize: '0.84rem', color: '#475569' }}>
              {o.landmarkDirections} • {o.openingHours} • Verified: {o.lastVerifiedDate}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

function FeeCalculatorScreen({ workspace }: { workspace: GovWorkspaceSnapshot }) {
  const [selectedIds, setSelectedIds] = useState<string[]>([
    workspace.fees[0]?.id ?? '',
  ]);

  const selectedTiers = workspace.fees.filter((f) => selectedIds.includes(f.id));
  const summary = computeStatutoryFeeSelectionTotal(selectedTiers);

  return (
    <div className="gh-stack">
      <VerificationBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Official Statutory Fee Calculator</h2>
        <StatCard
          label="Selected Statutory Total"
          value={summary.displayTotal}
          hint={
            summary.hasUnverifiedSelection
              ? 'Includes an item marked not yet verified — total withheld to avoid guessing'
              : 'Exact integer-pesewa statutory total'
          }
        />
        <div className="gh-stack" style={{ marginTop: 14 }}>
          {workspace.fees.map((f) => {
            const checked = selectedIds.includes(f.id);
            return (
              <label
                key={f.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  minHeight: 44,
                  border: '1px solid #E2E8F0',
                  borderRadius: 10,
                  padding: '8px 12px',
                }}
              >
                <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setSelectedIds((prev) =>
                        prev.includes(f.id) ? prev.filter((x) => x !== f.id) : [...prev, f.id],
                      )
                    }
                  />
                  <span>{f.tierLabel}</span>
                </span>
                <strong>{formatVerifiedStatutoryFee(f)}</strong>
              </label>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function OfficesDirectoryScreen({ workspace }: { workspace: GovWorkspaceSnapshot }) {
  return (
    <div className="gh-stack">
      <VerificationBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Verified Public Service Offices Across Ghana</h2>
        <div className="gh-stack">
          {workspace.offices.map((o) => (
            <div key={o.id} style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: 12 }}>
              <strong>{o.isOfficeVerified ? o.officeName : 'not yet verified'}</strong> — {o.city} (
              {o.region})
              <div style={{ fontSize: '0.85rem', color: '#475569', marginTop: 4 }}>
                {o.landmarkDirections} • {o.openingHours} • Last Verified: {o.lastVerifiedDate}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function ChecklistsScreen({ workspace }: { workspace: GovWorkspaceSnapshot }) {
  return (
    <div className="gh-stack">
      <VerificationBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>My Private Document Readiness Checklists</h2>
        {workspace.checklists.length === 0 ? (
          <EmptyState
            title="No Saved Checklists Yet"
            description="Tick requirements inside any verified service guide to track your preparation."
          />
        ) : (
          workspace.checklists.map((c) => {
            const svc = workspace.services.find((s) => s.id === c.serviceId);
            return (
              <div
                key={c.id}
                style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: 12 }}
              >
                <Link to={`/service/${c.serviceId}`}>
                  <strong>{svc?.title ?? c.serviceId}</strong>
                </Link>
                <div style={{ fontSize: '0.85rem', color: '#475569', marginTop: 4 }}>
                  {c.completedItems.length} requirement(s) ready
                </div>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}

function GroundedAssistantScreen({ workspace }: { workspace: GovWorkspaceSnapshot }) {
  const [question, setQuestion] = useState('What are the verified fees and requirements for a Ghana biometric passport?');
  const result = useMemo(
    () =>
      answerFromApprovedKnowledgeBase(
        question,
        workspace.services,
        workspace.fees,
        workspace.offices,
      ),
    [question, workspace.services, workspace.fees, workspace.offices],
  );

  return (
    <div className="gh-stack">
      <VerificationBanner />
      <section className="gh-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <h2 style={{ margin: 0 }}>Grounded Knowledge-Base Retrieval Assistant</h2>
          <span className="gh-hint">
            Mode: {isGovGuideAiEnabled() ? 'Strict KB Retrieval' : 'Deterministic KB Retrieval (AI Off)'}
          </span>
        </div>
        <p className="gh-hint">
          Answers ONLY from verified published guides. Try asking about &ldquo;Passport&rdquo;,
          &ldquo;Ghana Card&rdquo;, or an unverified topic like &ldquo;Commercial Drone Permit&rdquo;
          or &ldquo;goro fast-track fee&rdquo; to see strict refusal.
        </p>
        <label className="gh-field">
          <span>Your Public Service Question</span>
          <input
            className="gh-input"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
        </label>

        <div
          style={{
            marginTop: 14,
            padding: 14,
            borderRadius: 12,
            border: `1px solid ${result.refusedOutsideKnowledgeBase ? '#F59E0B' : '#10B981'}`,
            background: result.refusedOutsideKnowledgeBase ? '#FFFBEB' : '#ECFDF5',
          }}
        >
          <strong>
            {result.refusedOutsideKnowledgeBase
              ? 'Refused Outside Approved Verified Knowledge Base'
              : 'Grounded Verified Answer'}
          </strong>
          <p style={{ margin: '8px 0', fontSize: '0.9rem' }}>{result.answerText}</p>
          <div style={{ fontSize: '0.82rem', color: '#475569' }}>
            Source: <strong>{result.sourceCitation}</strong> • Last Verified:{' '}
            <strong>{result.lastVerifiedDate}</strong>
          </div>
        </div>
      </section>
    </div>
  );
}

function FeedbackScreen({
  workspace,
  onRefresh,
}: {
  workspace: GovWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const [serviceId, setServiceId] = useState(workspace.services[0]?.id ?? '');
  const [note, setNote] = useState('');
  const [refUrl, setRefUrl] = useState('https://');
  const [sent, setSent] = useState(false);

  return (
    <div className="gh-stack">
      <VerificationBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Report Outdated Fee or Requirement for Reviewer Check</h2>
        {sent && (
          <div className="gh-alert gh-alert-success">
            Suggestion queued for Content Reviewer verification (live guide remains unchanged until
            officially verified).
          </div>
        )}
        <form
          className="gh-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!note.trim()) return;
            await submitChangeSuggestion(workspace.currentUser, serviceId, note, refUrl);
            setNote('');
            setSent(true);
            await onRefresh();
          }}
        >
          <label className="gh-field">
            <span>Service Guide</span>
            <select
              className="gh-input"
              value={serviceId}
              onChange={(e) => setServiceId(e.target.value)}
            >
              {workspace.services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </label>
          <label className="gh-field">
            <span>What changed?</span>
            <textarea
              className="gh-input"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              required
            />
          </label>
          <label className="gh-field">
            <span>Official Gazette / .gov.gh URL</span>
            <input
              className="gh-input"
              value={refUrl}
              onChange={(e) => setRefUrl(e.target.value)}
              required
            />
          </label>
          <button type="submit" className="gh-btn gh-btn-primary">
            Submit Verification Request
          </button>
        </form>
      </section>
    </div>
  );
}

function UpdatesLogScreen({ workspace }: { workspace: GovWorkspaceSnapshot }) {
  return (
    <div className="gh-stack">
      <VerificationBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Public Statutory Verification Log</h2>
        {workspace.verificationLogs.map((l) => (
          <div key={l.id} style={{ padding: '8px 0', borderBottom: '1px solid #F1F5F9' }}>
            <strong>{l.action}</strong> on <code>{l.serviceId}</code> • Source: {l.sourceCitation} •
            Verified Date: <strong>{l.verifiedDate}</strong>
          </div>
        ))}
      </section>
    </div>
  );
}

function AdminReviewerScreen({
  workspace,
  onRefresh,
}: {
  workspace: GovWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const staff = isStaffRole(workspace.currentUser.role);
  const [citation, setCitation] = useState('GCAA Official RPAS Gazette Schedule 2026');
  const [msg, setMsg] = useState<string | null>(null);

  if (!staff) {
    return (
      <EmptyState
        title="Editor / Content Reviewer Access Only"
        description="Switch to Kweku Baffour (Content Reviewer) in Auth/Demo to review unverified drafts."
      />
    );
  }

  return (
    <div className="gh-stack">
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Editorial Drafts &amp; Content Reviewer Publication Gate</h2>
        {msg && <div className="gh-alert gh-alert-info">{msg}</div>}
        <label className="gh-field">
          <span>Official Source Citation for Verification</span>
          <input
            className="gh-input"
            value={citation}
            onChange={(e) => setCitation(e.target.value)}
          />
        </label>
        <div className="gh-stack" style={{ marginTop: 12 }}>
          {workspace.services.map((s) => (
            <div key={s.id} style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <strong>{s.title}</strong>
                <span>{s.isPublished ? `PUBLISHED (${s.lastVerifiedDate})` : 'UNPUBLISHED DRAFT'}</span>
              </div>
              {!s.isPublished && (
                <button
                  type="button"
                  className="gh-btn gh-btn-primary"
                  style={{ marginTop: 8 }}
                  onClick={async () => {
                    try {
                      await verifyAndPublishGuide(workspace.currentUser, s, citation);
                      setMsg('Draft verified and published with today’s Africa/Accra date.');
                      await onRefresh();
                    } catch (err) {
                      setMsg(err instanceof Error ? err.message : 'Publication blocked.');
                    }
                  }}
                >
                  Verify Source &amp; Publish Guide
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function AuthAndRoleScreen({
  workspace,
  onRefresh,
}: {
  workspace: GovWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const bundle = getFirebaseBundle();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  return (
    <div className="gh-stack">
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Demo Role Switcher (Citizen, Reviewer &amp; Admin)</h2>
        <div className="gh-stack">
          {Object.values(DEMO_GOV_USERS).map((u) => {
            const active = workspace.currentUser.uid === u.uid;
            return (
              <button
                key={u.uid}
                type="button"
                className={`gh-btn ${active ? 'gh-btn-primary' : 'gh-btn-secondary'}`}
                onClick={async () => {
                  setDemoGovUser(u.uid);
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
              resetDemoGovState();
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
  const [workspace, setWorkspace] = useState<GovWorkspaceSnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const snap = await fetchGovWorkspace(authUid);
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
    { to: '/', label: 'Search Guides', shortLabel: 'Guides', icon: <Home size={18} />, primaryMobile: true },
    { to: '/fees', label: 'Statutory Fees', shortLabel: 'Fees', icon: <Calculator size={18} />, primaryMobile: true },
    { to: '/assistant', label: 'Grounded Q&A', shortLabel: 'Ask KB', icon: <MessageSquareQuote size={18} />, primaryMobile: true },
    { to: '/checklists', label: 'My Checklists', shortLabel: 'Checklist', icon: <CheckSquare size={18} />, primaryMobile: true },
    { to: '/services', label: 'All Services', icon: <BookCheck size={18} /> },
    { to: '/offices', label: 'Verified Offices', icon: <Building2 size={18} /> },
    { to: '/feedback', label: 'Suggest Update', icon: <Send size={18} /> },
    { to: '/updates', label: 'Verification Log', icon: <History size={18} /> },
    { to: '/admin', label: 'Reviewer Desk', icon: <ShieldCheck size={18} />, adminOnly: true },
    { to: '/auth', label: 'Auth / Demo Role', icon: <LogIn size={18} /> },
  ];

  const isStaff = workspace ? isStaffRole(workspace.currentUser.role) : false;

  return (
    <Router>
      <AppShell
        appName="GovGuide GH"
        appShortMark="GG"
        subtitle="Verified Ghana Public Services, Statutory Fees & Official Portals"
        roleLabel={workspace?.currentUser.role ?? 'loading'}
        dataModeLabel={workspace?.isLiveFirebase ? 'Firebase Spark' : 'Demo Seed'}
        navItems={navItems}
        isAdmin={isStaff}
      >
        {loading || !workspace ? (
          <div className="gh-card">
            <FileCheck2 size={18} /> Loading GovGuide GH verified statutory catalogue...
          </div>
        ) : (
          <Routes>
            <Route path="/" element={<HomeScreen workspace={workspace} />} />
            <Route path="/services" element={<ServicesCatalogueScreen workspace={workspace} />} />
            <Route
              path="/service/:id"
              element={<ServiceDetailScreen workspace={workspace} onRefresh={refresh} />}
            />
            <Route path="/fees" element={<FeeCalculatorScreen workspace={workspace} />} />
            <Route path="/offices" element={<OfficesDirectoryScreen workspace={workspace} />} />
            <Route path="/checklists" element={<ChecklistsScreen workspace={workspace} />} />
            <Route
              path="/assistant"
              element={<GroundedAssistantScreen workspace={workspace} />}
            />
            <Route
              path="/feedback"
              element={<FeedbackScreen workspace={workspace} onRefresh={refresh} />}
            />
            <Route path="/updates" element={<UpdatesLogScreen workspace={workspace} />} />
            <Route
              path="/admin"
              element={<AdminReviewerScreen workspace={workspace} onRefresh={refresh} />}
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
