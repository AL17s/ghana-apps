import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BrowserRouter, HashRouter,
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
  ConfirmDialog,
  EmptyState,
  LoadingState,
  PageHeader,
  StatCard,
  currentMonthKeyAccra,
  formatAccraDate,
  formatAccraDateTime,
  formatGHS,
  generateRandomId,
  minutesElapsed,
  parseGHSToPesewas,
  todayAccraDate,
  type NavItem,
} from '@ghana-apps/core';
import {
  buildCustomerTimeline,
  computePeriodReport,
  deriveCustomerSummary,
} from './domain/ledger';
import { creditbookService, type CreditBookSnapshot } from './services/creditbookService';
import { generatePoliteReminder } from './services/reminderAiService';
import type {
  DerivedCustomerSummary,
  LedgerTimelineItem,
  PaymentMethod,
  ReminderChannel,
} from './types';

const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter;

function addDaysYYYYMMDD(baseDate: string, days: number): string {
  const ms = Date.parse(`${baseDate}T00:00:00Z`) + days * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', shortLabel: 'Home', primaryMobile: true },
  { to: '/customers', label: 'Customers', shortLabel: 'Customers', primaryMobile: true },
  { to: '/add-credit', label: 'Add Credit', shortLabel: '+ Credit', primaryMobile: true },
  { to: '/record-payment', label: 'Record Payment', shortLabel: '+ Pay', primaryMobile: true },
  { to: '/outstanding', label: 'Outstanding Debts' },
  { to: '/overdue', label: 'Overdue Debts' },
  { to: '/reminders', label: 'Polite Reminders' },
  { to: '/reports', label: 'Daily & Monthly Reports' },
  { to: '/setup', label: 'Business Setup' },
  { to: '/settings', label: 'Settings & Staff' },
  { to: '/admin', label: 'Platform Support Admin', adminOnly: true },
];

export function App() {
  return (
    <Router>
      <CreditBookWorkspace />
    </Router>
  );
}

