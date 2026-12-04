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
  Bell,
  BookOpen,
  Building2,
  FileText,
  Home,
  LogIn,
  Receipt,
  ShieldCheck,
  SlidersHorizontal,
  Wrench,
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
  todayAccraDate,
} from '@ghana-apps/core';
import { computeRentCoverage } from './domain/rentCoverageEngine';
import { DEMO_USERS } from './data/seedData';
import {
  generateInformationalAgreementSummary,
  isAgreementAiEnabled,
} from './services/agreementSummaryAiService';
import { getFirebaseBundle } from './services/firebaseClient';
import {
  acknowledgeExpiryReminder,
  advanceMaintenanceStatus,
  createExpiryReminder,
  createPropertyRecord,
  createTenancyRecord,
  fetchRentWorkspace,
  moderatePropertyListing,
  recordDatedRentPayment,
  resetDemoWorkspace,
  setDemoActiveUser,
  submitMaintenanceIssue,
  verifyRentPaymentCounterparty,
  type RentWorkspaceSnapshot,
} from './services/rentService';
import type {
  MaintenanceCategory,
  MaintenanceStatus,
  MaintenanceUrgency,
  PaymentChannel,
} from './types';

const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter;

function Badge({
  tone,
  children,
}: {
  tone: 'green' | 'amber' | 'red' | 'slate';
  children: React.ReactNode;
}) {
  const palette: Record<string, { bg: string; fg: string }> = {
    green: { bg: '#DCFCE7', fg: '#166534' },
    amber: { bg: '#FEF3C7', fg: '#92400E' },
    red: { bg: '#FEE2E2', fg: '#991B1B' },
    slate: { bg: '#E2E8F0', fg: '#334155' },
  };
  const colors = palette[tone] ?? palette.slate;
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '3px 9px',
        borderRadius: 999,
        fontSize: '0.75rem',
        fontWeight: 700,
        background: colors.bg,
        color: colors.fg,
      }}
    >
      {children}
    </span>
  );
}

function LegalDisclaimerBanner() {
  return (
    <div
      role="note"
      aria-label="Informational disclaimer"
      style={{
        background: '#FEF3C7',
        border: '1px solid #F59E0B',
        borderRadius: 12,
        padding: '10px 14px',
        marginBottom: 16,
        fontSize: '0.86rem',
        color: '#78350F',
        display: 'flex',
        gap: 10,
        alignItems: 'flex-start',
      }}
    >
      <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
      <div>
        <strong>Informational Record-Keeping Only — Not Legal Advice:</strong> Everything shown in
        RentRight GH (including rent coverage calculations, checklists, and Rent Act Act 220 notes)
        is informational. Tenancy and payment records are visible strictly to the landlord, tenant,
        and assigned property manager on that tenancy.
      </div>
    </div>
  );
}

function coverageBadgeTone(status: string): 'green' | 'amber' | 'red' | 'slate' {
  if (status === 'COVERED') return 'green';
  if (status === 'EXPIRING_WITHIN_60_DAYS' || status === 'EXPIRING_WITHIN_30_DAYS') return 'amber';
  if (status === 'ARREARS') return 'red';
  return 'slate';
}