function CreditBookWorkspace() {
  const [authUid, setAuthUid] = useState<string | null | undefined>(undefined);
  const [snapshot, setSnapshot] = useState<CreditBookSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async (uid: string | null) => {
    setLoading(true);
    setError(null);
    try {
      const snap = await creditbookService.loadSnapshot(uid);
      setSnapshot(snap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load CreditBook GH records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = creditbookService.subscribeAuth((uid) => {
      setAuthUid(uid);
      void refresh(uid);
    });
    return unsub;
  }, [refresh]);

  const reloadCurrent = useCallback(async () => {
    if (authUid !== undefined) {
      await refresh(authUid);
    }
  }, [authUid, refresh]);

  const todayStr = todayAccraDate();
  const graceDays = snapshot?.settings?.overdueGraceDays ?? 0;

  const customerSummaries = useMemo<DerivedCustomerSummary[]>(() => {
    if (!snapshot) return [];
    return snapshot.customers.map((customer) =>
      deriveCustomerSummary(
        customer,
        snapshot.creditTransactions,
        snapshot.payments,
        todayStr,
        graceDays
      )
    );
  }, [snapshot, todayStr, graceDays]);

  if (authUid === undefined || (loading && !snapshot)) {
    return (
      <div style={{ maxWidth: 480, margin: '3rem auto', padding: '1rem' }}>
        <LoadingState message="Opening CreditBook GH ledger..." />
      </div>
    );
  }

  if (!authUid || !snapshot?.currentUser) {
    return (
      <LoginScreen
        isFirebase={creditbookService.isFirebaseConfigured()}
        onAuthenticated={(uid) => {
          setAuthUid(uid);
          void refresh(uid);
        }}
      />
    );
  }

  const user = snapshot.currentUser;
  const isAdmin = user.platformRole === 'admin';
  const roleLabel = isAdmin
    ? 'Platform Admin'
    : snapshot.membership?.role === 'owner'
      ? 'Owner'
      : snapshot.membership?.role === 'staff'
        ? 'Staff'
        : 'New Trader';

  const staleMinutes = minutesElapsed(snapshot.fetchedAt);

  return (
    <AppShell
      appName="CreditBook GH"
      appShortMark="CB"
      subtitle={
        isAdmin
          ? 'Platform Support & Audit Console'
          : snapshot.business
            ? `${snapshot.business.name} • ${snapshot.business.location}`
            : 'Setup your Ghanaian business debt ledger'
      }
      roleLabel={roleLabel}
      dataModeLabel={snapshot.mode === 'firebase' ? 'Firebase Spark' : 'Local Demo'}
      bannerNotice={
        staleMinutes >= 15
          ? `Ledger view last refreshed ${staleMinutes} mins ago (${formatAccraDateTime(snapshot.fetchedAt)}). Tap Refresh for latest figures.`
          : 'Append-Only Ledger Rule: Credit and payment entries are permanent. Corrections use linked reversing entries.'
      }
      navItems={
        isAdmin
          ? [
              { to: '/admin', label: 'Platform Support Admin', shortLabel: 'Admin', primaryMobile: true, adminOnly: true },
              { to: '/settings', label: 'Account & Role Switcher', shortLabel: 'Account', primaryMobile: true },
            ]
          : NAV_ITEMS
      }
      isAdmin={isAdmin}
      headerActions={
        <button
          type="button"
          className="gh-btn gh-btn-secondary"
          onClick={() => void reloadCurrent()}
          style={{ padding: '0.4rem 0.65rem' }}
        >
          Refresh
        </button>
      }
    >
      {error && (
        <div className="gh-alert gh-alert-error" role="alert">
          {error}
        </div>
      )}

      <Routes>
        <Route
          path="/"
          element={
            isAdmin ? (
              <Navigate to="/admin" replace />
            ) : !snapshot.business ? (
              <Navigate to="/setup" replace />
            ) : (
              <DashboardScreen
                snapshot={snapshot}
                summaries={customerSummaries}
                todayStr={todayStr}
              />
            )
          }
        />
        <Route
          path="/setup"
          element={
            isAdmin ? (
              <Navigate to="/admin" replace />
            ) : (
              <BusinessSetupScreen snapshot={snapshot} onSaved={reloadCurrent} />
            )
          }
        />
        <Route
          path="/customers"
          element={
            <RequireBusiness snapshot={snapshot}>
              <CustomersScreen
                snapshot={snapshot}
                summaries={customerSummaries}
                onChanged={reloadCurrent}
              />
            </RequireBusiness>
          }
        />
        <Route
          path="/customers/:customerId"
          element={
            <RequireBusiness snapshot={snapshot}>
              <CustomerHistoryScreen
                snapshot={snapshot}
                summaries={customerSummaries}
                onChanged={reloadCurrent}
              />
            </RequireBusiness>
          }
        />
        <Route
          path="/add-credit"
          element={
            <RequireBusiness snapshot={snapshot}>
              <AddCreditScreen
                snapshot={snapshot}
                summaries={customerSummaries}
                todayStr={todayStr}
                onSaved={reloadCurrent}
              />
            </RequireBusiness>
          }
        />
        <Route
          path="/record-payment"
          element={
            <RequireBusiness snapshot={snapshot}>
              <RecordPaymentScreen
                snapshot={snapshot}
                summaries={customerSummaries}
                onSaved={reloadCurrent}
              />
            </RequireBusiness>
          }
        />
        <Route
          path="/outstanding"
          element={
            <RequireBusiness snapshot={snapshot}>
              <DebtListScreen mode="outstanding" summaries={customerSummaries} />
            </RequireBusiness>
          }
        />
        <Route
          path="/overdue"
          element={
            <RequireBusiness snapshot={snapshot}>
              <DebtListScreen mode="overdue" summaries={customerSummaries} />
            </RequireBusiness>
          }
        />
        <Route
          path="/reminders"
          element={
            <RequireBusiness snapshot={snapshot}>
              <RemindersScreen
                snapshot={snapshot}
                summaries={customerSummaries}
                onSaved={reloadCurrent}
              />
            </RequireBusiness>
          }
        />
        <Route
          path="/reports"
          element={
            <RequireBusiness snapshot={snapshot}>
              <ReportsScreen
                snapshot={snapshot}
                summaries={customerSummaries}
                todayStr={todayStr}
              />
            </RequireBusiness>
          }
        />
        <Route
          path="/settings"
          element={
            <SettingsScreen
              snapshot={snapshot}
              onChanged={reloadCurrent}
              onSignedOut={() => {
                setAuthUid(null);
                void refresh(null);
              }}
              onSwitchDemoUid={(uid) => {
                creditbookService.switchDemoRole(uid);
                setAuthUid(uid);
                void refresh(uid);
              }}
            />
          }
        />
        <Route
          path="/admin"
          element={<AdminSupportScreen snapshot={snapshot} onChanged={reloadCurrent} />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}

function RequireBusiness({
  snapshot,
  children,
}: {
  snapshot: CreditBookSnapshot;
  children: React.ReactElement;
}) {
  if (snapshot.currentUser?.platformRole === 'admin') {
    return (
      <div className="gh-alert gh-alert-warning" role="alert">
        Platform administrators are strictly blocked from viewing private business customer ledgers. Use the{' '}
        <Link to="/admin">Platform Support Admin</Link> console.
      </div>
    );
  }
  if (!snapshot.business) {
    return <Navigate to="/setup" replace />;
  }
  return children;
}

function LoginScreen({
  isFirebase,
  onAuthenticated,
}: {
  isFirebase: boolean;
  onAuthenticated: (uid: string) => void;
}) {
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('abena.boateng@madinastore.gh');
  const [password, setPassword] = useState('madina2026');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === 'signin') {
        await creditbookService.signInEmail(email, password);
      } else {
        await creditbookService.registerEmail(fullName, email, password);
      }
      const saved = localStorage.getItem('creditbook_gh_v1_active_uid') ?? 'usr_abena_owner';
      onAuthenticated(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ maxWidth: 440, margin: '1.5rem auto', padding: '0 1rem 2rem' }}>
      <div className="gh-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
          <span className="gh-brand-mark">CB</span>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.3rem' }}>CreditBook GH</h1>
            <p className="gh-hint" style={{ margin: 0 }}>
              Append-only digital credit ledger for Ghanaian traders
            </p>
          </div>
        </div>

        {error && (
          <div className="gh-alert gh-alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)}>
          {mode === 'register' && (
            <div className="gh-field">
              <label className="gh-label" htmlFor="cb-fullname">
                Your Full Name
              </label>
              <input
                id="cb-fullname"
                className="gh-input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Ama Serwaa"
                required
              />
            </div>
          )}

          <div className="gh-field">
            <label className="gh-label" htmlFor="cb-email">
              Email Address
            </label>
            <input
              id="cb-email"
              type="email"
              className="gh-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="gh-field">
            <label className="gh-label" htmlFor="cb-password">
              Password
            </label>
            <input
              id="cb-password"
              type="password"
              className="gh-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>

          <button type="submit" className="gh-btn gh-btn-primary gh-btn-block" disabled={busy}>
            {busy ? 'Signing in...' : mode === 'signin' ? 'Sign In to CreditBook' : 'Create Trader Account'}
          </button>
        </form>

        <div style={{ marginTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <button
            type="button"
            className="gh-btn gh-btn-secondary gh-btn-block"
            disabled={!isFirebase || busy}
            title={
              isFirebase
                ? 'Sign in with Google'
                : 'Disabled in offline demo mode — configure .env from .env.example to enable Google Sign-In'
            }
            onClick={() => {
              setBusy(true);
              creditbookService
                .signInGoogle()
                .catch((err: unknown) =>
                  setError(err instanceof Error ? err.message : 'Google Sign-In failed.')
                )
                .finally(() => setBusy(false));
            }}
          >
            {isFirebase ? 'Continue with Google' : 'Google Sign-In (Requires .env Firebase Config)'}
          </button>

          <button
            type="button"
            className="gh-btn gh-btn-secondary gh-btn-block"
            onClick={() => setMode((m) => (m === 'signin' ? 'register' : 'signin'))}
          >
            {mode === 'signin' ? 'New shop owner? Create an account' : 'Already have an account? Sign in'}
          </button>
        </div>
      </div>

      {!isFirebase && (
        <div className="gh-card">
          <h2 style={{ margin: '0 0 0.5rem', fontSize: '0.98rem' }}>
            Quick Ghana Demo Role Switcher (Offline Sandbox)
          </h2>
          <p className="gh-hint" style={{ margin: '0 0 0.75rem' }}>
            Test role boundaries across Business Owner, Shop Staff, and Platform Support Admin:
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <button
              type="button"
              className="gh-btn gh-btn-secondary gh-btn-block"
              onClick={() => {
                creditbookService.switchDemoRole('usr_abena_owner');
                onAuthenticated('usr_abena_owner');
              }}
            >
              Abena Boateng — Business Owner (Madina)
            </button>
            <button
              type="button"
              className="gh-btn gh-btn-secondary gh-btn-block"
              onClick={() => {
                creditbookService.switchDemoRole('usr_kwesi_staff');
                onAuthenticated('usr_kwesi_staff');
              }}
            >
              Kwesi Mensah — Shop Staff (Madina)
            </button>
            <button
              type="button"
              className="gh-btn gh-btn-secondary gh-btn-block"
              onClick={() => {
                creditbookService.switchDemoRole('usr_platform_admin');
                onAuthenticated('usr_platform_admin');
              }}
            >
              Nii Armah Tagoe — Platform Support Admin
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function DashboardScreen({
  snapshot,
  summaries,
  todayStr,
}: {
  snapshot: CreditBookSnapshot;
  summaries: DerivedCustomerSummary[];
  todayStr: string;
}) {
  const activeSummaries = summaries.filter((s) => s.customer.status === 'active');
  const debtors = activeSummaries.filter((s) => s.balancePesewas > 0);
  const overdueDebtors = debtors
    .filter((s) => s.isOverdue)
    .sort((a, b) => b.maxDaysOverdue - a.maxDaysOverdue || b.balancePesewas - a.balancePesewas);

  const totalOutstanding = debtors.reduce((acc, s) => acc + s.balancePesewas, 0);
  const totalOverdue = overdueDebtors.reduce((acc, s) => acc + s.balancePesewas, 0);

  const todayReport = computePeriodReport(
    todayStr,
    'Today',
    snapshot.creditTransactions,
    snapshot.payments,
    activeSummaries
  );
  const monthReport = computePeriodReport(
    currentMonthKeyAccra(),
    'This Month',
    snapshot.creditTransactions,
    snapshot.payments,
    activeSummaries
  );

  return (
    <div>
      <PageHeader
        title="Credit Ledger Dashboard"
        description={`Africa/Accra Date: ${formatAccraDate(todayStr)} • Synchronised ${formatAccraDateTime(snapshot.fetchedAt)}`}
        actions={
          <>
            <Link to="/add-credit" className="gh-btn gh-btn-primary">
              + Give Credit
            </Link>
            <Link to="/record-payment" className="gh-btn gh-btn-secondary">
              + Record Payment
            </Link>
          </>
        }
      />

      <div className="gh-grid-stats">
        <StatCard
          label="Total Owed to Shop"
          value={formatGHS(totalOutstanding)}
          hint={`${debtors.length} customer(s) owing`}
          tone={totalOutstanding > 0 ? 'warning' : 'positive'}
        />
        <StatCard
          label="Overdue Balance"
          value={formatGHS(totalOverdue)}
          hint={`${overdueDebtors.length} overdue account(s)`}
          tone={totalOverdue > 0 ? 'danger' : 'positive'}
        />
        <StatCard
          label="Collected Today"
          value={formatGHS(Math.max(0, todayReport.paymentsCollectedPesewas))}
          hint={`Credit given today: ${formatGHS(Math.max(0, todayReport.creditIssuedPesewas))}`}
          tone="positive"
        />
        <StatCard
          label="Collected This Month"
          value={formatGHS(Math.max(0, monthReport.paymentsCollectedPesewas))}
          hint={`Recovery rate: ${monthReport.recoveryRatePercent}%`}
          tone="positive"
        />
      </div>

      <div className="gh-grid-2">
        <div className="gh-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Overdue Debtors Requiring Follow-Up</h2>
            <Link to="/overdue" style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--gh-primary)' }}>
              View all
            </Link>
          </div>

          {overdueDebtors.length === 0 ? (
            <EmptyState
              title="No overdue debts"
              description="Every active credit account is within its agreed due date."
            />
          ) : (
            <div className="gh-row-list">
              {overdueDebtors.slice(0, 5).map((item) => (
                <div key={item.customer.id} className="gh-row-item">
                  <div>
                    <Link
                      to={`/customers/${item.customer.id}`}
                      style={{ fontWeight: 800, color: 'var(--gh-text)', textDecoration: 'none' }}
                    >
                      {item.customer.fullName}
                    </Link>
                    <div className="gh-hint">
                      Due {formatAccraDate(item.earliestUnpaidDueDate ?? '')} •{' '}
                      <span className="gh-badge gh-badge-red">{item.maxDaysOverdue}d overdue</span>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 800, color: 'var(--gh-danger)' }}>
                      {formatGHS(item.balancePesewas)}
                    </div>
                    <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.35rem' }}>
                      <Link
                        to={`/record-payment?customerId=${item.customer.id}`}
                        className="gh-btn gh-btn-secondary"
                        style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }}
                      >
                        Pay
                      </Link>
                      <Link
                        to={`/reminders?customerId=${item.customer.id}`}
                        className="gh-btn gh-btn-primary"
                        style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }}
                      >
                        Remind
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="gh-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Quick Shop Shortcuts</h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.6rem' }}>
            <Link to="/outstanding" className="gh-btn gh-btn-secondary">
              Outstanding ({debtors.length})
            </Link>
            <Link to="/customers" className="gh-btn gh-btn-secondary">
              Customers ({activeSummaries.length})
            </Link>
            <Link to="/reminders" className="gh-btn gh-btn-secondary">
              Polite Reminders
            </Link>
            <Link to="/reports" className="gh-btn gh-btn-secondary">
              Monthly Reports
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function BusinessSetupScreen({
  snapshot,
  onSaved,
}: {
  snapshot: CreditBookSnapshot;
  onSaved: () => Promise<void>;
}) {
  const navigate = useNavigate();
  const existing = snapshot.business;
  const isOwner = !existing || snapshot.membership?.role === 'owner';

  const [name, setName] = useState(existing?.name ?? '');
  const [category, setCategory] = useState(existing?.category ?? 'Provision Shop & Cold Store');
  const [location, setLocation] = useState(existing?.location ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [defaultDueDays, setDefaultDueDays] = useState(String(existing?.defaultDueDays ?? 14));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshot.currentUser || !isOwner) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await creditbookService.saveBusinessSetup({
        actor: snapshot.currentUser,
        existingBusiness: existing,
        name,
        category,
        location,
        phone,
        defaultDueDays: Number.parseInt(defaultDueDays, 10),
      });
      await onSaved();
      setSuccess('Business profile saved.');
      if (!existing) {
        navigate('/');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save business setup.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: 600 }}>
      <PageHeader
        title={existing ? 'Business Setup & Profile' : 'Set Up Your Ghanaian Shop'}
        description="Configure your shop details and default repayment window."
      />

      {!isOwner && (
        <div className="gh-alert gh-alert-warning">
          Only the Business Owner can edit shop setup details. Staff members have read-only view here.
        </div>
      )}
      {error && (
        <div className="gh-alert gh-alert-error" role="alert">
          {error}
        </div>
      )}
      {success && (
        <div className="gh-alert gh-alert-success" role="status">
          {success}
        </div>
      )}

      <form className="gh-card" onSubmit={(e) => void handleSubmit(e)}>
        <div className="gh-field">
          <label className="gh-label" htmlFor="biz-name">
            Shop / Business Name
          </label>
          <input
            id="biz-name"
            className="gh-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Abena Provision & Cold Store"
            disabled={!isOwner || saving}
            required
          />
        </div>

        <div className="gh-field">
          <label className="gh-label" htmlFor="biz-cat">
            Business Category
          </label>
          <select
            id="biz-cat"
            className="gh-select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            disabled={!isOwner || saving}
          >
            <option value="Provision Shop & Cold Store">Provision Shop & Cold Store</option>
            <option value="Food Vendor / Chop Bar / Catering">Food Vendor / Chop Bar / Catering</option>
            <option value="Boutique / Fabrics & Tailoring">Boutique / Fabrics & Tailoring</option>
            <option value="Pharmacy / Over-the-Counter Chemical">Pharmacy / Chemical Seller</option>
            <option value="Auto Spare Parts & Hardware">Auto Spare Parts & Hardware</option>
            <option value="Salon / Barbering / Cosmetics">Salon / Barbering / Cosmetics</option>
          </select>
        </div>

        <div className="gh-field">
          <label className="gh-label" htmlFor="biz-loc">
            Market / Town Location
          </label>
          <input
            id="biz-loc"
            className="gh-input"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. Madina Zongo Junction, Accra"
            disabled={!isOwner || saving}
            required
          />
        </div>

        <div className="gh-field">
          <label className="gh-label" htmlFor="biz-phone">
            Shop Phone / Mobile Money Contact
          </label>
          <input
            id="biz-phone"
            className="gh-input"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="e.g. 0244512890"
            disabled={!isOwner || saving}
            required
          />
        </div>

        <div className="gh-field">
          <label className="gh-label" htmlFor="biz-days">
            Default Credit Repayment Window (Days)
          </label>
          <input
            id="biz-days"
            type="number"
            min={1}
            max={365}
            className="gh-input"
            value={defaultDueDays}
            onChange={(e) => setDefaultDueDays(e.target.value)}
            disabled={!isOwner || saving}
            required
          />
        </div>

        <button
          type="submit"
          className="gh-btn gh-btn-primary gh-btn-block"
          disabled={!isOwner || saving}
        >
          {saving ? 'Saving Business...' : existing ? 'Save Business Details' : 'Create CreditBook Ledger'}
        </button>
      </form>
    </div>
  );
}

function CustomersScreen({
  snapshot,
  summaries,
  onChanged,
}: {
  snapshot: CreditBookSnapshot;
  summaries: DerivedCustomerSummary[];
  onChanged: () => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [landmarkOrArea, setLandmarkOrArea] = useState('');
  const [creditLimitGHS, setCreditLimitGHS] = useState('500');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const filtered = summaries
    .filter((s) => (showArchived ? true : s.customer.status === 'active'))
    .filter((s) => {
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        s.customer.fullName.toLowerCase().includes(q) ||
        s.customer.phone.toLowerCase().includes(q) ||
        s.customer.landmarkOrArea.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => b.balancePesewas - a.balancePesewas || a.customer.fullName.localeCompare(b.customer.fullName));

  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshot.currentUser || !snapshot.business) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const creditLimitPesewas = creditLimitGHS.trim() ? parseGHSToPesewas(creditLimitGHS) : 0;
      await creditbookService.addCustomer({
        actor: snapshot.currentUser,
        businessId: snapshot.business.id,
        fullName,
        phone,
        landmarkOrArea,
        creditLimitPesewas,
      });
      setFullName('');
      setPhone('');
      setLandmarkOrArea('');
      setCreditLimitGHS('500');
      setShowAddForm(false);
      await onChanged();
      setSuccess('Customer added to Credit Book.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add customer.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Customers"
        description="Customer profiles and live balances derived from the append-only ledger."
        actions={
          <button
            type="button"
            className="gh-btn gh-btn-primary"
            onClick={() => setShowAddForm((prev) => !prev)}
          >
            {showAddForm ? 'Cancel' : '+ New Customer'}
          </button>
        }
      />

      {error && (
        <div className="gh-alert gh-alert-error" role="alert">
          {error}
        </div>
      )}
      {success && (
        <div className="gh-alert gh-alert-success" role="status">
          {success}
        </div>
      )}

      {showAddForm && (
        <form className="gh-card" onSubmit={(e) => void handleAddCustomer(e)}>
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Add Customer to Credit Book</h2>
          <div className="gh-grid-2">
            <div className="gh-field">
              <label className="gh-label" htmlFor="cust-name">
                Customer Name
              </label>
              <input
                id="cust-name"
                className="gh-input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Auntie Efua Mensah"
                required
              />
            </div>
            <div className="gh-field">
              <label className="gh-label" htmlFor="cust-phone">
                Ghana Phone Number
              </label>
              <input
                id="cust-phone"
                className="gh-input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 0244889900"
              />
            </div>
            <div className="gh-field">
              <label className="gh-label" htmlFor="cust-area">
                Landmark / Area (Minimum Personal Data)
              </label>
              <input
                id="cust-area"
                className="gh-input"
                value={landmarkOrArea}
                onChange={(e) => setLandmarkOrArea(e.target.value)}
                placeholder="e.g. Near Kaneshie Footbridge"
              />
            </div>
            <div className="gh-field">
              <label className="gh-label" htmlFor="cust-limit">
                Agreed Credit Limit (GHS)
              </label>
              <input
                id="cust-limit"
                className="gh-input"
                inputMode="decimal"
                value={creditLimitGHS}
                onChange={(e) => setCreditLimitGHS(e.target.value)}
                placeholder="500.00"
              />
            </div>
          </div>
          <button type="submit" className="gh-btn gh-btn-primary" disabled={saving}>
            {saving ? 'Saving Customer...' : 'Save Customer'}
          </button>
        </form>
      )}

      <div className="gh-card">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <div style={{ flex: '1 1 220px' }}>
            <label className="gh-label" htmlFor="cust-search">
              Search by Name, Phone, or Landmark
            </label>
            <input
              id="cust-search"
              className="gh-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customers..."
            />
          </div>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', minHeight: 44, fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
            />
            Show archived
          </label>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching customers"
          description="Add a customer above or adjust your search filter."
        />
      ) : (
        <div className="gh-row-list">
          {filtered.map((item) => (
            <div key={item.customer.id} className="gh-row-item">
              <div>
                <Link
                  to={`/customers/${item.customer.id}`}
                  style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--gh-text)', textDecoration: 'none' }}
                >
                  {item.customer.fullName}
                </Link>
                {item.customer.status === 'archived' && (
                  <span className="gh-badge gh-badge-amber" style={{ marginLeft: '0.4rem' }}>
                    Archived
                  </span>
                )}
                <div className="gh-hint">
                  {item.customer.phone || 'No phone'} • {item.customer.landmarkOrArea || 'No landmark'} • Limit:{' '}
                  {formatGHS(item.customer.creditLimitPesewas)}
                </div>
              </div>

              <div style={{ textAlign: 'right' }}>
                <div
                  style={{
                    fontWeight: 800,
                    color: item.balancePesewas > 0 ? 'var(--gh-danger)' : 'var(--gh-primary)',
                  }}
                >
                  {item.balancePesewas > 0 ? `Owes ${formatGHS(item.balancePesewas)}` : 'Settled (GHS 0.00)'}
                </div>
                {item.isOverdue && (
                  <span className="gh-badge gh-badge-red">{item.maxDaysOverdue}d overdue</span>
                )}
                <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.4rem', justifyContent: 'flex-end' }}>
                  <Link
                    to={`/customers/${item.customer.id}`}
                    className="gh-btn gh-btn-secondary"
                    style={{ padding: '0.3rem 0.65rem', fontSize: '0.82rem' }}
                  >
                    History
                  </Link>
                  <Link
                    to={`/add-credit?customerId=${item.customer.id}`}
                    className="gh-btn gh-btn-primary"
                    style={{ padding: '0.3rem 0.65rem', fontSize: '0.82rem' }}
                  >
                    + Credit
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AddCreditScreen({
  snapshot,
  summaries,
  todayStr,
  onSaved,
}: {
  snapshot: CreditBookSnapshot;
  summaries: DerivedCustomerSummary[];
  todayStr: string;
  onSaved: () => Promise<void>;
}) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const activeCustomers = summaries.filter((s) => s.customer.status === 'active');

  const initialCustomerId = searchParams.get('customerId') ?? activeCustomers[0]?.customer.id ?? '';
  const [customerId, setCustomerId] = useState(initialCustomerId);
  const [amountGHS, setAmountGHS] = useState('');
  const [itemsSummary, setItemsSummary] = useState('');
  const [dueDate, setDueDate] = useState(
    addDaysYYYYMMDD(todayStr, snapshot.business?.defaultDueDays ?? 14)
  );
  const [submissionKey, setSubmissionKey] = useState(() => generateRandomId('sub'));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedSummary = activeCustomers.find((s) => s.customer.id === customerId);

  let parsedPreviewPesewas = 0;
  try {
    if (amountGHS.trim()) parsedPreviewPesewas = parseGHSToPesewas(amountGHS);
  } catch {
    parsedPreviewPesewas = 0;
  }

  const projectedBalance = (selectedSummary?.balancePesewas ?? 0) + Math.max(0, parsedPreviewPesewas);
  const exceedsLimit =
    selectedSummary &&
    selectedSummary.customer.creditLimitPesewas > 0 &&
    projectedBalance > selectedSummary.customer.creditLimitPesewas;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshot.currentUser || !snapshot.business) return;
    setSaving(true);
    setError(null);
    try {
      const amountPesewas = parseGHSToPesewas(amountGHS);
      await creditbookService.appendCreditEntry({
        actor: snapshot.currentUser,
        businessId: snapshot.business.id,
        customerId,
        entryType: 'CREDIT',
        amountPesewas,
        itemsSummary,
        dueDate,
        clientSubmissionKey: submissionKey,
      });
      setSubmissionKey(generateRandomId('sub'));
      await onSaved();
      navigate(`/customers/${customerId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record credit entry.');
    } finally {
      setSaving(false);
    }
  };

  if (activeCustomers.length === 0) {
    return (
      <EmptyState
        title="Add a customer first"
        description="You need at least one active customer before recording goods given on credit."
        action={
          <Link to="/customers" className="gh-btn gh-btn-primary">
            Go to Customers
          </Link>
        }
      />
    );
  }

  return (
    <div style={{ maxWidth: 600 }}>
      <PageHeader
        title="Record Goods / Service Given on Credit"
        description="Appends an immutable CREDIT entry in integer pesewas to the customer's ledger."
      />

      {error && (
        <div className="gh-alert gh-alert-error" role="alert">
          {error}
        </div>
      )}

      {exceedsLimit && selectedSummary && (
        <div className="gh-alert gh-alert-warning" role="status">
          Credit limit alert: This entry brings {selectedSummary.customer.fullName}&apos;s balance to{' '}
          {formatGHS(projectedBalance)}, above their agreed limit of{' '}
          {formatGHS(selectedSummary.customer.creditLimitPesewas)}.
        </div>
      )}

      <form className="gh-card" onSubmit={(e) => void handleSubmit(e)}>
        <div className="gh-field">
          <label className="gh-label" htmlFor="credit-customer">
            Select Customer
          </label>
          <select
            id="credit-customer"
            className="gh-select"
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            required
          >
            {activeCustomers.map((s) => (
              <option key={s.customer.id} value={s.customer.id}>
                {s.customer.fullName} — Current debt: {formatGHS(s.balancePesewas)}
              </option>
            ))}
          </select>
        </div>

        <div className="gh-field">
          <label className="gh-label" htmlFor="credit-amount">
            Credit Amount (GHS)
          </label>
          <input
            id="credit-amount"
            className="gh-input"
            inputMode="decimal"
            value={amountGHS}
            onChange={(e) => setAmountGHS(e.target.value)}
            placeholder="e.g. 125.50"
            required
          />
          <span className="gh-hint">
            Stored safely as integer pesewas ({parsedPreviewPesewas > 0 ? `${parsedPreviewPesewas} pesewas` : '0 pesewas'}).
          </span>
        </div>

        <div className="gh-field">
          <label className="gh-label" htmlFor="credit-items">
            Items / Service Summary
          </label>
          <textarea
            id="credit-items"
            className="gh-textarea"
            value={itemsSummary}
            onChange={(e) => setItemsSummary(e.target.value)}
            placeholder="e.g. 1x 25kg Royal Aroma Rice, 2L Frytol cooking oil"
            required
          />
        </div>

        <div className="gh-field">
          <label className="gh-label" htmlFor="credit-due">
            Agreed Repayment Due Date
          </label>
          <input
            id="credit-due"
            type="date"
            className="gh-input"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            required
          />
        </div>

        <button type="submit" className="gh-btn gh-btn-primary gh-btn-block" disabled={saving}>
          {saving ? 'Recording Credit Entry...' : 'Append Credit Entry'}
        </button>
      </form>
    </div>
  );
}

function RecordPaymentScreen({
  snapshot,
  summaries,
  onSaved,
}: {
  snapshot: CreditBookSnapshot;
  summaries: DerivedCustomerSummary[];
  onSaved: () => Promise<void>;
}) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const sortedCustomers = [...summaries]
    .filter((s) => s.customer.status === 'active')
    .sort((a, b) => b.balancePesewas - a.balancePesewas);

  const initialCustomerId = searchParams.get('customerId') ?? sortedCustomers[0]?.customer.id ?? '';
  const [customerId, setCustomerId] = useState(initialCustomerId);
  const [amountGHS, setAmountGHS] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('MOMO');
  const [referenceNote, setReferenceNote] = useState('');
  const [submissionKey, setSubmissionKey] = useState(() => generateRandomId('sub'));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selected = sortedCustomers.find((s) => s.customer.id === customerId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshot.currentUser || !snapshot.business) return;
    setSaving(true);
    setError(null);
    try {
      const amountPesewas = parseGHSToPesewas(amountGHS);
      await creditbookService.appendPaymentEntry({
        actor: snapshot.currentUser,
        businessId: snapshot.business.id,
        customerId,
        entryType: 'PAYMENT',
        amountPesewas,
        method,
        referenceNote,
        clientSubmissionKey: submissionKey,
      });
      setSubmissionKey(generateRandomId('sub'));
      await onSaved();
      navigate(`/customers/${customerId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record payment.');
    } finally {
      setSaving(false);
    }
  };

  if (sortedCustomers.length === 0) {
    return (
      <EmptyState
        title="No customers found"
        description="Add a customer first before recording repayments."
        action={
          <Link to="/customers" className="gh-btn gh-btn-primary">
            Go to Customers
          </Link>
        }
      />
    );
  }

  return (
    <div style={{ maxWidth: 600 }}>
      <PageHeader
        title="Record Partial or Full Repayment"
        description="Appends an immutable PAYMENT entry and immediately updates the derived balance."
      />

      {error && (
        <div className="gh-alert gh-alert-error" role="alert">
          {error}
        </div>
      )}

      <form className="gh-card" onSubmit={(e) => void handleSubmit(e)}>
        <div className="gh-field">
          <label className="gh-label" htmlFor="pay-customer">
            Customer
          </label>
          <select
            id="pay-customer"
            className="gh-select"
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            required
          >
            {sortedCustomers.map((s) => (
              <option key={s.customer.id} value={s.customer.id}>
                {s.customer.fullName} — Owes {formatGHS(Math.max(0, s.balancePesewas))}
              </option>
            ))}
          </select>
        </div>

        {selected && selected.balancePesewas > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.85rem' }}>
            <button
              type="button"
              className="gh-btn gh-btn-secondary"
              onClick={() => setAmountGHS((selected.balancePesewas / 100).toFixed(2))}
            >
              Full Balance ({formatGHS(selected.balancePesewas)})
            </button>
            <button
              type="button"
              className="gh-btn gh-btn-secondary"
              onClick={() => setAmountGHS((Math.round(selected.balancePesewas / 2) / 100).toFixed(2))}
            >
              50% Partial ({formatGHS(Math.round(selected.balancePesewas / 2))})
            </button>
          </div>
        )}

        <div className="gh-field">
          <label className="gh-label" htmlFor="pay-amount">
            Payment Received (GHS)
          </label>
          <input
            id="pay-amount"
            className="gh-input"
            inputMode="decimal"
            value={amountGHS}
            onChange={(e) => setAmountGHS(e.target.value)}
            placeholder="e.g. 200.00"
            required
          />
        </div>

        <div className="gh-field">
          <label className="gh-label" htmlFor="pay-method">
            Payment Method
          </label>
          <select
            id="pay-method"
            className="gh-select"
            value={method}
            onChange={(e) => setMethod(e.target.value as PaymentMethod)}
          >
            <option value="MOMO">Mobile Money (MTN MoMo / Telecel Cash / ATMoney)</option>
            <option value="CASH">Cash at Counter</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
          </select>
        </div>

        <div className="gh-field">
          <label className="gh-label" htmlFor="pay-ref">
            Receipt / MoMo Reference Note (Optional)
          </label>
          <input
            id="pay-ref"
            className="gh-input"
            value={referenceNote}
            onChange={(e) => setReferenceNote(e.target.value)}
            placeholder="e.g. MTN MoMo TxID 3891204411"
          />
        </div>

        <button type="submit" className="gh-btn gh-btn-primary gh-btn-block" disabled={saving}>
          {saving ? 'Recording Payment...' : 'Append Payment Entry'}
        </button>
      </form>
    </div>
  );
}

function DebtListScreen({
  mode,
  summaries,
}: {
  mode: 'outstanding' | 'overdue';
  summaries: DerivedCustomerSummary[];
}) {
  const [sortBy, setSortBy] = useState<'amount' | 'due'>('amount');
  const [search, setSearch] = useState('');

  const rows = summaries
    .filter((s) => s.customer.status === 'active' && s.balancePesewas > 0)
    .filter((s) => (mode === 'overdue' ? s.isOverdue : true))
    .filter((s) => {
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        s.customer.fullName.toLowerCase().includes(q) ||
        s.customer.phone.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (sortBy === 'due') {
        return (a.earliestUnpaidDueDate ?? '9999-12-31').localeCompare(
          b.earliestUnpaidDueDate ?? '9999-12-31'
        );
      }
      return b.balancePesewas - a.balancePesewas;
    });

  const totalPesewas = rows.reduce((acc, r) => acc + r.balancePesewas, 0);

  return (
    <div>
      <PageHeader
        title={mode === 'overdue' ? 'Overdue Debts' : 'All Outstanding Debts'}
        description={`Total across ${rows.length} customer(s): ${formatGHS(totalPesewas)}`}
      />

      <div className="gh-card" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ flex: '1 1 200px' }}>
          <label className="gh-label" htmlFor="debt-search">
            Filter Debtor
          </label>
          <input
            id="debt-search"
            className="gh-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name or phone..."
          />
        </div>
        <div style={{ flex: '0 1 220px' }}>
          <label className="gh-label" htmlFor="debt-sort">
            Sort Order
          </label>
          <select
            id="debt-sort"
            className="gh-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'amount' | 'due')}
          >
            <option value="amount">Highest Balance First</option>
            <option value="due">Earliest Due Date First</option>
          </select>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title={mode === 'overdue' ? 'Zero overdue accounts' : 'Zero outstanding debts'}
          description="All matching customer accounts are settled."
        />
      ) : (
        <div className="gh-row-list">
          {rows.map((item) => (
            <div key={item.customer.id} className="gh-row-item">
              <div>
                <Link
                  to={`/customers/${item.customer.id}`}
                  style={{ fontWeight: 800, color: 'var(--gh-text)', textDecoration: 'none' }}
                >
                  {item.customer.fullName}
                </Link>
                <div className="gh-hint">
                  {item.customer.phone || 'No phone'} • Earliest unpaid due:{' '}
                  {formatAccraDate(item.earliestUnpaidDueDate ?? '')}
                </div>
                {item.isOverdue && (
                  <span className="gh-badge gh-badge-red">{item.maxDaysOverdue} days overdue</span>
                )}
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontWeight: 800, fontSize: '1.08rem', color: 'var(--gh-danger)' }}>
                  {formatGHS(item.balancePesewas)}
                </div>
                <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.4rem', justifyContent: 'flex-end' }}>
                  <Link
                    to={`/record-payment?customerId=${item.customer.id}`}
                    className="gh-btn gh-btn-primary"
                    style={{ padding: '0.3rem 0.65rem', fontSize: '0.82rem' }}
                  >
                    Record Pay
                  </Link>
                  <Link
                    to={`/reminders?customerId=${item.customer.id}`}
                    className="gh-btn gh-btn-secondary"
                    style={{ padding: '0.3rem 0.65rem', fontSize: '0.82rem' }}
                  >
                    Remind
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CustomerHistoryScreen({
  snapshot,
  summaries,
  onChanged,
}: {
  snapshot: CreditBookSnapshot;
  summaries: DerivedCustomerSummary[];
  onChanged: () => Promise<void>;
}) {
  const { customerId } = useParams();
  const summary = summaries.find((s) => s.customer.id === customerId);

  const [reversingItem, setReversingItem] = useState<LedgerTimelineItem | null>(null);
  const [reversalReason, setReversalReason] = useState('');
  const [archiveConfirm, setArchiveConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  if (!summary) {
    return (
      <EmptyState
        title="Customer not found"
        description="This customer does not exist in your business ledger."
        action={
          <Link to="/customers" className="gh-btn gh-btn-primary">
            Back to Customers
          </Link>
        }
      />
    );
  }

  const custCredits = snapshot.creditTransactions.filter((c) => c.customerId === summary.customer.id);
  const custPayments = snapshot.payments.filter((p) => p.customerId === summary.customer.id);
  const timeline = buildCustomerTimeline(custCredits, custPayments);

  const handleConfirmReversal = async () => {
    if (!reversingItem || !snapshot.currentUser || !snapshot.business) return;
    if (reversalReason.trim().length < 3) {
      setError('Enter a clear reason (at least 3 characters) for the audit trail.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (reversingItem.kind === 'CREDIT') {
        await creditbookService.appendCreditEntry({
          actor: snapshot.currentUser,
          businessId: snapshot.business.id,
          customerId: summary.customer.id,
          entryType: 'CREDIT_REVERSAL',
          amountPesewas: reversingItem.amountPesewas,
          itemsSummary: reversingItem.description,
          dueDate: reversingItem.dueDate ?? todayAccraDate(),
          reversesEntryId: reversingItem.id,
          reversalReason,
          clientSubmissionKey: `rev_${reversingItem.id}`,
        });
      } else if (reversingItem.kind === 'PAYMENT') {
        await creditbookService.appendPaymentEntry({
          actor: snapshot.currentUser,
          businessId: snapshot.business.id,
          customerId: summary.customer.id,
          entryType: 'PAYMENT_REVERSAL',
          amountPesewas: reversingItem.amountPesewas,
          method: reversingItem.method ?? 'CASH',
          referenceNote: `Reversal of ${reversingItem.id}`,
          reversesEntryId: reversingItem.id,
          reversalReason,
          clientSubmissionKey: `rev_${reversingItem.id}`,
        });
      }
      setReversingItem(null);
      setReversalReason('');
      await onChanged();
      setSuccess('Reversing entry appended cleanly. Original entry preserved for audit.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post reversing entry.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={summary.customer.fullName}
        description={`${summary.customer.phone || 'No phone'} • ${summary.customer.landmarkOrArea || 'No landmark'}`}
        actions={
          <>
            <Link
              to={`/add-credit?customerId=${summary.customer.id}`}
              className="gh-btn gh-btn-primary"
            >
              + Add Credit
            </Link>
            <Link
              to={`/record-payment?customerId=${summary.customer.id}`}
              className="gh-btn gh-btn-secondary"
            >
              + Record Payment
            </Link>
            <button
              type="button"
              className="gh-btn gh-btn-secondary"
              onClick={() => setArchiveConfirm(true)}
            >
              {summary.customer.status === 'active' ? 'Archive' : 'Restore'}
            </button>
          </>
        }
      />

      {error && (
        <div className="gh-alert gh-alert-error" role="alert">
          {error}
        </div>
      )}
      {success && (
        <div className="gh-alert gh-alert-success" role="status">
          {success}
        </div>
      )}

      <div className="gh-grid-stats">
        <StatCard
          label="Derived Balance"
          value={formatGHS(summary.balancePesewas)}
          tone={summary.balancePesewas > 0 ? 'danger' : 'positive'}
          hint={summary.isOverdue ? `${summary.maxDaysOverdue} days overdue` : 'Up to date'}
        />
        <StatCard
          label="Net Credit Given"
          value={formatGHS(summary.netCreditIssuedPesewas)}
        />
        <StatCard
          label="Net Payments Received"
          value={formatGHS(summary.netPaymentsReceivedPesewas)}
          tone="positive"
        />
        <StatCard
          label="Agreed Credit Limit"
          value={formatGHS(summary.customer.creditLimitPesewas)}
        />
      </div>

      <div className="gh-card">
        <h2 style={{ margin: '0 0 0.35rem', fontSize: '1.05rem' }}>
          Immutable Append-Only Ledger Statement ({timeline.length} entries)
        </h2>
        <p className="gh-hint" style={{ margin: '0 0 0.9rem' }}>
          Entries can never be edited or deleted. Use &ldquo;Reverse Entry&rdquo; to post an offsetting adjustment.
        </p>

        {timeline.length === 0 ? (
          <EmptyState
            title="No ledger entries yet"
            description="Record credit or payment above to start this customer's ledger."
          />
        ) : (
          <div className="gh-row-list">
            {[...timeline].reverse().map((entry) => (
              <div key={entry.id} className="gh-row-item">
                <div style={{ flex: '1 1 240px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
                    <span
                      className={`gh-badge ${
                        entry.kind === 'CREDIT'
                          ? 'gh-badge-amber'
                          : entry.kind === 'PAYMENT'
                            ? 'gh-badge-green'
                            : 'gh-badge-blue'
                      }`}
                    >
                      {entry.kind.replace('_', ' ')}
                    </span>
                    <span className="gh-hint">
                      {formatAccraDateTime(entry.createdAt)} • by {entry.recordedByName}
                    </span>
                  </div>
                  <div style={{ fontWeight: 700, marginTop: '0.25rem' }}>{entry.description}</div>
                  {entry.dueDate && entry.kind === 'CREDIT' && (
                    <div className="gh-hint">Agreed Due Date: {formatAccraDate(entry.dueDate)}</div>
                  )}
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div
                    style={{
                      fontWeight: 800,
                      color: entry.signedDeltaPesewas > 0 ? 'var(--gh-danger)' : 'var(--gh-primary)',
                    }}
                  >
                    {entry.signedDeltaPesewas > 0 ? '+' : '-'}
                    {formatGHS(entry.amountPesewas)}
                  </div>
                  <div className="gh-hint">
                    Running Balance: <strong>{formatGHS(entry.runningBalancePesewas)}</strong>
                  </div>
                  {(entry.kind === 'CREDIT' || entry.kind === 'PAYMENT') && !entry.alreadyReversed && (
                    <button
                      type="button"
                      className="gh-btn gh-btn-secondary"
                      style={{ marginTop: '0.35rem', padding: '0.25rem 0.6rem', fontSize: '0.78rem' }}
                      onClick={() => {
                        setReversingItem(entry);
                        setReversalReason('');
                      }}
                    >
                      Reverse Entry
                    </button>
                  )}
                  {(entry.kind === 'CREDIT' || entry.kind === 'PAYMENT') && entry.alreadyReversed && (
                    <span className="gh-badge gh-badge-blue" style={{ marginTop: '0.35rem' }}>
                      Reversed
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {reversingItem && (
        <div className="gh-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="rev-modal-title">
          <div className="gh-modal">
            <h2 id="rev-modal-title" style={{ margin: '0 0 0.5rem', fontSize: '1.1rem' }}>
              Post Reversing Ledger Entry
            </h2>
            <p className="gh-hint" style={{ margin: '0 0 0.85rem' }}>
              Original entry ({formatGHS(reversingItem.amountPesewas)}) stays in history. This appends an offsetting{' '}
              {reversingItem.kind}_REVERSAL entry.
            </p>
            <div className="gh-field">
              <label className="gh-label" htmlFor="rev-reason">
                Reason for Reversal (Required for Audit Log)
              </label>
              <input
                id="rev-reason"
                className="gh-input"
                value={reversalReason}
                onChange={(e) => setReversalReason(e.target.value)}
                placeholder="e.g. Returned goods / Clerk entered wrong customer"
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button
                type="button"
                className="gh-btn gh-btn-secondary"
                onClick={() => setReversingItem(null)}
                disabled={busy}
              >
                Cancel
              </button>
              <button
                type="button"
                className="gh-btn gh-btn-danger"
                onClick={() => void handleConfirmReversal()}
                disabled={busy}
              >
                {busy ? 'Appending...' : 'Confirm Reversing Entry'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={archiveConfirm}
        title={summary.customer.status === 'active' ? 'Archive Customer?' : 'Restore Customer?'}
        message="Archiving hides the customer from active selectors while preserving 100% of their ledger history."
        confirmLabel={summary.customer.status === 'active' ? 'Archive Customer' : 'Restore Customer'}
        busy={busy}
        onCancel={() => setArchiveConfirm(false)}
        onConfirm={() => {
          if (!snapshot.currentUser || !snapshot.business) return;
          setBusy(true);
          creditbookService
            .setCustomerArchived({
              actor: snapshot.currentUser,
              businessId: snapshot.business.id,
              customerId: summary.customer.id,
              archived: summary.customer.status === 'active',
            })
            .then(() => onChanged())
            .finally(() => {
              setBusy(false);
              setArchiveConfirm(false);
            });
        }}
      />
    </div>
  );
}

function RemindersScreen({
  snapshot,
  summaries,
  onSaved,
}: {
  snapshot: CreditBookSnapshot;
  summaries: DerivedCustomerSummary[];
  onSaved: () => Promise<void>;
}) {
  const [searchParams] = useSearchParams();
  const debtors = summaries.filter((s) => s.customer.status === 'active' && s.balancePesewas > 0);
  const initialId = searchParams.get('customerId') ?? debtors[0]?.customer.id ?? '';

  const [customerId, setCustomerId] = useState(initialId);
  const [tone, setTone] = useState<'FRIENDLY_GHANA' | 'FORMAL'>(
    snapshot.settings?.politeReminderTone ?? 'FRIENDLY_GHANA'
  );
  const [channel, setChannel] = useState<ReminderChannel>('WHATSAPP');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const selected = debtors.find((d) => d.customer.id === customerId) ?? debtors[0];

  const draft = useMemo(() => {
    if (!selected || !snapshot.business) return null;
    return generatePoliteReminder({
      customerName: selected.customer.fullName,
      businessName: snapshot.business.name,
      balancePesewas: selected.balancePesewas,
      dueDate: selected.earliestUnpaidDueDate,
      tone,
      useAiMock: snapshot.settings?.aiWordingEnabled ?? false,
    });
  }, [selected, snapshot.business, snapshot.settings?.aiWordingEnabled, tone]);

  const handleLogAndCopy = async () => {
    if (!selected || !draft || !snapshot.currentUser || !snapshot.business) return;
    setSaving(true);
    setFeedback(null);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(draft.message);
      }
      await creditbookService.logReminder({
        actor: snapshot.currentUser,
        businessId: snapshot.business.id,
        customerId: selected.customer.id,
        channel,
        messageText: draft.message,
        snapshotBalancePesewas: selected.balancePesewas,
      });
      await onSaved();
      setFeedback('Reminder copied to clipboard and logged in Reminder History.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Could not log reminder.');
    } finally {
      setSaving(false);
    }
  };

  const whatsappHref =
    selected?.customer.phone && draft
      ? `https://wa.me/233${selected.customer.phone.replace(/^(\+233|0)/, '')}?text=${encodeURIComponent(
          draft.message
        )}`
      : null;

  return (
    <div>
      <PageHeader
        title="Polite Payment Reminders"
        description="Deterministic balance reminders ready for WhatsApp or SMS at zero platform cost."
      />

      {feedback && (
        <div className="gh-alert gh-alert-success" role="status">
          {feedback}
        </div>
      )}

      {debtors.length === 0 ? (
        <EmptyState
          title="No customers currently owe money"
          description="Reminders appear here whenever a customer has a positive derived balance."
        />
      ) : (
        <div className="gh-grid-2">
          <div className="gh-card">
            <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Compose Polite Reminder</h2>

            <div className="gh-field">
              <label className="gh-label" htmlFor="rem-cust">
                Debtor
              </label>
              <select
                id="rem-cust"
                className="gh-select"
                value={selected?.customer.id ?? ''}
                onChange={(e) => setCustomerId(e.target.value)}
              >
                {debtors.map((d) => (
                  <option key={d.customer.id} value={d.customer.id}>
                    {d.customer.fullName} ({formatGHS(d.balancePesewas)})
                  </option>
                ))}
              </select>
            </div>

            <div className="gh-field">
              <label className="gh-label" htmlFor="rem-tone">
                Wording Tone
              </label>
              <select
                id="rem-tone"
                className="gh-select"
                value={tone}
                onChange={(e) => setTone(e.target.value as 'FRIENDLY_GHANA' | 'FORMAL')}
              >
                <option value="FRIENDLY_GHANA">Warm Ghanaian Trader (Akwaaba / Medaase)</option>
                <option value="FORMAL">Formal Business Statement</option>
              </select>
            </div>

            <div className="gh-field">
              <label className="gh-label" htmlFor="rem-channel">
                Log Channel
              </label>
              <select
                id="rem-channel"
                className="gh-select"
                value={channel}
                onChange={(e) => setChannel(e.target.value as ReminderChannel)}
              >
                <option value="WHATSAPP">WhatsApp Message</option>
                <option value="SMS">Standard SMS</option>
                <option value="CALL_LOG">Phone Call Follow-Up</option>
              </select>
            </div>

            {draft && (
              <div className="gh-field">
                <span className="gh-label">
                  Generated Message ({draft.provider === 'deterministic-template' ? 'Deterministic Template' : 'Mock AI Wording'})
                </span>
                <div
                  style={{
                    background: 'var(--gh-surface-alt)',
                    padding: '0.85rem',
                    borderRadius: 8,
                    fontSize: '0.92rem',
                    border: '1px solid var(--gh-border)',
                  }}
                >
                  {draft.message}
                </div>
                {draft.disclaimer && <span className="gh-hint">{draft.disclaimer}</span>}
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              <button
                type="button"
                className="gh-btn gh-btn-primary"
                onClick={() => void handleLogAndCopy()}
                disabled={saving}
              >
                {saving ? 'Logging...' : 'Copy Text & Log Reminder'}
              </button>
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  className="gh-btn gh-btn-secondary"
                >
                  Open in WhatsApp
                </a>
              )}
            </div>
          </div>

          <div className="gh-card">
            <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>
              Recent Reminder Log ({snapshot.reminders.length})
            </h2>
            {snapshot.reminders.length === 0 ? (
              <p className="gh-hint">No reminders logged yet.</p>
            ) : (
              <div className="gh-row-list">
                {snapshot.reminders.slice(0, 10).map((rem) => {
                  const cust = snapshot.customers.find((c) => c.id === rem.customerId);
                  return (
                    <div key={rem.id} className="gh-row-item">
                      <div>
                        <strong>{cust?.fullName ?? rem.customerId}</strong>{' '}
                        <span className="gh-badge gh-badge-blue">{rem.channel}</span>
                        <div className="gh-hint">
                          {formatAccraDateTime(rem.createdAt)} • Snapshot: {formatGHS(rem.snapshotBalancePesewas)}
                        </div>
                        <div style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>{rem.messageText}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ReportsScreen({
  snapshot,
  summaries,
  todayStr,
}: {
  snapshot: CreditBookSnapshot;
  summaries: DerivedCustomerSummary[];
  todayStr: string;
}) {
  const [selectedMonth, setSelectedMonth] = useState(currentMonthKeyAccra());

  const dailyReport = computePeriodReport(
    todayStr,
    `Daily (${formatAccraDate(todayStr)})`,
    snapshot.creditTransactions,
    snapshot.payments,
    summaries
  );
  const monthlyReport = computePeriodReport(
    selectedMonth,
    `Month (${selectedMonth})`,
    snapshot.creditTransactions,
    snapshot.payments,
    summaries
  );

  return (
    <div>
      <PageHeader
        title="Daily & Monthly Debt Reports"
        description="Deterministic financial summaries calculated strictly from integer pesewa ledger entries."
      />

      <div className="gh-card" style={{ maxWidth: 320 }}>
        <label className="gh-label" htmlFor="rep-month">
          Select Report Month (Africa/Accra)
        </label>
        <input
          id="rep-month"
          type="month"
          className="gh-input"
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
        />
      </div>

      <h2 style={{ fontSize: '1.08rem', margin: '0 0 0.6rem' }}>{dailyReport.periodLabel}</h2>
      <div className="gh-grid-stats">
        <StatCard label="Credit Given Today" value={formatGHS(dailyReport.creditIssuedPesewas)} />
        <StatCard
          label="Payments Collected Today"
          value={formatGHS(dailyReport.paymentsCollectedPesewas)}
          tone="positive"
        />
        <StatCard label="Net Debt Change Today" value={formatGHS(dailyReport.netChangePesewas)} />
        <StatCard label="Daily Recovery Ratio" value={`${dailyReport.recoveryRatePercent}%`} />
      </div>

      <h2 style={{ fontSize: '1.08rem', margin: '1.25rem 0 0.6rem' }}>{monthlyReport.periodLabel}</h2>
      <div className="gh-grid-stats">
        <StatCard label="Monthly Credit Issued" value={formatGHS(monthlyReport.creditIssuedPesewas)} />
        <StatCard
          label="Monthly Payments Collected"
          value={formatGHS(monthlyReport.paymentsCollectedPesewas)}
          tone="positive"
        />
        <StatCard label="Monthly Net Change" value={formatGHS(monthlyReport.netChangePesewas)} />
        <StatCard label="Monthly Recovery Rate" value={`${monthlyReport.recoveryRatePercent}%`} />
      </div>

      <div className="gh-card" style={{ marginTop: '1rem' }}>
        <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Debtor Ageing Breakdown</h2>
        <div className="gh-grid-stats" style={{ marginBottom: 0 }}>
          <StatCard
            label="Current (Not Yet Due)"
            value={formatGHS(monthlyReport.ageingBuckets.currentPesewas)}
            tone="positive"
          />
          <StatCard
            label="1–14 Days Overdue"
            value={formatGHS(monthlyReport.ageingBuckets.days1To14Pesewas)}
            tone="warning"
          />
          <StatCard
            label="15–30 Days Overdue"
            value={formatGHS(monthlyReport.ageingBuckets.days15To30Pesewas)}
            tone="danger"
          />
          <StatCard
            label="30+ Days Overdue"
            value={formatGHS(monthlyReport.ageingBuckets.daysOver30Pesewas)}
            tone="danger"
          />
        </div>
      </div>
    </div>
  );
}

function SettingsScreen({
  snapshot,
  onChanged,
  onSignedOut,
  onSwitchDemoUid,
}: {
  snapshot: CreditBookSnapshot;
  onChanged: () => Promise<void>;
  onSignedOut: () => void;
  onSwitchDemoUid: (uid: string) => void;
}) {
  const isOwner = snapshot.membership?.role === 'owner';
  const [tone, setTone] = useState<'FRIENDLY_GHANA' | 'FORMAL'>(
    snapshot.settings?.politeReminderTone ?? 'FRIENDLY_GHANA'
  );
  const [graceDays, setGraceDays] = useState(String(snapshot.settings?.overdueGraceDays ?? 0));
  const [aiWordingEnabled, setAiWordingEnabled] = useState(
    snapshot.settings?.aiWordingEnabled ?? false
  );

  const [staffUid, setStaffUid] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');

  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshot.currentUser || !snapshot.business || !isOwner) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await creditbookService.updateBusinessSettings({
        actor: snapshot.currentUser,
        businessId: snapshot.business.id,
        politeReminderTone: tone,
        overdueGraceDays: Number.parseInt(graceDays, 10),
        aiWordingEnabled,
      });
      await onChanged();
      setMessage('Business settings updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update settings.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshot.currentUser || !snapshot.business || !isOwner) return;
    setBusy(true);
    setError(null);
    try {
      await creditbookService.manageStaffMember({
        actor: snapshot.currentUser,
        businessId: snapshot.business.id,
        staffUid,
        memberName: staffName,
        memberEmail: staffEmail,
        role: 'staff',
        active: true,
      });
      setStaffUid('');
      setStaffName('');
      setStaffEmail('');
      await onChanged();
      setMessage('Staff member access granted and recorded in audit log.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add staff member.');
    } finally {
      setBusy(false);
    }
  };

  const handleSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshot.currentUser) return;
    setBusy(true);
    setError(null);
    try {
      await creditbookService.createSupportTicket({
        actor: snapshot.currentUser,
        businessName: snapshot.business?.name ?? 'Trader Account',
        subject: ticketSubject,
        message: ticketMessage,
      });
      setTicketSubject('');
      setTicketMessage('');
      await onChanged();
      setMessage('Support request submitted to platform support without exposing customer ledgers.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send support ticket.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Settings, Staff Roles & Account"
        description={`Signed in as ${snapshot.currentUser?.fullName} (${snapshot.currentUser?.email})`}
        actions={
          <button
            type="button"
            className="gh-btn gh-btn-danger"
            onClick={() => {
              void creditbookService.signOutUser().then(onSignedOut);
            }}
          >
            Sign Out
          </button>
        }
      />

      {error && (
        <div className="gh-alert gh-alert-error" role="alert">
          {error}
        </div>
      )}
      {message && (
        <div className="gh-alert gh-alert-success" role="status">
          {message}
        </div>
      )}

      {snapshot.business && (
        <div className="gh-grid-2">
          <form className="gh-card" onSubmit={(e) => void handleSaveSettings(e)}>
            <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Ledger & Reminder Preferences</h2>
            <div className="gh-field">
              <label className="gh-label" htmlFor="set-tone">
                Default Reminder Tone
              </label>
              <select
                id="set-tone"
                className="gh-select"
                value={tone}
                onChange={(e) => setTone(e.target.value as 'FRIENDLY_GHANA' | 'FORMAL')}
                disabled={!isOwner}
              >
                <option value="FRIENDLY_GHANA">Warm Ghanaian Trader</option>
                <option value="FORMAL">Formal Statement</option>
              </select>
            </div>
            <div className="gh-field">
              <label className="gh-label" htmlFor="set-grace">
                Overdue Grace Days (0–30)
              </label>
              <input
                id="set-grace"
                type="number"
                min={0}
                max={30}
                className="gh-input"
                value={graceDays}
                onChange={(e) => setGraceDays(e.target.value)}
                disabled={!isOwner}
              />
            </div>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                minHeight: 44,
                fontSize: '0.9rem',
                marginBottom: '0.75rem',
              }}
            >
              <input
                type="checkbox"
                checked={aiWordingEnabled}
                onChange={(e) => setAiWordingEnabled(e.target.checked)}
                disabled={!isOwner}
              />
              Enable optional AI wording interface (Off by default; uses deterministic figures)
            </label>
            <button type="submit" className="gh-btn gh-btn-primary" disabled={!isOwner || busy}>
              {isOwner ? 'Save Preferences' : 'Owner Only'}
            </button>
          </form>

          <div className="gh-card">
            <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>
              Business Staff Members ({snapshot.members.length})
            </h2>
            <div className="gh-row-list" style={{ marginBottom: '1rem' }}>
              {snapshot.members.map((m) => (
                <div key={m.id} className="gh-row-item">
                  <div>
                    <strong>{m.memberName}</strong>{' '}
                    <span className="gh-badge gh-badge-green">{m.role}</span>
                    {!m.active && <span className="gh-badge gh-badge-red">Inactive</span>}
                    <div className="gh-hint">{m.memberEmail}</div>
                  </div>
                  {isOwner && m.role === 'staff' && (
                    <button
                      type="button"
                      className="gh-btn gh-btn-secondary"
                      style={{ padding: '0.3rem 0.65rem', fontSize: '0.8rem' }}
                      onClick={() => {
                        if (!snapshot.currentUser || !snapshot.business) return;
                        void creditbookService
                          .manageStaffMember({
                            actor: snapshot.currentUser,
                            businessId: snapshot.business.id,
                            staffUid: m.uid,
                            memberName: m.memberName,
                            memberEmail: m.memberEmail,
                            role: 'staff',
                            active: !m.active,
                          })
                          .then(onChanged);
                      }}
                    >
                      {m.active ? 'Deactivate' : 'Reactivate'}
                    </button>
                  )}
                </div>
              ))}
            </div>

            {isOwner && (
              <form onSubmit={(e) => void handleAddStaff(e)}>
                <h3 style={{ fontSize: '0.95rem', margin: '0 0 0.5rem' }}>Grant Staff Access</h3>
                <div className="gh-field">
                  <label className="gh-label" htmlFor="stf-uid">
                    Staff User UID
                  </label>
                  <input
                    id="stf-uid"
                    className="gh-input"
                    value={staffUid}
                    onChange={(e) => setStaffUid(e.target.value)}
                    placeholder="Firebase Auth UID"
                    required
                  />
                </div>
                <div className="gh-field">
                  <label className="gh-label" htmlFor="stf-name">
                    Staff Name
                  </label>
                  <input
                    id="stf-name"
                    className="gh-input"
                    value={staffName}
                    onChange={(e) => setStaffName(e.target.value)}
                    placeholder="e.g. Efua Boateng"
                    required
                  />
                </div>
                <div className="gh-field">
                  <label className="gh-label" htmlFor="stf-email">
                    Staff Email
                  </label>
                  <input
                    id="stf-email"
                    type="email"
                    className="gh-input"
                    value={staffEmail}
                    onChange={(e) => setStaffEmail(e.target.value)}
                    placeholder="efua@madinastore.gh"
                    required
                  />
                </div>
                <button type="submit" className="gh-btn gh-btn-secondary" disabled={busy}>
                  Add Staff Member
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {snapshot.currentUser?.platformRole !== 'admin' && (
        <form className="gh-card" onSubmit={(e) => void handleSupportSubmit(e)}>
          <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.05rem' }}>Contact Platform Support</h2>
          <p className="gh-hint" style={{ margin: '0 0 0.75rem' }}>
            Privacy note (Act 843): Support tickets never share your customer names or debt balances with platform admins.
          </p>
          <div className="gh-field">
            <label className="gh-label" htmlFor="sup-sub">
              Subject
            </label>
            <input
              id="sup-sub"
              className="gh-input"
              value={ticketSubject}
              onChange={(e) => setTicketSubject(e.target.value)}
              placeholder="e.g. Question about adding a shop attendant"
              required
            />
          </div>
          <div className="gh-field">
            <label className="gh-label" htmlFor="sup-msg">
              Message
            </label>
            <textarea
              id="sup-msg"
              className="gh-textarea"
              value={ticketMessage}
              onChange={(e) => setTicketMessage(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="gh-btn gh-btn-secondary" disabled={busy}>
            Submit Support Request
          </button>
        </form>
      )}

      {snapshot.mode === 'demo-local' && (
        <div className="gh-card">
          <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.05rem' }}>Local Demo Controls & Role Testing</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="gh-btn gh-btn-secondary"
              onClick={() => onSwitchDemoUid('usr_abena_owner')}
            >
              Switch to Owner (Abena)
            </button>
            <button
              type="button"
              className="gh-btn gh-btn-secondary"
              onClick={() => onSwitchDemoUid('usr_kwesi_staff')}
            >
              Switch to Staff (Kwesi)
            </button>
            <button
              type="button"
              className="gh-btn gh-btn-secondary"
              onClick={() => onSwitchDemoUid('usr_platform_admin')}
            >
              Switch to Platform Admin (Nii Armah)
            </button>
            <button
              type="button"
              className="gh-btn gh-btn-danger"
              onClick={() => {
                creditbookService.resetDemoData();
                onSwitchDemoUid('usr_abena_owner');
              }}
            >
              Reset Demo Seed Data
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminSupportScreen({
  snapshot,
  onChanged,
}: {
  snapshot: CreditBookSnapshot;
  onChanged: () => Promise<void>;
}) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'in_review' | 'resolved'>('all');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (snapshot.currentUser?.platformRole !== 'admin') {
    return (
      <div className="gh-card" role="alert">
        <h1 style={{ margin: '0 0 0.5rem', fontSize: '1.2rem', color: 'var(--gh-danger)' }}>
          Access Denied — Platform Administrator Only
        </h1>
        <p className="gh-hint">
          Your role ({snapshot.membership?.role ?? 'user'}) cannot access platform administration. Enforced by both UI guards and Firestore Security Rules.
        </p>
        <Link to="/" className="gh-btn gh-btn-primary">
          Return to Dashboard
        </Link>
      </div>
    );
  }

  const tickets = snapshot.supportTickets.filter((t) =>
    statusFilter === 'all' ? true : t.status === statusFilter
  );

  const updateStatus = async (ticketId: string, status: 'open' | 'in_review' | 'resolved') => {
    if (!snapshot.currentUser) return;
    setBusyId(ticketId);
    setFeedback(null);
    try {
      await creditbookService.updateSupportTicketStatus({
        actor: snapshot.currentUser,
        ticketId,
        status,
        resolutionNote: notes[ticketId] ?? '',
      });
      await onChanged();
      setFeedback(`Support ticket ${ticketId} marked ${status} and logged to audit trail.`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Platform Support & Audit Administration"
        description="Strict tenant isolation enforced: Platform admins manage support tickets without reading private business customer ledgers."
      />

      {feedback && (
        <div className="gh-alert gh-alert-success" role="status">
          {feedback}
        </div>
      )}

      <div className="gh-card" style={{ maxWidth: 320 }}>
        <label className="gh-label" htmlFor="adm-filter">
          Filter Support Tickets
        </label>
        <select
          id="adm-filter"
          className="gh-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'open' | 'in_review' | 'resolved')}
        >
          <option value="all">All Statuses</option>
          <option value="open">Open</option>
          <option value="in_review">In Review</option>
          <option value="resolved">Resolved</option>
        </select>
      </div>

      <div className="gh-grid-2">
        <div className="gh-card">
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>
            Merchant Support Queue ({tickets.length})
          </h2>
          {tickets.length === 0 ? (
            <EmptyState title="No tickets in this view" description="All merchant support items are clear." />
          ) : (
            <div className="gh-row-list">
              {tickets.map((t) => (
                <div key={t.id} className="gh-row-item">
                  <div style={{ width: '100%' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                      <strong>{t.subject}</strong>
                      <span className="gh-badge gh-badge-blue">{t.status}</span>
                    </div>
                    <div className="gh-hint">
                      {t.businessName} • {formatAccraDateTime(t.createdAt)}
                    </div>
                    <p style={{ margin: '0.4rem 0', fontSize: '0.9rem' }}>{t.message}</p>
                    <input
                      className="gh-input"
                      aria-label={`Resolution note for ${t.subject}`}
                      placeholder="Admin resolution note..."
                      value={notes[t.id] ?? t.resolutionNote}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [t.id]: e.target.value }))}
                      style={{ marginBottom: '0.5rem' }}
                    />
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="gh-btn gh-btn-secondary"
                        disabled={busyId === t.id}
                        onClick={() => void updateStatus(t.id, 'in_review')}
                      >
                        Mark In Review
                      </button>
                      <button
                        type="button"
                        className="gh-btn gh-btn-primary"
                        disabled={busyId === t.id}
                        onClick={() => void updateStatus(t.id, 'resolved')}
                      >
                        Resolve Ticket
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="gh-card">
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>
            Immutable Audit History ({snapshot.auditLogs.length})
          </h2>
          <div className="gh-row-list">
            {snapshot.auditLogs.map((log) => (
              <div key={log.id} className="gh-row-item">
                <div>
                  <span className="gh-badge gh-badge-amber">{log.action}</span>
                  <div style={{ fontWeight: 700, marginTop: '0.2rem' }}>{log.details}</div>
                  <div className="gh-hint">
                    Actor: {log.actorName} • {formatAccraDateTime(log.createdAt)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