function DashboardScreen({ workspace }: { workspace: RentWorkspaceSnapshot }) {
  const refDate = todayAccraDate();
  const coverages = useMemo(
    () =>
      workspace.tenancies.map((t) => ({
        tenancy: t,
        coverage: computeRentCoverage(t, workspace.payments, refDate),
      })),
    [workspace.tenancies, workspace.payments, refDate],
  );

  const totalPaid = coverages.reduce((sum, item) => sum + item.coverage.totalPaidPesewas, 0);
  const openMaintenance = workspace.maintenance.filter(
    (m) => m.status !== 'RESOLVED' && m.status !== 'CLOSED',
  );
  const soonExpiring = coverages.filter(
    (c) =>
      c.coverage.coverageStatus === 'EXPIRING_WITHIN_60_DAYS' ||
      c.coverage.coverageStatus === 'EXPIRING_WITHIN_30_DAYS' ||
      c.coverage.coverageStatus === 'ARREARS',
  );

  return (
    <div className="gh-stack">
      <LegalDisclaimerBanner />

      <div className="gh-card" style={{ background: '#1E3A5F', color: '#FFFFFF' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <div style={{ fontSize: '0.82rem', opacity: 0.85 }}>
              Signed in as {workspace.currentUser.displayName} ({workspace.currentUser.role})
            </div>
            <h2 style={{ margin: '4px 0', fontSize: '1.25rem' }}>
              Ghana Tenancy &amp; Dated Rent Coverage Ledger
            </h2>
          </div>
          <Badge tone="amber">{workspace.isLiveFirebase ? 'Firebase Spark' : 'Demo Ledger'}</Badge>
        </div>
        <div
          style={{
            display: 'flex',
            gap: 10,
            flexWrap: 'wrap',
            marginTop: 14,
          }}
        >
          <Link to="/payments/new" className="gh-btn gh-btn-primary">
            + Record Rent Receipt
          </Link>
          <Link
            to="/maintenance/new"
            className="gh-btn"
            style={{ background: '#334155', color: '#fff' }}
          >
            + Report Maintenance
          </Link>
          <Link to="/guides" className="gh-btn" style={{ background: '#0F172A', color: '#fff' }}>
            Rent Guides
          </Link>
        </div>
      </div>

      <div className="gh-grid-2">
        <StatCard
          label="My Accessible Tenancies"
          value={String(workspace.tenancies.length)}
          hint="Strict tri-party visibility"
        />
        <StatCard
          label="Total Recorded Rent Paid"
          value={formatGHS(totalPaid)}
          hint={`Reference date: ${refDate} (Africa/Accra)`}
        />
        <StatCard
          label="Open Maintenance Issues"
          value={String(openMaintenance.length)}
          hint="Plumbing, electrical, roof & locks"
        />
        <StatCard
          label="Expiring / Arrears Alerts"
          value={String(soonExpiring.length)}
          hint="Within 60 days or overdue"
        />
      </div>

      <section className="gh-card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 12,
          }}
        >
          <h3 style={{ margin: 0 }}>Computed Rent Coverage by Tenancy</h3>
          <Link to="/tenancies" style={{ fontSize: '0.9rem', fontWeight: 600 }}>
            All Tenancies →
          </Link>
        </div>
        {coverages.length === 0 ? (
          <EmptyState
            title="No Private Tenancies Assigned to Your Account"
            description="Unrelated users and platform admins cannot see private tenancies. Switch demo user in Settings or create a new tenancy as a landlord."
          />
        ) : (
          <div className="gh-stack">
            {coverages.map(({ tenancy, coverage }) => (
              <div
                key={tenancy.id}
                style={{
                  border: '1px solid #E2E8F0',
                  borderRadius: 12,
                  padding: 14,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <strong>{tenancy.propertyTitle}</strong> — <span>{tenancy.unitLabel}</span>
                    <div style={{ fontSize: '0.84rem', color: '#475569', marginTop: 2 }}>
                      Landlord: {tenancy.landlordName} • Tenant: {tenancy.tenantName}
                      {tenancy.managerName ? ` • Manager: ${tenancy.managerName}` : ''}
                    </div>
                  </div>
                  <Badge tone={coverageBadgeTone(coverage.coverageStatus)}>
                    {coverage.coverageStatus.replace(/_/g, ' ')}
                  </Badge>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
                    gap: 10,
                    marginTop: 12,
                    fontSize: '0.88rem',
                  }}
                >
                  <div>
                    <span style={{ color: '#64748B' }}>Monthly Rent:</span>{' '}
                    <strong>{formatGHS(tenancy.agreedMonthlyRentPesewas)}</strong>
                  </div>
                  <div>
                    <span style={{ color: '#64748B' }}>Paid to Date:</span>{' '}
                    <strong>{formatGHS(coverage.totalPaidPesewas)}</strong>
                  </div>
                  <div>
                    <span style={{ color: '#64748B' }}>Covered Through:</span>{' '}
                    <strong>{coverage.coverageEndDate ?? 'No receipt yet'}</strong>
                  </div>
                  <div>
                    <span style={{ color: '#64748B' }}>Countdown:</span>{' '}
                    <strong>
                      {coverage.daysRemaining >= 0
                        ? `${coverage.daysRemaining} days left`
                        : `${Math.abs(coverage.daysRemaining)} days overdue (${formatGHS(coverage.arrearsPesewas)})`}
                    </strong>
                  </div>
                </div>

                <div style={{ marginTop: 10 }}>
                  <Link
                    to={`/tenancies/${tenancy.id}`}
                    className="gh-btn"
                    style={{ minHeight: 44, display: 'inline-flex', alignItems: 'center' }}
                  >
                    Open Tenancy Timeline &amp; Receipts
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function PropertiesScreen({
  workspace,
  onRefresh,
}: {
  workspace: RentWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const [cityFilter, setCityFilter] = useState('ALL');
  const [title, setTitle] = useState('');
  const [neighbourhood, setNeighbourhood] = useState('');
  const [city, setCity] = useState('Accra');
  const [landmarks, setLandmarks] = useState('');
  const [unitCount, setUnitCount] = useState('2');
  const [monthlyGhs, setMonthlyGhs] = useState('');
  const [managerUid, setManagerUid] = useState('');
  const [isPublicListing, setIsPublicListing] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = workspace.properties.filter(
    (p) => cityFilter === 'ALL' || p.city.toLowerCase() === cityFilter.toLowerCase(),
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const askPesewas = tryParseGHSToPesewas(monthlyGhs);
    if (!title.trim() || !neighbourhood.trim() || !landmarks.trim()) {
      setError('Please fill property title, neighbourhood, and Ghana landmark directions.');
      return;
    }
    if (!askPesewas || askPesewas <= 0) {
      setError('Enter a valid monthly rent amount in GHS (e.g. 1800 or 1800.00).');
      return;
    }
    setSaving(true);
    try {
      await createPropertyRecord(workspace.currentUser, {
        title,
        neighbourhood,
        city,
        landmarkDirections: landmarks,
        unitCount: Number(unitCount) || 1,
        monthlyAskPesewas: askPesewas,
        managerUid,
        isPublicListing,
      });
      setTitle('');
      setNeighbourhood('');
      setLandmarks('');
      setMonthlyGhs('');
      setFeedback('Property saved. Public listings enter moderator review automatically.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save property.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="gh-stack">
      <LegalDisclaimerBanner />
      <section className="gh-card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
            marginBottom: 12,
          }}
        >
          <h2 style={{ margin: 0 }}>Properties &amp; Verified Listings</h2>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span>City:</span>
            <select
              className="gh-input"
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              style={{ width: 'auto', minHeight: 44 }}
            >
              <option value="ALL">All Cities</option>
              <option value="Accra">Accra</option>
              <option value="Tema">Tema</option>
              <option value="Kumasi">Kumasi</option>
              <option value="Takoradi">Takoradi</option>
            </select>
          </label>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="No Properties Match This Filter"
            description="Try switching city filter or add your compound/self-contained property below."
          />
        ) : (
          <div className="gh-stack">
            {filtered.map((prop) => (
              <div
                key={prop.id}
                style={{ border: '1px solid #E2E8F0', borderRadius: 12, padding: 14 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{prop.title}</strong>
                  <Badge
                    tone={
                      prop.moderationStatus === 'APPROVED'
                        ? 'green'
                        : prop.moderationStatus === 'PENDING'
                          ? 'amber'
                          : 'slate'
                    }
                  >
                    {prop.moderationStatus}
                  </Badge>
                </div>
                <div style={{ fontSize: '0.88rem', color: '#334155', marginTop: 4 }}>
                  {prop.neighbourhood}, {prop.city} • {prop.unitCount} unit(s) • Guide Ask:{' '}
                  <strong>{formatGHS(prop.monthlyAskPesewas)}/month</strong>
                </div>
                <div style={{ fontSize: '0.83rem', color: '#64748B', marginTop: 4 }}>
                  Landmark: {prop.landmarkDirections}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {(workspace.currentUser.role === 'landlord' ||
        workspace.currentUser.role === 'property_manager') && (
        <section className="gh-card">
          <h3 style={{ marginTop: 0 }}>Register Property / Compound</h3>
          {error && <div className="gh-alert gh-alert-error">{error}</div>}
          {feedback && <div className="gh-alert gh-alert-success">{feedback}</div>}
          <form onSubmit={handleCreate} className="gh-stack">
            <label className="gh-field">
              <span>Property Title</span>
              <input
                className="gh-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Baatsonaa Palms 2-Bed Self-Contained"
                required
              />
            </label>
            <div className="gh-grid-2">
              <label className="gh-field">
                <span>City</span>
                <select
                  className="gh-input"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                >
                  <option value="Accra">Accra</option>
                  <option value="Tema">Tema</option>
                  <option value="Kumasi">Kumasi</option>
                  <option value="Takoradi">Takoradi</option>
                  <option value="Tamale">Tamale</option>
                </select>
              </label>
              <label className="gh-field">
                <span>Neighbourhood</span>
                <input
                  className="gh-input"
                  value={neighbourhood}
                  onChange={(e) => setNeighbourhood(e.target.value)}
                  placeholder="e.g. Spintex — Baatsonaa"
                  required
                />
              </label>
            </div>
            <label className="gh-field">
              <span>Ghana Landmark Directions</span>
              <input
                className="gh-input"
                value={landmarks}
                onChange={(e) => setLandmarks(e.target.value)}
                placeholder="e.g. 200m behind Baatsonaa TotalEnergies filling station"
                required
              />
            </label>
            <div className="gh-grid-2">
              <label className="gh-field">
                <span>Monthly Asking Rent (GHS)</span>
                <input
                  className="gh-input"
                  inputMode="decimal"
                  value={monthlyGhs}
                  onChange={(e) => setMonthlyGhs(e.target.value)}
                  placeholder="2200.00"
                  required
                />
              </label>
              <label className="gh-field">
                <span>Total Units</span>
                <input
                  className="gh-input"
                  type="number"
                  min={1}
                  max={50}
                  value={unitCount}
                  onChange={(e) => setUnitCount(e.target.value)}
                  required
                />
              </label>
            </div>
            <label className="gh-field">
              <span>Assigned Property Manager UID (optional)</span>
              <input
                className="gh-input"
                value={managerUid}
                onChange={(e) => setManagerUid(e.target.value)}
                placeholder="e.g. uid-manager-sulemana"
              />
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 44 }}>
              <input
                type="checkbox"
                checked={isPublicListing}
                onChange={(e) => setIsPublicListing(e.target.checked)}
              />
              <span>Publish in moderated public rental directory</span>
            </label>
            <button type="submit" className="gh-btn gh-btn-primary" disabled={saving}>
              {saving ? 'Saving Property...' : 'Save Property Record'}
            </button>
          </form>
        </section>
      )}
    </div>
  );
}

function TenanciesScreen({
  workspace,
  onRefresh,
}: {
  workspace: RentWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const refDate = todayAccraDate();
  const [propertyId, setPropertyId] = useState(workspace.properties[0]?.id ?? '');
  const [unitLabel, setUnitLabel] = useState('');
  const [tenantUid, setTenantUid] = useState('uid-tenant-akosua');
  const [tenantName, setTenantName] = useState('Akosua Boateng');
  const [managerUid, setManagerUid] = useState('');
  const [managerName, setManagerName] = useState('');
  const [startDate, setStartDate] = useState(refDate);
  const [monthlyGhs, setMonthlyGhs] = useState('1800.00');
  const [advanceMonths, setAdvanceMonths] = useState('6');
  const [depositGhs, setDepositGhs] = useState('1800.00');
  const [terms, setTerms] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const canCreate =
    workspace.currentUser.role === 'landlord' || workspace.currentUser.role === 'property_manager';

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const rentPesewas = tryParseGHSToPesewas(monthlyGhs);
    const depositPesewas = tryParseGHSToPesewas(depositGhs) ?? 0;
    const selectedProp = workspace.properties.find((p) => p.id === propertyId);
    if (!selectedProp) {
      setError('Select a valid property first.');
      return;
    }
    if (!rentPesewas || rentPesewas <= 0) {
      setError('Enter a valid monthly rent in GHS.');
      return;
    }
    if (!unitLabel.trim() || !tenantUid.trim() || !tenantName.trim()) {
      setError('Unit label, tenant UID, and tenant full name are required.');
      return;
    }

    setSaving(true);
    try {
      await createTenancyRecord(workspace.currentUser, {
        propertyId: selectedProp.id,
        propertyTitle: selectedProp.title,
        unitLabel,
        landlordUid:
          workspace.currentUser.role === 'landlord'
            ? workspace.currentUser.uid
            : selectedProp.ownerUid,
        landlordName:
          workspace.currentUser.role === 'landlord'
            ? workspace.currentUser.displayName
            : 'Property Landlord',
        tenantUid,
        tenantName,
        managerUid,
        managerName,
        startDate,
        agreedMonthlyRentPesewas: rentPesewas,
        advanceMonthsAgreed: Number(advanceMonths) || 6,
        securityDepositPesewas: depositPesewas,
        keyTermsSummary:
          terms.trim() || 'Separate ECG prepaid meter; written receipts required for every payment.',
      });
      setUnitLabel('');
      setTerms('');
      setSuccess('Private tri-party tenancy created. Coverage begins once dated payments are logged.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create tenancy.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="gh-stack">
      <LegalDisclaimerBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>My Private Tenancies</h2>
        {workspace.tenancies.length === 0 ? (
          <EmptyState
            title="Zero Tenancies Visible"
            description="Only the named landlord, tenant, and assigned property manager on a tenancy may view it."
          />
        ) : (
          <div className="gh-stack">
            {workspace.tenancies.map((t) => {
              const cov = computeRentCoverage(t, workspace.payments, refDate);
              return (
                <div
                  key={t.id}
                  style={{ border: '1px solid #E2E8F0', borderRadius: 12, padding: 14 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <strong>
                      {t.propertyTitle} ({t.unitLabel})
                    </strong>
                    <Badge tone={coverageBadgeTone(cov.coverageStatus)}>
                      {cov.coverageStatus.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                  <div style={{ fontSize: '0.86rem', color: '#475569', marginTop: 4 }}>
                    Start: {t.startDate} • Monthly: {formatGHS(t.agreedMonthlyRentPesewas)} •
                    Covered Until: <strong>{cov.coverageEndDate ?? 'Unpaid'}</strong>
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <Link to={`/tenancies/${t.id}`} className="gh-btn gh-btn-primary">
                      Inspect Tenancy &amp; Receipts
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {canCreate && (
        <section className="gh-card">
          <h3 style={{ marginTop: 0 }}>Create Shared Tri-Party Tenancy Record</h3>
          {error && <div className="gh-alert gh-alert-error">{error}</div>}
          {success && <div className="gh-alert gh-alert-success">{success}</div>}
          <form onSubmit={handleCreate} className="gh-stack">
            <label className="gh-field">
              <span>Property</span>
              <select
                className="gh-input"
                value={propertyId}
                onChange={(e) => setPropertyId(e.target.value)}
              >
                {workspace.properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.city})
                  </option>
                ))}
              </select>
            </label>
            <div className="gh-grid-2">
              <label className="gh-field">
                <span>Unit / Door Label</span>
                <input
                  className="gh-input"
                  value={unitLabel}
                  onChange={(e) => setUnitLabel(e.target.value)}
                  placeholder="e.g. Chamber & Hall Door 3"
                  required
                />
              </label>
              <label className="gh-field">
                <span>Tenancy Start Date</span>
                <input
                  className="gh-input"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                />
              </label>
            </div>
            <div className="gh-grid-2">
              <label className="gh-field">
                <span>Tenant Account UID</span>
                <input
                  className="gh-input"
                  value={tenantUid}
                  onChange={(e) => setTenantUid(e.target.value)}
                  required
                />
              </label>
              <label className="gh-field">
                <span>Tenant Full Name</span>
                <input
                  className="gh-input"
                  value={tenantName}
                  onChange={(e) => setTenantName(e.target.value)}
                  required
                />
              </label>
            </div>
            <div className="gh-grid-2">
              <label className="gh-field">
                <span>Property Manager UID (optional)</span>
                <input
                  className="gh-input"
                  value={managerUid}
                  onChange={(e) => setManagerUid(e.target.value)}
                  placeholder="Leave blank if self-managed"
                />
              </label>
              <label className="gh-field">
                <span>Property Manager Name (optional)</span>
                <input
                  className="gh-input"
                  value={managerName}
                  onChange={(e) => setManagerName(e.target.value)}
                />
              </label>
            </div>
            <div className="gh-grid-2">
              <label className="gh-field">
                <span>Agreed Monthly Rent (GHS)</span>
                <input
                  className="gh-input"
                  inputMode="decimal"
                  value={monthlyGhs}
                  onChange={(e) => setMonthlyGhs(e.target.value)}
                  required
                />
              </label>
              <label className="gh-field">
                <span>Agreed Initial Advance (Months)</span>
                <input
                  className="gh-input"
                  type="number"
                  min={1}
                  max={60}
                  value={advanceMonths}
                  onChange={(e) => setAdvanceMonths(e.target.value)}
                  required
                />
              </label>
            </div>
            <label className="gh-field">
              <span>Refundable Security Deposit (GHS)</span>
              <input
                className="gh-input"
                inputMode="decimal"
                value={depositGhs}
                onChange={(e) => setDepositGhs(e.target.value)}
              />
            </label>
            <label className="gh-field">
              <span>Key Shared Utility &amp; Handover Terms</span>
              <textarea
                className="gh-input"
                rows={3}
                value={terms}
                onChange={(e) => setTerms(e.target.value)}
                placeholder="ECG prepaid meter number, borehole/GWCL sharing arrangement, notice period..."
              />
            </label>
            <button type="submit" className="gh-btn gh-btn-primary" disabled={saving}>
              {saving ? 'Creating Tenancy...' : 'Create Private Tenancy Record'}
            </button>
          </form>
        </section>
      )}
    </div>
  );
}

function TenancyDetailScreen({
  workspace,
  onRefresh,
}: {
  workspace: RentWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const { id } = useParams<{ id: string }>();
  const tenancy = workspace.tenancies.find((t) => t.id === id);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  if (!tenancy) {
    return (
      <div className="gh-stack">
        <LegalDisclaimerBanner />
        <EmptyState
          title="Tenancy Not Found or Access Restricted"
          description="Private tenancy records are strictly restricted to the landlord, tenant, and assigned property manager."
        />
      </div>
    );
  }

  const refDate = todayAccraDate();
  const payments = workspace.payments
    .filter((p) => p.tenancyId === tenancy.id)
    .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
  const coverage = computeRentCoverage(tenancy, payments, refDate);
  const summary = generateInformationalAgreementSummary(tenancy, coverage);

  const handleVerify = async (paymentId: string) => {
    const target = payments.find((p) => p.id === paymentId);
    if (!target) return;
    setBusyId(paymentId);
    setMsg(null);
    try {
      await verifyRentPaymentCounterparty(workspace.currentUser, target);
      setMsg('Counterparty receipt confirmation saved.');
      await onRefresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="gh-stack">
      <LegalDisclaimerBanner />
      <section className="gh-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h2 style={{ margin: 0 }}>
              {tenancy.propertyTitle} — {tenancy.unitLabel}
            </h2>
            <div style={{ fontSize: '0.88rem', color: '#475569', marginTop: 4 }}>
              Landlord: <strong>{tenancy.landlordName}</strong> • Tenant:{' '}
              <strong>{tenancy.tenantName}</strong>
              {tenancy.managerName ? ` • Property Manager: ${tenancy.managerName}` : ''}
            </div>
          </div>
          <Badge tone={coverageBadgeTone(coverage.coverageStatus)}>
            {coverage.coverageStatus.replace(/_/g, ' ')}
          </Badge>
        </div>

        <div className="gh-grid-2" style={{ marginTop: 14 }}>
          <StatCard
            label="Covered Inclusively Through"
            value={coverage.coverageEndDate ?? 'No payments yet'}
            hint={`Next rent due: ${coverage.nextRentDueDate}`}
          />
          <StatCard
            label="Duration Covered by Receipts"
            value={`${coverage.fullMonthsCovered} mo ${coverage.proRataDaysCovered} days`}
            hint={`${formatGHS(coverage.totalPaidPesewas)} total recorded`}
          />
        </div>

        {coverage.informationalAct220Notice && (
          <div
            style={{
              marginTop: 12,
              padding: 12,
              borderRadius: 10,
              background: '#EFF6FF',
              border: '1px solid #93C5FD',
              color: '#1E3A8A',
              fontSize: '0.86rem',
            }}
          >
            {coverage.informationalAct220Notice}
          </div>
        )}
      </section>

      <section className="gh-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0 }}>Plain-Language Informational Agreement Summary</h3>
          <Badge tone="slate">
            {isAgreementAiEnabled() ? 'Deterministic Fallback' : 'AI Off by Default'}
          </Badge>
        </div>
        <p style={{ fontSize: '0.82rem', color: '#64748B', marginTop: 6 }}>{summary.disclaimer}</p>
        <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.55, fontSize: '0.9rem' }}>
          {summary.bullets.map((b, idx) => (
            <li key={idx}>{b}</li>
          ))}
        </ul>
      </section>

      <section className="gh-card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 10,
          }}
        >
          <h3 style={{ margin: 0 }}>Dated Rent Payment History ({payments.length})</h3>
          <Link to="/payments/new" className="gh-btn gh-btn-primary">
            + Log Receipt
          </Link>
        </div>
        {msg && <div className="gh-alert gh-alert-success">{msg}</div>}
        {payments.length === 0 ? (
          <EmptyState
            title="No Rent Payments Logged Yet"
            description="Record dated MoMo, bank transfer, or cash receipts to compute exact rent coverage."
          />
        ) : (
          <div className="gh-stack">
            {payments.map((p) => (
              <div
                key={p.id}
                style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: 12 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>
                    {p.paymentDate} — {formatGHS(p.amountPesewas)}
                  </strong>
                  <Badge tone={p.verifiedByCounterparty ? 'green' : 'amber'}>
                    {p.verifiedByCounterparty ? 'Counterparty Verified' : 'Awaiting Counterparty'}
                  </Badge>
                </div>
                <div style={{ fontSize: '0.84rem', color: '#475569', marginTop: 4 }}>
                  Channel: {p.channel} • Ref: <code>{p.receiptReference}</code>
                </div>
                {p.note && (
                  <div style={{ fontSize: '0.84rem', color: '#334155', marginTop: 4 }}>
                    {p.note}
                  </div>
                )}
                {!p.verifiedByCounterparty && p.recordedByUid !== workspace.currentUser.uid && (
                  <button
                    type="button"
                    className="gh-btn gh-btn-primary"
                    style={{ marginTop: 8 }}
                    disabled={busyId === p.id}
                    onClick={() => handleVerify(p.id)}
                  >
                    {busyId === p.id ? 'Confirming...' : 'Confirm Receipt as Counterparty'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function PaymentsListScreen({ workspace }: { workspace: RentWorkspaceSnapshot }) {
  const sorted = [...workspace.payments].sort((a, b) =>
    b.paymentDate.localeCompare(a.paymentDate),
  );
  return (
    <div className="gh-stack">
      <LegalDisclaimerBanner />
      <section className="gh-card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 12,
          }}
        >
          <h2 style={{ margin: 0 }}>Dated Rent Payment Ledger</h2>
          <Link to="/payments/new" className="gh-btn gh-btn-primary">
            + Record Payment
          </Link>
        </div>
        {sorted.length === 0 ? (
          <EmptyState
            title="No Accessible Rent Receipts"
            description="Receipts appear only for tenancies where you are the landlord, tenant, or assigned manager."
          />
        ) : (
          <div className="gh-stack">
            {sorted.map((p) => {
              const ten = workspace.tenancies.find((t) => t.id === p.tenancyId);
              return (
                <div
                  key={p.id}
                  style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: 12 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <strong>{formatGHS(p.amountPesewas)}</strong>
                    <span>{p.paymentDate}</span>
                  </div>
                  <div style={{ fontSize: '0.85rem', color: '#475569', marginTop: 4 }}>
                    {ten ? `${ten.propertyTitle} (${ten.unitLabel})` : p.tenancyId} • {p.channel} •{' '}
                    <code>{p.receiptReference}</code>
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

function NewPaymentScreen({
  workspace,
  onRefresh,
}: {
  workspace: RentWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const navigate = useNavigate();
  const [tenancyId, setTenancyId] = useState(workspace.tenancies[0]?.id ?? '');
  const [amountGhs, setAmountGhs] = useState('');
  const [paymentDate, setPaymentDate] = useState(todayAccraDate());
  const [channel, setChannel] = useState<PaymentChannel>('MOMO');
  const [receiptRef, setReceiptRef] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const tenancy = workspace.tenancies.find((t) => t.id === tenancyId);
    if (!tenancy) {
      setError('Select an active tenancy you participate in.');
      return;
    }
    const pesewas = tryParseGHSToPesewas(amountGhs);
    if (!pesewas || pesewas <= 0) {
      setError('Enter a positive payment amount in GHS (e.g. 2800.00).');
      return;
    }
    if (!receiptRef.trim()) {
      setError('Enter the MoMo Transaction ID, bank reference, or signed receipt book serial.');
      return;
    }

    setSaving(true);
    try {
      await recordDatedRentPayment(workspace.currentUser, tenancy, {
        amountPesewas: pesewas,
        paymentDate,
        channel,
        receiptReference: receiptRef,
        note,
      });
      await onRefresh();
      navigate(`/tenancies/${tenancy.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save rent payment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="gh-stack">
      <LegalDisclaimerBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Record Dated Rent Payment Receipt</h2>
        {workspace.tenancies.length === 0 ? (
          <EmptyState
            title="No Active Tenancy Available"
            description="You must be a landlord, tenant, or manager on a tenancy before recording a payment."
          />
        ) : (
          <form onSubmit={handleSubmit} className="gh-stack">
            {error && <div className="gh-alert gh-alert-error">{error}</div>}
            <label className="gh-field">
              <span>Tenancy</span>
              <select
                className="gh-input"
                value={tenancyId}
                onChange={(e) => setTenancyId(e.target.value)}
              >
                {workspace.tenancies.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.propertyTitle} — {t.unitLabel} ({formatGHS(t.agreedMonthlyRentPesewas)}/mo)
                  </option>
                ))}
              </select>
            </label>
            <div className="gh-grid-2">
              <label className="gh-field">
                <span>Amount Paid (GHS)</span>
                <input
                  className="gh-input"
                  inputMode="decimal"
                  value={amountGhs}
                  onChange={(e) => setAmountGhs(e.target.value)}
                  placeholder="e.g. 5600.00"
                  required
                />
              </label>
              <label className="gh-field">
                <span>Payment Date</span>
                <input
                  className="gh-input"
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  required
                />
              </label>
            </div>
            <div className="gh-grid-2">
              <label className="gh-field">
                <span>Payment Channel</span>
                <select
                  className="gh-input"
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as PaymentChannel)}
                >
                  <option value="MOMO">Mobile Money (MTN / Telecel / AT)</option>
                  <option value="BANK_TRANSFER">Bank Transfer / Cheque</option>
                  <option value="CASH">Signed Cash Receipt</option>
                </select>
              </label>
              <label className="gh-field">
                <span>Transaction / Receipt Reference</span>
                <input
                  className="gh-input"
                  value={receiptRef}
                  onChange={(e) => setReceiptRef(e.target.value)}
                  placeholder="e.g. MTN-MOMO-498120391"
                  required
                />
              </label>
            </div>
            <label className="gh-field">
              <span>Note</span>
              <input
                className="gh-input"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. 2-month rent extension agreed"
              />
            </label>
            <button type="submit" className="gh-btn gh-btn-primary" disabled={saving}>
              {saving ? 'Recording Receipt...' : 'Save Immutable Rent Receipt'}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}

function MaintenanceBoardScreen({
  workspace,
  onRefresh,
}: {
  workspace: RentWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | MaintenanceStatus>('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const visible = workspace.maintenance.filter(
    (m) => statusFilter === 'ALL' || m.status === statusFilter,
  );

  const handleTransition = async (reqId: string, nextStatus: MaintenanceStatus) => {
    const item = workspace.maintenance.find((m) => m.id === reqId);
    if (!item) return;
    setBusyId(reqId);
    setError(null);
    try {
      await advanceMaintenanceStatus(
        workspace.currentUser,
        item,
        nextStatus,
        `Updated to ${nextStatus} by ${workspace.currentUser.displayName}`,
      );
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="gh-stack">
      <LegalDisclaimerBanner />
      <section className="gh-card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 12,
          }}
        >
          <h2 style={{ margin: 0 }}>Maintenance Requests</h2>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <select
              aria-label="Filter maintenance status"
              className="gh-input"
              style={{ width: 'auto', minHeight: 44 }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | MaintenanceStatus)}
            >
              <option value="ALL">All Statuses</option>
              <option value="OPEN">OPEN</option>
              <option value="ACKNOWLEDGED">ACKNOWLEDGED</option>
              <option value="IN_PROGRESS">IN_PROGRESS</option>
              <option value="RESOLVED">RESOLVED</option>
              <option value="CLOSED">CLOSED</option>
            </select>
            <Link to="/maintenance/new" className="gh-btn gh-btn-primary">
              + New Request
            </Link>
          </div>
        </div>
        {error && <div className="gh-alert gh-alert-error">{error}</div>}
        {visible.length === 0 ? (
          <EmptyState
            title="No Maintenance Tickets Found"
            description="Report plumbing, roofing, ECG wiring, or security lock repairs here."
          />
        ) : (
          <div className="gh-stack">
            {visible.map((m) => (
              <div
                key={m.id}
                style={{ border: '1px solid #E2E8F0', borderRadius: 12, padding: 14 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{m.title}</strong>
                  <Badge
                    tone={
                      m.status === 'RESOLVED' || m.status === 'CLOSED'
                        ? 'green'
                        : m.urgency === 'URGENT'
                          ? 'red'
                          : 'amber'
                    }
                  >
                    {m.status}
                  </Badge>
                </div>
                <div style={{ fontSize: '0.85rem', color: '#475569', marginTop: 4 }}>
                  {m.propertyTitle} ({m.unitLabel}) • {m.category} • Urgency: {m.urgency} • Est.
                  Cost: {formatGHS(m.estimatedCostPesewas)}
                </div>
                <p style={{ fontSize: '0.88rem', margin: '8px 0' }}>{m.description}</p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {m.status === 'OPEN' && (
                    <button
                      type="button"
                      className="gh-btn"
                      disabled={busyId === m.id}
                      onClick={() => handleTransition(m.id, 'ACKNOWLEDGED')}
                    >
                      Acknowledge
                    </button>
                  )}
                  {(m.status === 'OPEN' || m.status === 'ACKNOWLEDGED') && (
                    <button
                      type="button"
                      className="gh-btn gh-btn-primary"
                      disabled={busyId === m.id}
                      onClick={() => handleTransition(m.id, 'IN_PROGRESS')}
                    >
                      Start Work
                    </button>
                  )}
                  {m.status === 'IN_PROGRESS' && (
                    <button
                      type="button"
                      className="gh-btn gh-btn-primary"
                      disabled={busyId === m.id}
                      onClick={() => handleTransition(m.id, 'RESOLVED')}
                    >
                      Mark Resolved
                    </button>
                  )}
                  {m.status === 'RESOLVED' && (
                    <button
                      type="button"
                      className="gh-btn"
                      disabled={busyId === m.id}
                      onClick={() => handleTransition(m.id, 'CLOSED')}
                    >
                      Confirm &amp; Close
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function NewMaintenanceScreen({
  workspace,
  onRefresh,
}: {
  workspace: RentWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const navigate = useNavigate();
  const [tenancyId, setTenancyId] = useState(workspace.tenancies[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MaintenanceCategory>('PLUMBING');
  const [urgency, setUrgency] = useState<MaintenanceUrgency>('MEDIUM');
  const [description, setDescription] = useState('');
  const [estCostGhs, setEstCostGhs] = useState('0');
  const [photoUrl, setPhotoUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const tenancy = workspace.tenancies.find((t) => t.id === tenancyId);
    if (!tenancy) {
      setError('Select an accessible tenancy first.');
      return;
    }
    if (!title.trim() || !description.trim()) {
      setError('Provide both a short issue title and clear description.');
      return;
    }
    if (photoUrl.trim() && !photoUrl.trim().startsWith('https://')) {
      setError('Optional photo link must start with https:// (Firebase Storage is disabled on Spark).');
      return;
    }
    const costPesewas = tryParseGHSToPesewas(estCostGhs) ?? 0;

    setSaving(true);
    try {
      await submitMaintenanceIssue(workspace.currentUser, tenancy, {
        title,
        category,
        urgency,
        description,
        photoReferenceUrl: photoUrl,
        estimatedCostPesewas: costPesewas,
      });
      await onRefresh();
      navigate('/maintenance');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit maintenance ticket.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="gh-stack">
      <LegalDisclaimerBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Submit Maintenance Request</h2>
        {workspace.tenancies.length === 0 ? (
          <EmptyState
            title="No Accessible Tenancy"
            description="Only active tenancy participants may log maintenance tickets."
          />
        ) : (
          <form onSubmit={handleSubmit} className="gh-stack">
            {error && <div className="gh-alert gh-alert-error">{error}</div>}
            <label className="gh-field">
              <span>Tenancy</span>
              <select
                className="gh-input"
                value={tenancyId}
                onChange={(e) => setTenancyId(e.target.value)}
              >
                {workspace.tenancies.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.propertyTitle} — {t.unitLabel}
                  </option>
                ))}
              </select>
            </label>
            <label className="gh-field">
              <span>Issue Summary</span>
              <input
                className="gh-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Kitchen sink trap leaking onto cabinet"
                required
              />
            </label>
            <div className="gh-grid-2">
              <label className="gh-field">
                <span>Category</span>
                <select
                  className="gh-input"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as MaintenanceCategory)}
                >
                  <option value="PLUMBING">Plumbing / Polytank</option>
                  <option value="ELECTRICAL">Electrical / ECG Meter</option>
                  <option value="ROOFING">Roofing / Ceiling</option>
                  <option value="SECURITY">Doors / Burglar-Proof Locks</option>
                  <option value="GENERAL">General Compound</option>
                </select>
              </label>
              <label className="gh-field">
                <span>Urgency</span>
                <select
                  className="gh-input"
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value as MaintenanceUrgency)}
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </label>
            </div>
            <label className="gh-field">
              <span>Detailed Description</span>
              <textarea
                className="gh-input"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </label>
            <div className="gh-grid-2">
              <label className="gh-field">
                <span>Estimated Repair Cost (GHS, optional)</span>
                <input
                  className="gh-input"
                  inputMode="decimal"
                  value={estCostGhs}
                  onChange={(e) => setEstCostGhs(e.target.value)}
                />
              </label>
              <label className="gh-field">
                <span>Optional Photo URL (https:// link)</span>
                <input
                  className="gh-input"
                  value={photoUrl}
                  onChange={(e) => setPhotoUrl(e.target.value)}
                  placeholder="https://..."
                />
              </label>
            </div>
            <button type="submit" className="gh-btn gh-btn-primary" disabled={saving}>
              {saving ? 'Submitting...' : 'Submit Maintenance Ticket'}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}

function RemindersScreen({
  workspace,
  onRefresh,
}: {
  workspace: RentWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const [tenancyId, setTenancyId] = useState(workspace.tenancies[0]?.id ?? '');
  const [daysBefore, setDaysBefore] = useState('60');
  const [note, setNote] = useState('Schedule renewal inspection & confirm rent advance terms.');
  const [saving, setSaving] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const tenancy = workspace.tenancies.find((t) => t.id === tenancyId);
    if (!tenancy) return;
    setSaving(true);
    try {
      await createExpiryReminder(workspace.currentUser, tenancy, Number(daysBefore) || 60, note);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="gh-stack">
      <LegalDisclaimerBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Rent Expiry &amp; Renewal Checkpoints</h2>
        {workspace.reminders.length === 0 ? (
          <EmptyState
            title="No Expiry Reminders Configured"
            description="Set 90, 60, or 30-day renewal reminders tied to your computed coverage end date."
          />
        ) : (
          <div className="gh-stack">
            {workspace.reminders.map((r) => {
              const ten = workspace.tenancies.find((t) => t.id === r.tenancyId);
              return (
                <div
                  key={r.id}
                  style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: 12 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <strong>{r.triggerDaysBeforeExpiry} days before coverage expiry</strong>
                    <Badge tone={r.acknowledgedByTenant ? 'green' : 'amber'}>
                      {r.acknowledgedByTenant ? 'Acknowledged' : 'Pending Tenant Ack'}
                    </Badge>
                  </div>
                  <div style={{ fontSize: '0.85rem', color: '#475569', marginTop: 4 }}>
                    {ten ? `${ten.propertyTitle} (${ten.unitLabel})` : r.tenancyId} — {r.channelNote}
                  </div>
                  {!r.acknowledgedByTenant && (
                    <button
                      type="button"
                      className="gh-btn gh-btn-primary"
                      style={{ marginTop: 8 }}
                      onClick={async () => {
                        await acknowledgeExpiryReminder(workspace.currentUser, r);
                        await onRefresh();
                      }}
                    >
                      Acknowledge Checkpoint
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {workspace.tenancies.length > 0 && (
        <section className="gh-card">
          <h3 style={{ marginTop: 0 }}>Add Renewal Reminder</h3>
          <form onSubmit={handleAdd} className="gh-stack">
            <label className="gh-field">
              <span>Tenancy</span>
              <select
                className="gh-input"
                value={tenancyId}
                onChange={(e) => setTenancyId(e.target.value)}
              >
                {workspace.tenancies.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.propertyTitle} ({t.unitLabel})
                  </option>
                ))}
              </select>
            </label>
            <label className="gh-field">
              <span>Trigger Days Before Coverage Ends</span>
              <select
                className="gh-input"
                value={daysBefore}
                onChange={(e) => setDaysBefore(e.target.value)}
              >
                <option value="90">90 Days Before</option>
                <option value="60">60 Days Before</option>
                <option value="30">30 Days Before</option>
                <option value="14">14 Days Before</option>
              </select>
            </label>
            <label className="gh-field">
              <span>Checkpoint Note</span>
              <input
                className="gh-input"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                required
              />
            </label>
            <button type="submit" className="gh-btn gh-btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Expiry Reminder'}
            </button>
          </form>
        </section>
      )}
    </div>
  );
}

function GuidesScreen({ workspace }: { workspace: RentWorkspaceSnapshot }) {
  return (
    <div className="gh-stack">
      <LegalDisclaimerBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Ghana Rental Informational Checklists</h2>
        <div className="gh-stack">
          {workspace.guides.map((g) => (
            <div key={g.id} style={{ border: '1px solid #E2E8F0', borderRadius: 12, padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <strong>{g.title}</strong>
                <Badge tone="slate">NOT LEGAL ADVICE</Badge>
              </div>
              <p style={{ fontSize: '0.88rem', color: '#475569', margin: '6px 0' }}>{g.summary}</p>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.88rem', lineHeight: 1.5 }}>
                {g.checklistPoints.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function AdminModerationScreen({
  workspace,
  onRefresh,
}: {
  workspace: RentWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const isMod =
    workspace.currentUser.role === 'admin' || workspace.currentUser.role === 'moderator';

  if (!isMod) {
    return (
      <div className="gh-stack">
        <LegalDisclaimerBanner />
        <EmptyState
          title="Moderator / Administrator Access Required"
          description="Ordinary landlords, tenants, and property managers cannot open directory moderation."
        />
      </div>
    );
  }

  return (
    <div className="gh-stack">
      <LegalDisclaimerBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Public Listing Moderation (Zero Private Tenancy Access)</h2>
        <p style={{ fontSize: '0.88rem', color: '#475569' }}>
          Privacy Enforcement Check: As an administrator, you can see{' '}
          <strong>{workspace.tenancies.length}</strong> private tenancies and{' '}
          <strong>{workspace.payments.length}</strong> private payment receipts (strictly blocked by
          both client service and <code>firestore.rules</code> unless you are personally a party).
        </p>
        <div className="gh-stack">
          {workspace.properties.map((p) => (
            <div key={p.id} style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <strong>
                  {p.title} ({p.city})
                </strong>
                <Badge
                  tone={
                    p.moderationStatus === 'APPROVED'
                      ? 'green'
                      : p.moderationStatus === 'PENDING'
                        ? 'amber'
                        : 'slate'
                  }
                >
                  {p.moderationStatus}
                </Badge>
              </div>
              <div style={{ fontSize: '0.85rem', color: '#475569', margin: '4px 0 8px' }}>
                {p.neighbourhood} • {formatGHS(p.monthlyAskPesewas)}/mo • {p.landmarkDirections}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {p.moderationStatus !== 'APPROVED' && (
                  <button
                    type="button"
                    className="gh-btn gh-btn-primary"
                    onClick={async () => {
                      await moderatePropertyListing(
                        workspace.currentUser,
                        p.id,
                        'APPROVED',
                        'Verified landmark directions and transparent monthly rent.',
                      );
                      await onRefresh();
                    }}
                  >
                    Approve Listing
                  </button>
                )}
                {p.moderationStatus !== 'ARCHIVED' && (
                  <button
                    type="button"
                    className="gh-btn"
                    onClick={async () => {
                      await moderatePropertyListing(
                        workspace.currentUser,
                        p.id,
                        'ARCHIVED',
                        'Archived by directory moderator.',
                      );
                      await onRefresh();
                    }}
                  >
                    Archive Listing
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="gh-card">
        <h3 style={{ marginTop: 0 }}>Moderation Audit Log ({workspace.moderationLogs.length})</h3>
        {workspace.moderationLogs.map((log) => (
          <div
            key={log.id}
            style={{
              fontSize: '0.85rem',
              padding: '8px 0',
              borderBottom: '1px solid #F1F5F9',
            }}
          >
            <strong>{log.action}</strong> on <code>{log.targetId}</code> — {log.reason} (
            {log.createdAt})
          </div>
        ))}
      </section>
    </div>
  );
}

function SettingsScreen({
  workspace,
  onRefresh,
}: {
  workspace: RentWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  return (
    <div className="gh-stack">
      <LegalDisclaimerBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Demo Role Switcher &amp; Privacy Verification</h2>
        <p style={{ fontSize: '0.88rem', color: '#475569' }}>
          Test RentRight GH&apos;s tri-party tenancy isolation across Landlord, Tenant, Property
          Manager, Unrelated Tenant, and Directory Admin accounts:
        </p>
        <div className="gh-stack">
          {Object.values(DEMO_USERS).map((u) => {
            const active = workspace.currentUser.uid === u.uid;
            return (
              <button
                key={u.uid}
                type="button"
                className={active ? 'gh-btn gh-btn-primary' : 'gh-btn'}
                style={{ justifyContent: 'space-between', display: 'flex', width: '100%' }}
                onClick={async () => {
                  setDemoActiveUser(u.uid);
                  await onRefresh();
                }}
              >
                <span>
                  {u.displayName} ({u.role})
                </span>
                <span>{active ? 'Active' : 'Switch'}</span>
              </button>
            );
          })}
        </div>
        <div style={{ marginTop: 14, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="gh-btn"
            onClick={async () => {
              resetDemoWorkspace();
              await onRefresh();
            }}
          >
            Reset Demo Seed Data
          </button>
          <Link to="/auth" className="gh-btn">
            Firebase Auth Sign-In
          </Link>
        </div>
      </section>
    </div>
  );
}

function AuthScreen({ onRefresh }: { onRefresh: () => Promise<void> }) {
  const bundle = getFirebaseBundle();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [status, setStatus] = useState<string | null>(null);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bundle.auth) {
      setStatus('Firebase .env.local is not configured; using safe offline Ghana demo mode.');
      return;
    }
    try {
      if (mode === 'signin') {
        await signInWithEmailAndPassword(bundle.auth, email, password);
      } else {
        await createUserWithEmailAndPassword(bundle.auth, email, password);
      }
      setStatus('Signed in cleanly.');
      await onRefresh();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Authentication error.');
    }
  };

  return (
    <div className="gh-stack">
      <LegalDisclaimerBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Account Sign-In (Email/Password — Spark Free Tier)</h2>
        {!bundle.isConfigured && (
          <div className="gh-alert" style={{ marginBottom: 12 }}>
            Live Firebase credentials are not configured in <code>.env.local</code>. RentRight GH
            runs safely in local Ghana demo mode until Spark keys are supplied.
          </div>
        )}
        {status && <div className="gh-alert gh-alert-success">{status}</div>}
        <form onSubmit={handleAuth} className="gh-stack">
          <label className="gh-field">
            <span>Email Address</span>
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
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="submit" className="gh-btn gh-btn-primary">
              {mode === 'signin' ? 'Sign In' : 'Create Account'}
            </button>
            <button
              type="button"
              className="gh-btn"
              onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
            >
              Switch to {mode === 'signin' ? 'Sign Up' : 'Sign In'}
            </button>
            {bundle.auth?.currentUser && (
              <button
                type="button"
                className="gh-btn"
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
  const [workspace, setWorkspace] = useState<RentWorkspaceSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setLoadError(null);
      const snap = await fetchRentWorkspace(authUid);
      setWorkspace(snap);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load RentRight GH workspace.');
    } finally {
      setLoading(false);
    }
  }, [authUid]);

  useEffect(() => {
    const bundle = getFirebaseBundle();
    if (!bundle.auth) {
      void refresh();
      return;
    }
    return onAuthStateChanged(bundle.auth, (user) => {
      setAuthUid(user?.uid ?? null);
    });
  }, [refresh]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const navItems = [
    { to: '/', label: 'Home', icon: <Home size={18} />, primaryMobile: true },
    { to: '/tenancies', label: 'Tenancies', icon: <FileText size={18} />, primaryMobile: true },
    { to: '/payments', label: 'Receipts', icon: <Receipt size={18} />, primaryMobile: true },
    { to: '/maintenance', label: 'Repairs', icon: <Wrench size={18} />, primaryMobile: true },
    { to: '/properties', label: 'Properties', icon: <Building2 size={18} /> },
    { to: '/reminders', label: 'Reminders', icon: <Bell size={18} /> },
    { to: '/guides', label: 'Guides', icon: <BookOpen size={18} /> },
    { to: '/admin', label: 'Admin', icon: <ShieldCheck size={18} />, adminOnly: true },
    { to: '/settings', label: 'Role/Demo', icon: <SlidersHorizontal size={18} /> },
    { to: '/auth', label: 'Auth', icon: <LogIn size={18} /> },
  ];

  const isAdminUser =
    workspace?.currentUser.role === 'admin' || workspace?.currentUser.role === 'moderator';

  return (
    <Router>
      <AppShell
        appName="RentRight GH"
        appShortMark="RR"
        subtitle="Informational Tenancy, Dated Rent Coverage & Maintenance"
        roleLabel={workspace?.currentUser.role ?? 'loading'}
        dataModeLabel={workspace?.isLiveFirebase ? 'Firebase Spark' : 'Demo Seed'}
        navItems={navItems}
        isAdmin={isAdminUser}
      >
        {loading ? (
          <div className="gh-card">Loading RentRight GH records...</div>
        ) : loadError || !workspace ? (
          <div className="gh-alert gh-alert-error">{loadError ?? 'Unable to load workspace'}</div>
        ) : (
          <Routes>
            <Route path="/" element={<DashboardScreen workspace={workspace} />} />
            <Route
              path="/properties"
              element={<PropertiesScreen workspace={workspace} onRefresh={refresh} />}
            />
            <Route
              path="/tenancies"
              element={<TenanciesScreen workspace={workspace} onRefresh={refresh} />}
            />
            <Route
              path="/tenancies/:id"
              element={<TenancyDetailScreen workspace={workspace} onRefresh={refresh} />}
            />
            <Route path="/payments" element={<PaymentsListScreen workspace={workspace} />} />
            <Route
              path="/payments/new"
              element={<NewPaymentScreen workspace={workspace} onRefresh={refresh} />}
            />
            <Route
              path="/maintenance"
              element={<MaintenanceBoardScreen workspace={workspace} onRefresh={refresh} />}
            />
            <Route
              path="/maintenance/new"
              element={<NewMaintenanceScreen workspace={workspace} onRefresh={refresh} />}
            />
            <Route
              path="/reminders"
              element={<RemindersScreen workspace={workspace} onRefresh={refresh} />}
            />
            <Route path="/guides" element={<GuidesScreen workspace={workspace} />} />
            <Route
              path="/admin"
              element={<AdminModerationScreen workspace={workspace} onRefresh={refresh} />}
            />
            <Route
              path="/settings"
              element={<SettingsScreen workspace={workspace} onRefresh={refresh} />}
            />
            <Route path="/auth" element={<AuthScreen onRefresh={refresh} />} />
          </Routes>
        )}
      </AppShell>
    </Router>
  );
}
export default App;
