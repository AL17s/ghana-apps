import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BrowserRouter, HashRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import {
  AppShell,
  EmptyState,
  LoadingState,
  PageHeader,
  StatCard,
  currentMonthKeyAccra,
  formatAccraDate,
  formatAccraDateTime,
  formatGHS,
  generateRandomId,
  parseGHSToPesewas,
  todayAccraDate,
  type NavItem,
} from '@ghana-apps/core';
import {
  computeMerchantReport,
  computeSaleFromCart,
  deriveCatalogueStock,
  deriveCustomerCredits,
  type CartDraftLine,
  type CustomerCreditSummary,
  type VariantStockView,
} from './domain/operations';
import {
  askGebBusinessAssistant,
  type GebQuestionTopic,
} from './services/gebAssistantService';
import { marketmateService, type MarketMateSnapshot } from './services/marketmateService';
import type { MerchantRole, SalePaymentMode } from './types';

const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter;

function shiftDateYYYYMMDD(baseDate: string, deltaDays: number): string {
  const ms = Date.parse(`${baseDate}T00:00:00Z`) + deltaDays * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

const MERCHANT_NAV: NavItem[] = [
  { to: '/', label: 'Dashboard', shortLabel: 'Home', primaryMobile: true },
  { to: '/add-sale', label: 'Add Sale (POS)', shortLabel: '+ Sale', primaryMobile: true },
  { to: '/products', label: 'Products', shortLabel: 'Products', primaryMobile: true },
  { to: '/inventory', label: 'Inventory & Stock', shortLabel: 'Stock', primaryMobile: true },
  { to: '/sales-history', label: 'Sales History' },
  { to: '/add-expense', label: 'Add Expense' },
  { to: '/expenses', label: 'Expenses' },
  { to: '/customers', label: 'Customers' },
  { to: '/credit-book', label: 'Credit Book' },
  { to: '/customer-payments', label: 'Customer Payments' },
  { to: '/suppliers', label: 'Suppliers' },
  { to: '/reports', label: 'Reports & Profit' },
  { to: '/notifications', label: 'Notifications' },
  { to: '/onboarding', label: 'Merchant Guide' },
  { to: '/business-setup', label: 'Business Setup' },
  { to: '/settings', label: 'Settings & Roles' },
  { to: '/admin', label: 'Admin & Audit' },
];

export function App() {
  return (
    <Router>
      <MarketMateWorkspace />
    </Router>
  );
}

function MarketMateWorkspace() {
  const [authUid, setAuthUid] = useState<string | null | undefined>(undefined);
  const [snapshot, setSnapshot] = useState<MarketMateSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async (uid: string | null) => {
    setLoading(true);
    setError(null);
    try {
      const snap = await marketmateService.loadSnapshot(uid);
      setSnapshot(snap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load MarketMate GH.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    return marketmateService.subscribeAuth((uid) => {
      setAuthUid(uid);
      void refresh(uid);
    });
  }, [refresh]);

  const reload = useCallback(async () => {
    if (authUid !== undefined) await refresh(authUid);
  }, [authUid, refresh]);

  const todayStr = todayAccraDate();

  const stockViews = useMemo<VariantStockView[]>(() => {
    if (!snapshot) return [];
    return deriveCatalogueStock(
      snapshot.products,
      snapshot.variants,
      snapshot.inventoryTransactions
    );
  }, [snapshot]);

  const creditSummaries = useMemo<CustomerCreditSummary[]>(() => {
    if (!snapshot) return [];
    return deriveCustomerCredits(
      snapshot.customers,
      snapshot.customerCredit,
      snapshot.creditPayments,
      todayStr
    );
  }, [snapshot, todayStr]);

  if (authUid === undefined || (loading && !snapshot)) {
    return (
      <div style={{ maxWidth: 480, margin: '3rem auto', padding: '1rem' }}>
        <LoadingState message="Loading MarketMate GH..." />
      </div>
    );
  }

  if (!authUid || !snapshot?.currentUser) {
    return (
      <LoginScreen
        isFirebase={marketmateService.isFirebaseConfigured()}
        onSignedIn={(uid) => {
          setAuthUid(uid);
          void refresh(uid);
        }}
      />
    );
  }

  const isPlatAdmin = snapshot.currentUser.platformRole === 'admin';
  const role: MerchantRole = snapshot.membership?.role ?? 'owner';
  const roleLabel = isPlatAdmin ? 'Platform Admin' : role.toUpperCase();

  return (
    <AppShell
      appName="MarketMate GH"
      appShortMark="MM"
      subtitle={
        isPlatAdmin
          ? 'Platform Governance & Merchant Support'
          : snapshot.business
            ? `${snapshot.business.name} • ${snapshot.business.location}`
            : 'Setup your Ghanaian business'
      }
      roleLabel={roleLabel}
      dataModeLabel={snapshot.mode === 'firebase' ? 'Firebase Spark' : 'Local Demo'}
      bannerNotice="MarketMate Integrity Rules: Stock on hand is always derived from inventory_transactions. Sale totals use immutable price snapshots."
      navItems={
        isPlatAdmin
          ? [
              { to: '/admin', label: 'Platform Admin', shortLabel: 'Admin', primaryMobile: true },
              { to: '/settings', label: 'Account & Role Switcher', shortLabel: 'Account', primaryMobile: true },
            ]
          : MERCHANT_NAV
      }
      isAdmin={isPlatAdmin || role === 'owner'}
      headerActions={
        <button
          type="button"
          className="gh-btn gh-btn-secondary"
          onClick={() => void reload()}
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
          path="/login"
          element={<Navigate to="/" replace />}
        />
        <Route path="/onboarding" element={<OnboardingScreen />} />
        <Route
          path="/business-setup"
          element={<BusinessSetupScreen snapshot={snapshot} onSaved={reload} />}
        />
        <Route
          path="/"
          element={
            isPlatAdmin ? (
              <Navigate to="/admin" replace />
            ) : !snapshot.business ? (
              <Navigate to="/business-setup" replace />
            ) : (
              <DashboardScreen
                snapshot={snapshot}
                stockViews={stockViews}
                creditSummaries={creditSummaries}
                todayStr={todayStr}
              />
            )
          }
        />
        <Route
          path="/products"
          element={
            <RequireShop snapshot={snapshot}>
              <ProductsScreen
                snapshot={snapshot}
                role={role}
                stockViews={stockViews}
                onChanged={reload}
              />
            </RequireShop>
          }
        />
        <Route
          path="/add-sale"
          element={
            <RequireShop snapshot={snapshot}>
              <AddSaleScreen
                snapshot={snapshot}
                stockViews={stockViews}
                todayStr={todayStr}
                onSaved={reload}
              />
            </RequireShop>
          }
        />
        <Route
          path="/sales-history"
          element={
            <RequireShop snapshot={snapshot}>
              <SalesHistoryScreen snapshot={snapshot} />
            </RequireShop>
          }
        />
        <Route
          path="/add-expense"
          element={
            <RequireShop snapshot={snapshot}>
              <AddExpenseScreen snapshot={snapshot} onSaved={reload} />
            </RequireShop>
          }
        />
        <Route
          path="/expenses"
          element={
            <RequireShop snapshot={snapshot}>
              <ExpensesScreen snapshot={snapshot} />
            </RequireShop>
          }
        />
        <Route
          path="/inventory"
          element={
            <RequireShop snapshot={snapshot}>
              <InventoryScreen
                snapshot={snapshot}
                role={role}
                stockViews={stockViews}
                onChanged={reload}
              />
            </RequireShop>
          }
        />
        <Route
          path="/customers"
          element={
            <RequireShop snapshot={snapshot}>
              <CustomersScreen
                snapshot={snapshot}
                creditSummaries={creditSummaries}
                onChanged={reload}
              />
            </RequireShop>
          }
        />
        <Route
          path="/credit-book"
          element={
            <RequireShop snapshot={snapshot}>
              <CreditBookScreen creditSummaries={creditSummaries} />
            </RequireShop>
          }
        />
        <Route
          path="/customer-payments"
          element={
            <RequireShop snapshot={snapshot}>
              <CustomerPaymentsScreen
                snapshot={snapshot}
                creditSummaries={creditSummaries}
                onChanged={reload}
              />
            </RequireShop>
          }
        />
        <Route
          path="/suppliers"
          element={
            <RequireShop snapshot={snapshot}>
              <SuppliersScreen snapshot={snapshot} role={role} onChanged={reload} />
            </RequireShop>
          }
        />
        <Route
          path="/reports"
          element={
            <RequireShop snapshot={snapshot}>
              <ReportsScreen snapshot={snapshot} todayStr={todayStr} />
            </RequireShop>
          }
        />
        <Route
          path="/notifications"
          element={
            <RequireShop snapshot={snapshot}>
              <NotificationsScreen
                snapshot={snapshot}
                stockViews={stockViews}
                creditSummaries={creditSummaries}
                onChanged={reload}
              />
            </RequireShop>
          }
        />
        <Route
          path="/settings"
          element={
            <SettingsScreen
              snapshot={snapshot}
              role={role}
              onChanged={reload}
              onSignedOut={() => {
                setAuthUid(null);
                void refresh(null);
              }}
              onSwitchDemo={(uid) => {
                marketmateService.switchDemoRole(uid);
                setAuthUid(uid);
                void refresh(uid);
              }}
            />
          }
        />
        <Route
          path="/admin"
          element={
            <AdminModerationScreen
              snapshot={snapshot}
              role={role}
              stockViews={stockViews}
              onChanged={reload}
            />
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}

function RequireShop({
  snapshot,
  children,
}: {
  snapshot: MarketMateSnapshot;
  children: React.ReactElement;
}) {
  if (snapshot.currentUser?.platformRole === 'admin') {
    return <Navigate to="/admin" replace />;
  }
  if (!snapshot.business) {
    return <Navigate to="/business-setup" replace />;
  }
  return children;
}

function LoginScreen({
  isFirebase,
  onSignedIn,
}: {
  isFirebase: boolean;
  onSignedIn: (uid: string) => void;
}) {
  const [registering, setRegistering] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('esi@makolastar.gh');
  const [password, setPassword] = useState('makola2026');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (registering) {
        await marketmateService.registerEmail(fullName, email, password);
      } else {
        await marketmateService.signInEmail(email, password);
      }
      const uid = localStorage.getItem('marketmate_gh_v1_active_uid') ?? 'usr_esi_owner';
      onSignedIn(uid);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ maxWidth: 440, margin: '1.5rem auto', padding: '0 1rem 2rem' }}>
      <div className="gh-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
          <span className="gh-brand-mark">MM</span>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.3rem' }}>MarketMate GH</h1>
            <p className="gh-hint" style={{ margin: 0 }}>
              Sales, derived stock, expenses &amp; Credit Book for Ghanaian shops
            </p>
          </div>
        </div>

        {error && (
          <div className="gh-alert gh-alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)}>
          {registering && (
            <div className="gh-field">
              <label className="gh-label" htmlFor="mm-name">
                Full Name
              </label>
              <input
                id="mm-name"
                className="gh-input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
          )}
          <div className="gh-field">
            <label className="gh-label" htmlFor="mm-email">
              Email
            </label>
            <input
              id="mm-email"
              type="email"
              className="gh-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="gh-field">
            <label className="gh-label" htmlFor="mm-pass">
              Password
            </label>
            <input
              id="mm-pass"
              type="password"
              className="gh-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>
          <button type="submit" className="gh-btn gh-btn-primary gh-btn-block" disabled={busy}>
            {busy ? 'Please wait...' : registering ? 'Create Merchant Account' : 'Sign In'}
          </button>
        </form>

        <div style={{ marginTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <button
            type="button"
            className="gh-btn gh-btn-secondary gh-btn-block"
            disabled={!isFirebase || busy}
            onClick={() => {
              setBusy(true);
              marketmateService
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
            onClick={() => setRegistering((prev) => !prev)}
          >
            {registering ? 'Have an account? Sign in' : 'New shop? Register account'}
          </button>
        </div>
      </div>

      {!isFirebase && (
        <div className="gh-card">
          <h2 style={{ margin: '0 0 0.5rem', fontSize: '0.98rem' }}>
            Ghana Demo Roles (Makola Star Provisions)
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <button
              type="button"
              className="gh-btn gh-btn-secondary gh-btn-block"
              onClick={() => {
                marketmateService.switchDemoRole('usr_esi_owner');
                onSignedIn('usr_esi_owner');
              }}
            >
              Esi Owusu-Ansah — Business Owner
            </button>
            <button
              type="button"
              className="gh-btn gh-btn-secondary gh-btn-block"
              onClick={() => {
                marketmateService.switchDemoRole('usr_kojo_mgr');
                onSignedIn('usr_kojo_mgr');
              }}
            >
              Kojo Boadu — Shop Manager
            </button>
            <button
              type="button"
              className="gh-btn gh-btn-secondary gh-btn-block"
              onClick={() => {
                marketmateService.switchDemoRole('usr_akua_staff');
                onSignedIn('usr_akua_staff');
              }}
            >
              Akua Nyarko — Counter Staff
            </button>
            <button
              type="button"
              className="gh-btn gh-btn-secondary gh-btn-block"
              onClick={() => {
                marketmateService.switchDemoRole('usr_mm_admin');
                onSignedIn('usr_mm_admin');
              }}
            >
              Yaw Mensah-Bonsu — Platform Administrator
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function OnboardingScreen() {
  return (
    <div style={{ maxWidth: 680 }}>
      <PageHeader
        title="Welcome to MarketMate GH"
        description="Built for Ghanaian provision shops, boutiques, food vendors, salons, pharmacies, and spare-parts sellers."
      />
      <div className="gh-card">
        <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.08rem' }}>How MarketMate Protects Your Shop Numbers</h2>
        <ul style={{ paddingLeft: '1.2rem', margin: '0 0 1rem' }}>
          <li>
            <strong>Derived Stock Ledger</strong>: Stock quantities are never overwritten manually — every restock, sale, and damaged-item adjustment is recorded in <code>inventory_transactions</code>.
          </li>
          <li>
            <strong>Price Snapshots on Every Sale</strong>: Changing a product&apos;s selling price today never alters last week&apos;s receipts or profit reports.
          </li>
          <li>
            <strong>Integrated Credit Book</strong>: Sell by Cash, Mobile Money, Full Credit, or Split Cash+Credit and track partial repayments in integer pesewas.
          </li>
        </ul>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <Link to="/" className="gh-btn gh-btn-primary">
            Open Shop Dashboard
          </Link>
          <Link to="/business-setup" className="gh-btn gh-btn-secondary">
            Review Business Setup
          </Link>
        </div>
      </div>
    </div>
  );
}

function BusinessSetupScreen({
  snapshot,
  onSaved,
}: {
  snapshot: MarketMateSnapshot;
  onSaved: () => Promise<void>;
}) {
  const navigate = useNavigate();
  const existing = snapshot.business;
  const canEdit = !existing || snapshot.membership?.role === 'owner';

  const [name, setName] = useState(existing?.name ?? '');
  const [businessType, setBusinessType] = useState(
    existing?.businessType ?? 'Provision Shop & Boutique'
  );
  const [location, setLocation] = useState(existing?.location ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [threshold, setThreshold] = useState(String(existing?.defaultLowStockThreshold ?? 8));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshot.currentUser || !canEdit) return;
    setSaving(true);
    setError(null);
    setMsg(null);
    try {
      await marketmateService.saveBusinessSetup({
        actor: snapshot.currentUser,
        existing,
        name,
        businessType,
        location,
        phone,
        defaultLowStockThreshold: Number.parseInt(threshold, 10),
      });
      await onSaved();
      setMsg('Shop profile saved.');
      if (!existing) navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save shop setup.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: 600 }}>
      <PageHeader
        title="Business Setup"
        description="Configure your Ghanaian shop details and low-stock alert defaults."
      />
      {error && <div className="gh-alert gh-alert-error">{error}</div>}
      {msg && <div className="gh-alert gh-alert-success">{msg}</div>}
      {!canEdit && (
        <div className="gh-alert gh-alert-warning">
          Only the Business Owner can modify shop setup details.
        </div>
      )}

      <form className="gh-card" onSubmit={(e) => void handleSubmit(e)}>
        <div className="gh-field">
          <label className="gh-label" htmlFor="bs-name">
            Business Name
          </label>
          <input
            id="bs-name"
            className="gh-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={!canEdit}
            required
          />
        </div>
        <div className="gh-field">
          <label className="gh-label" htmlFor="bs-type">
            Business Type
          </label>
          <select
            id="bs-type"
            className="gh-select"
            value={businessType}
            onChange={(e) => setBusinessType(e.target.value)}
            disabled={!canEdit}
          >
            <option value="Provision Shop & Boutique">Provision Shop &amp; Boutique</option>
            <option value="Food Vendor / Restaurant">Food Vendor / Restaurant</option>
            <option value="Pharmacy / Chemical Seller">Pharmacy / Chemical Seller</option>
            <option value="Salon & Barbering Shop">Salon &amp; Barbering Shop</option>
            <option value="Spare Parts & Hardware">Spare Parts &amp; Hardware</option>
            <option value="Online / Social Seller">Online / Social Seller</option>
          </select>
        </div>
        <div className="gh-field">
          <label className="gh-label" htmlFor="bs-loc">
            Market / Town Location
          </label>
          <input
            id="bs-loc"
            className="gh-input"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. Makola Rawlings Park, Accra"
            disabled={!canEdit}
            required
          />
        </div>
        <div className="gh-field">
          <label className="gh-label" htmlFor="bs-phone">
            Contact Phone
          </label>
          <input
            id="bs-phone"
            className="gh-input"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="0244678910"
            disabled={!canEdit}
            required
          />
        </div>
        <div className="gh-field">
          <label className="gh-label" htmlFor="bs-thresh">
            Default Low-Stock Alert Threshold (Units)
          </label>
          <input
            id="bs-thresh"
            type="number"
            min={0}
            className="gh-input"
            value={threshold}
            onChange={(e) => setThreshold(e.target.value)}
            disabled={!canEdit}
            required
          />
        </div>
        <button type="submit" className="gh-btn gh-btn-primary gh-btn-block" disabled={!canEdit || saving}>
          {saving ? 'Saving...' : 'Save Business Setup'}
        </button>
      </form>
    </div>
  );
}

function DashboardScreen({
  snapshot,
  stockViews,
  creditSummaries,
  todayStr,
}: {
  snapshot: MarketMateSnapshot;
  stockViews: VariantStockView[];
  creditSummaries: CustomerCreditSummary[];
  todayStr: string;
}) {
  const [gebTopic, setGebTopic] = useState<GebQuestionTopic>('TODAY_SALES');

  const todayReport = useMemo(
    () =>
      computeMerchantReport({
        label: 'Today',
        fromDateInclusive: todayStr,
        toDateInclusive: todayStr,
        sales: snapshot.sales,
        saleItems: snapshot.saleItems,
        expenses: snapshot.expenses,
      }),
    [snapshot.sales, snapshot.saleItems, snapshot.expenses, todayStr]
  );

  const monthKey = currentMonthKeyAccra();
  const monthlyReport = useMemo(
    () =>
      computeMerchantReport({
        label: 'This Month',
        fromDateInclusive: `${monthKey}-01`,
        toDateInclusive: `${monthKey}-31`,
        sales: snapshot.sales,
        saleItems: snapshot.saleItems,
        expenses: snapshot.expenses,
      }),
    [snapshot.sales, snapshot.saleItems, snapshot.expenses, monthKey]
  );

  const lowStockCount = stockViews.filter((v) => v.isLowStock).length;
  const totalOwedPesewas = creditSummaries
    .filter((c) => c.balancePesewas > 0)
    .reduce((acc, c) => acc + c.balancePesewas, 0);

  const gebResponse = askGebBusinessAssistant({
    topic: gebTopic,
    todayReport,
    monthlyReport,
    creditSummaries,
    stockViews,
    aiToggleEnabled: snapshot.settings?.aiAssistantEnabled ?? false,
  });

  return (
    <div>
      <PageHeader
        title="Merchant Dashboard"
        description={`${formatAccraDate(todayStr)} • Synced ${formatAccraDateTime(snapshot.fetchedAt)}`}
        actions={
          <>
            <Link to="/add-sale" className="gh-btn gh-btn-primary">
              + Record Sale
            </Link>
            <Link to="/add-expense" className="gh-btn gh-btn-secondary">
              + Add Expense
            </Link>
          </>
        }
      />

      <div className="gh-grid-stats">
        <StatCard
          label="Today's Sales"
          value={formatGHS(todayReport.revenuePesewas)}
          hint={`${todayReport.salesCount} sale(s) today`}
          tone="positive"
        />
        <StatCard
          label="Today's Gross Profit Est."
          value={formatGHS(todayReport.grossProfitEstimatePesewas)}
          hint={`Today's expenses: ${formatGHS(todayReport.expensesPesewas)}`}
          tone="positive"
        />
        <StatCard
          label="Customer Credit Owed"
          value={formatGHS(totalOwedPesewas)}
          hint="Derived from Credit Book"
          tone={totalOwedPesewas > 0 ? 'warning' : 'positive'}
        />
        <StatCard
          label="Low Stock Alerts"
          value={`${lowStockCount} item(s)`}
          hint="Derived from inventory_transactions"
          tone={lowStockCount > 0 ? 'danger' : 'positive'}
        />
      </div>

      <div className="gh-grid-2">
        <div className="gh-card">
          <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.05rem' }}>
            GEB Business Assistant (Grounded Data Interface)
          </h2>
          <p className="gh-hint" style={{ margin: '0 0 0.65rem' }}>
            Answers merchant questions strictly from deterministic shop calculations — never invents financial figures.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.75rem' }}>
            {(
              [
                ['TODAY_SALES', 'Sold today?'],
                ['WHO_OWES_MONEY', 'Who owes money?'],
                ['BEST_SELLING_PRODUCT', 'Best seller?'],
                ['LOW_STOCK_ITEMS', 'Low stock?'],
              ] as const
            ).map(([topic, label]) => (
              <button
                key={topic}
                type="button"
                className={`gh-btn ${gebTopic === topic ? 'gh-btn-primary' : 'gh-btn-secondary'}`}
                style={{ padding: '0.35rem 0.65rem', fontSize: '0.82rem' }}
                onClick={() => setGebTopic(topic)}
              >
                {label}
              </button>
            ))}
          </div>
          <div
            style={{
              background: 'var(--gh-surface-alt)',
              borderRadius: 8,
              padding: '0.85rem',
              border: '1px solid var(--gh-border)',
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: '0.25rem' }}>{gebResponse.questionLabel}</div>
            <div style={{ fontSize: '0.92rem' }}>{gebResponse.answer}</div>
            <div className="gh-hint" style={{ marginTop: '0.35rem' }}>
              {gebResponse.disclaimer}
            </div>
          </div>
        </div>

        <div className="gh-card">
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Daily Operations Shortcuts</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.6rem' }}>
            <Link to="/sales-history" className="gh-btn gh-btn-secondary">
              Sales History
            </Link>
            <Link to="/inventory" className="gh-btn gh-btn-secondary">
              Restock / Adjust
            </Link>
            <Link to="/credit-book" className="gh-btn gh-btn-secondary">
              Credit Book
            </Link>
            <Link to="/customer-payments" className="gh-btn gh-btn-secondary">
              Debt Payments
            </Link>
            <Link to="/suppliers" className="gh-btn gh-btn-secondary">
              Suppliers
            </Link>
            <Link to="/reports" className="gh-btn gh-btn-secondary">
              Weekly &amp; Monthly
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProductsScreen({
  snapshot,
  role,
  stockViews,
  onChanged,
}: {
  snapshot: MarketMateSnapshot;
  role: MerchantRole;
  stockViews: VariantStockView[];
  onChanged: () => Promise<void>;
}) {
  const canManage = role === 'owner' || role === 'manager';
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Grains & Staples');
  const [sku, setSku] = useState('');
  const [variantLabel, setVariantLabel] = useState('Standard');
  const [sellingGHS, setSellingGHS] = useState('');
  const [costGHS, setCostGHS] = useState('');
  const [threshold, setThreshold] = useState('8');
  const [initialStock, setInitialStock] = useState('10');

  const [editingVariantId, setEditingVariantId] = useState<string | null>(null);
  const [editSellGHS, setEditSellGHS] = useState('');
  const [editCostGHS, setEditCostGHS] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const filtered = stockViews.filter((v) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      v.product.name.toLowerCase().includes(q) ||
      v.product.category.toLowerCase().includes(q) ||
      v.variant.sku.toLowerCase().includes(q)
    );
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshot.currentUser || !snapshot.business) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await marketmateService.createProductWithVariant({
        actor: snapshot.currentUser,
        role,
        businessId: snapshot.business.id,
        name,
        category,
        sku,
        variantLabel,
        sellingPricePesewas: parseGHSToPesewas(sellingGHS),
        costPricePesewas: parseGHSToPesewas(costGHS || '0'),
        lowStockThreshold: Number.parseInt(threshold, 10),
        initialStock: Number.parseInt(initialStock, 10),
      });
      setName('');
      setSku('');
      setSellingGHS('');
      setCostGHS('');
      setShowAdd(false);
      await onChanged();
      setSuccess('Product added with opening stock recorded in inventory_transactions.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add product.');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePrice = async (variantId: string) => {
    if (!snapshot.currentUser || !snapshot.business) return;
    setBusy(true);
    setError(null);
    try {
      await marketmateService.updateVariantPrices({
        actor: snapshot.currentUser,
        role,
        businessId: snapshot.business.id,
        variantId,
        sellingPricePesewas: parseGHSToPesewas(editSellGHS),
        costPricePesewas: parseGHSToPesewas(editCostGHS),
      });
      setEditingVariantId(null);
      await onChanged();
      setSuccess('Future selling/cost price updated. Past sales remain locked to their original snapshots.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update price.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Products & Variants Catalogue"
        description="Stock quantities are derived from inventory_transactions. Price edits apply only to future sales."
        actions={
          canManage ? (
            <button
              type="button"
              className="gh-btn gh-btn-primary"
              onClick={() => setShowAdd((p) => !p)}
            >
              {showAdd ? 'Cancel' : '+ Add Product'}
            </button>
          ) : undefined
        }
      />

      {error && <div className="gh-alert gh-alert-error">{error}</div>}
      {success && <div className="gh-alert gh-alert-success">{success}</div>}

      {showAdd && canManage && (
        <form className="gh-card" onSubmit={(e) => void handleCreate(e)}>
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Add Product &amp; Variant</h2>
          <div className="gh-grid-2">
            <div className="gh-field">
              <label className="gh-label" htmlFor="p-name">Product Name</label>
              <input id="p-name" className="gh-input" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="gh-field">
              <label className="gh-label" htmlFor="p-cat">Category</label>
              <input id="p-cat" className="gh-input" value={category} onChange={(e) => setCategory(e.target.value)} required />
            </div>
            <div className="gh-field">
              <label className="gh-label" htmlFor="p-var">Variant / Pack Size</label>
              <input id="p-var" className="gh-input" value={variantLabel} onChange={(e) => setVariantLabel(e.target.value)} required />
            </div>
            <div className="gh-field">
              <label className="gh-label" htmlFor="p-sku">SKU Code</label>
              <input id="p-sku" className="gh-input" value={sku} onChange={(e) => setSku(e.target.value)} placeholder="Optional SKU" />
            </div>
            <div className="gh-field">
              <label className="gh-label" htmlFor="p-sell">Selling Price (GHS)</label>
              <input id="p-sell" className="gh-input" inputMode="decimal" value={sellingGHS} onChange={(e) => setSellingGHS(e.target.value)} required />
            </div>
            <div className="gh-field">
              <label className="gh-label" htmlFor="p-cost">Unit Cost Price (GHS)</label>
              <input id="p-cost" className="gh-input" inputMode="decimal" value={costGHS} onChange={(e) => setCostGHS(e.target.value)} required />
            </div>
            <div className="gh-field">
              <label className="gh-label" htmlFor="p-open">Opening Stock (Units)</label>
              <input id="p-open" type="number" min={0} className="gh-input" value={initialStock} onChange={(e) => setInitialStock(e.target.value)} required />
            </div>
            <div className="gh-field">
              <label className="gh-label" htmlFor="p-low">Low Stock Alert Threshold</label>
              <input id="p-low" type="number" min={0} className="gh-input" value={threshold} onChange={(e) => setThreshold(e.target.value)} required />
            </div>
          </div>
          <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>
            {busy ? 'Saving...' : 'Save Product'}
          </button>
        </form>
      )}

      <div className="gh-card">
        <label className="gh-label" htmlFor="prd-search">Search Catalogue</label>
        <input
          id="prd-search"
          className="gh-input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search product name, category, or SKU..."
        />
      </div>

      <div className="gh-row-list">
        {filtered.map((item) => (
          <div key={item.variant.id} className="gh-row-item">
            <div>
              <strong>{item.product.name}</strong> — <span>{item.variant.variantLabel}</span>
              <div className="gh-hint">
                {item.product.category} • SKU: {item.variant.sku} • Cost: {formatGHS(item.variant.costPricePesewas)}
              </div>
              {editingVariantId === item.variant.id && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.5rem' }}>
                  <input
                    className="gh-input"
                    style={{ width: 130 }}
                    aria-label="New selling price GHS"
                    value={editSellGHS}
                    onChange={(e) => setEditSellGHS(e.target.value)}
                    placeholder="Sell GHS"
                  />
                  <input
                    className="gh-input"
                    style={{ width: 130 }}
                    aria-label="New cost price GHS"
                    value={editCostGHS}
                    onChange={(e) => setEditCostGHS(e.target.value)}
                    placeholder="Cost GHS"
                  />
                  <button
                    type="button"
                    className="gh-btn gh-btn-primary"
                    disabled={busy}
                    onClick={() => void handleSavePrice(item.variant.id)}
                  >
                    Save
                  </button>
                </div>
              )}
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>
                {formatGHS(item.variant.sellingPricePesewas)}
              </div>
              <div>
                <span className={`gh-badge ${item.isLowStock ? 'gh-badge-red' : 'gh-badge-green'}`}>
                  Derived Stock: {item.stockOnHand}
                </span>
              </div>
              {canManage && editingVariantId !== item.variant.id && (
                <button
                  type="button"
                  className="gh-btn gh-btn-secondary"
                  style={{ marginTop: '0.35rem', padding: '0.25rem 0.6rem', fontSize: '0.8rem' }}
                  onClick={() => {
                    setEditingVariantId(item.variant.id);
                    setEditSellGHS((item.variant.sellingPricePesewas / 100).toFixed(2));
                    setEditCostGHS((item.variant.costPricePesewas / 100).toFixed(2));
                  }}
                >
                  Edit Future Price
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AddSaleScreen({
  snapshot,
  stockViews,
  todayStr,
  onSaved,
}: {
  snapshot: MarketMateSnapshot;
  stockViews: VariantStockView[];
  todayStr: string;
  onSaved: () => Promise<void>;
}) {
  const navigate = useNavigate();
  const activeStock = stockViews.filter(
    (v) => v.product.status === 'active' && v.variant.status === 'active'
  );

  const [selectedVariantId, setSelectedVariantId] = useState(activeStock[0]?.variant.id ?? '');
  const [qtyStr, setQtyStr] = useState('1');
  const [cart, setCart] = useState<CartDraftLine[]>([]);
  const [paymentMode, setPaymentMode] = useState<SalePaymentMode>('CASH');
  const [amountPaidGHS, setAmountPaidGHS] = useState('');
  const [customerId, setCustomerId] = useState(snapshot.customers[0]?.id ?? '');
  const [dueDate, setDueDate] = useState(shiftDateYYYYMMDD(todayStr, 14));
  const [subKey, setSubKey] = useState(() => generateRandomId('sub'));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addLineToCart = () => {
    const qty = Number.parseInt(qtyStr, 10);
    const found = activeStock.find((v) => v.variant.id === selectedVariantId);
    if (!found || !Number.isInteger(qty) || qty <= 0) return;
    setCart((prev) => {
      const existingIdx = prev.findIndex((x) => x.variant.id === found.variant.id);
      if (existingIdx >= 0) {
        const clone = [...prev];
        clone[existingIdx] = { ...clone[existingIdx], quantity: clone[existingIdx].quantity + qty };
        return clone;
      }
      return [...prev, { product: found.product, variant: found.variant, quantity: qty }];
    });
    setQtyStr('1');
  };

  const draftSummary = useMemo(() => {
    if (cart.length === 0) return null;
    return computeSaleFromCart(cart);
  }, [cart]);

  const handleCompleteSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshot.currentUser || !snapshot.business || !draftSummary) return;
    setSaving(true);
    setError(null);
    try {
      const upfrontPesewas =
        paymentMode === 'PARTIAL_CREDIT' ? parseGHSToPesewas(amountPaidGHS) : draftSummary.totalPesewas;
      await marketmateService.recordSale({
        actor: snapshot.currentUser,
        businessId: snapshot.business.id,
        cartLines: cart,
        paymentMode,
        amountPaidPesewas: upfrontPesewas,
        customerId:
          paymentMode === 'CREDIT' || paymentMode === 'PARTIAL_CREDIT'
            ? customerId || null
            : customerId || null,
        creditDueDate: dueDate,
        submissionKey: subKey,
      });
      setSubKey(generateRandomId('sub'));
      setCart([]);
      await onSaved();
      navigate('/sales-history');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete sale.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Record Sale (POS)"
        description="Captures immutable unit price & cost snapshots and appends SALE_OUT inventory transactions."
      />
      {error && <div className="gh-alert gh-alert-error">{error}</div>}

      <div className="gh-grid-2">
        <div className="gh-card">
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>1. Add Items to Basket</h2>
          <div className="gh-field">
            <label className="gh-label" htmlFor="pos-item">Product Variant</label>
            <select
              id="pos-item"
              className="gh-select"
              value={selectedVariantId}
              onChange={(e) => setSelectedVariantId(e.target.value)}
            >
              {activeStock.map((v) => (
                <option key={v.variant.id} value={v.variant.id}>
                  {v.product.name} ({v.variant.variantLabel}) — {formatGHS(v.variant.sellingPricePesewas)} [Stock: {v.stockOnHand}]
                </option>
              ))}
            </select>
          </div>
          <div className="gh-field">
            <label className="gh-label" htmlFor="pos-qty">Quantity</label>
            <input
              id="pos-qty"
              type="number"
              min={1}
              className="gh-input"
              value={qtyStr}
              onChange={(e) => setQtyStr(e.target.value)}
            />
          </div>
          <button type="button" className="gh-btn gh-btn-secondary gh-btn-block" onClick={addLineToCart}>
            + Add Line Item
          </button>

          <div style={{ marginTop: '1rem' }}>
            {cart.length === 0 ? (
              <p className="gh-hint">Basket is empty. Add at least one item above.</p>
            ) : (
              <div className="gh-row-list">
                {cart.map((c) => (
                  <div key={c.variant.id} className="gh-row-item">
                    <div>
                      <strong>{c.product.name}</strong> ({c.variant.variantLabel}) × {c.quantity}
                      <div className="gh-hint">Snapshot @ {formatGHS(c.variant.sellingPricePesewas)}</div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <strong>{formatGHS(c.quantity * c.variant.sellingPricePesewas)}</strong>
                      <button
                        type="button"
                        className="gh-btn gh-btn-secondary"
                        style={{ padding: '0.2rem 0.5rem' }}
                        onClick={() =>
                          setCart((prev) => prev.filter((x) => x.variant.id !== c.variant.id))
                        }
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <form className="gh-card" onSubmit={(e) => void handleCompleteSale(e)}>
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>2. Payment &amp; Checkout</h2>
          <div className="gh-stat-label">Sale Total (Computed from Snapshots)</div>
          <div className="gh-stat-value" style={{ color: 'var(--gh-primary)', marginBottom: '0.9rem' }}>
            {formatGHS(draftSummary?.totalPesewas ?? 0)}
          </div>

          <div className="gh-field">
            <label className="gh-label" htmlFor="pos-mode">Payment Mode</label>
            <select
              id="pos-mode"
              className="gh-select"
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value as SalePaymentMode)}
            >
              <option value="CASH">Cash Paid in Full</option>
              <option value="MOMO">Mobile Money Paid in Full</option>
              <option value="CREDIT">100% Customer Credit (Credit Book)</option>
              <option value="PARTIAL_CREDIT">Split Payment (Part Paid + Part Credit)</option>
            </select>
          </div>

          {(paymentMode === 'CREDIT' || paymentMode === 'PARTIAL_CREDIT') && (
            <>
              <div className="gh-field">
                <label className="gh-label" htmlFor="pos-cust">Credit Customer</label>
                <select
                  id="pos-cust"
                  className="gh-select"
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  required
                >
                  <option value="">-- Choose customer --</option>
                  {snapshot.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName} ({c.phone || c.area})
                    </option>
                  ))}
                </select>
              </div>
              {paymentMode === 'PARTIAL_CREDIT' && (
                <div className="gh-field">
                  <label className="gh-label" htmlFor="pos-paid">Upfront Cash/MoMo Paid Now (GHS)</label>
                  <input
                    id="pos-paid"
                    className="gh-input"
                    inputMode="decimal"
                    value={amountPaidGHS}
                    onChange={(e) => setAmountPaidGHS(e.target.value)}
                    placeholder="e.g. 100.00"
                    required
                  />
                </div>
              )}
              <div className="gh-field">
                <label className="gh-label" htmlFor="pos-due">Agreed Credit Due Date</label>
                <input
                  id="pos-due"
                  type="date"
                  className="gh-input"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  required
                />
              </div>
            </>
          )}

          <button
            type="submit"
            className="gh-btn gh-btn-primary gh-btn-block"
            disabled={!draftSummary || saving}
          >
            {saving ? 'Recording Sale...' : 'Complete Sale'}
          </button>
        </form>
      </div>
    </div>
  );
}

function SalesHistoryScreen({ snapshot }: { snapshot: MarketMateSnapshot }) {
  const [modeFilter, setModeFilter] = useState<string>('ALL');
  const sales = [...snapshot.sales]
    .filter((s) => (modeFilter === 'ALL' ? true : s.paymentMode === modeFilter))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div>
      <PageHeader
        title="Sales History"
        description="Immutable historical receipts preserved with sale-time price snapshots."
        actions={
          <Link to="/add-sale" className="gh-btn gh-btn-primary">
            + New Sale
          </Link>
        }
      />
      <div className="gh-card" style={{ maxWidth: 320 }}>
        <label className="gh-label" htmlFor="sh-filter">Filter Payment Mode</label>
        <select
          id="sh-filter"
          className="gh-select"
          value={modeFilter}
          onChange={(e) => setModeFilter(e.target.value)}
        >
          <option value="ALL">All Sales</option>
          <option value="CASH">Cash</option>
          <option value="MOMO">Mobile Money</option>
          <option value="CREDIT">Full Credit</option>
          <option value="PARTIAL_CREDIT">Partial Credit</option>
        </select>
      </div>

      {sales.length === 0 ? (
        <EmptyState title="No sales found" description="Record a sale in POS to see receipts here." />
      ) : (
        <div className="gh-row-list">
          {sales.map((sale) => {
            const items = snapshot.saleItems.filter((i) => i.saleId === sale.id);
            return (
              <div key={sale.id} className="gh-card" style={{ marginBottom: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div>
                    <strong>Receipt #{sale.id.slice(-6).toUpperCase()}</strong>{' '}
                    <span className="gh-badge gh-badge-green">{sale.paymentMode}</span>
                    <div className="gh-hint">
                      {formatAccraDateTime(sale.createdAt)} • By {sale.recordedByName}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 800, fontSize: '1.1rem' }}>
                      {formatGHS(sale.totalPesewas)}
                    </div>
                    {sale.creditAmountPesewas > 0 && (
                      <div className="gh-hint" style={{ color: 'var(--gh-danger)' }}>
                        Credit portion: {formatGHS(sale.creditAmountPesewas)}
                      </div>
                    )}
                  </div>
                </div>
                <div style={{ marginTop: '0.6rem', fontSize: '0.86rem', color: 'var(--gh-text-muted)' }}>
                  {items.map((i) => (
                    <div key={i.id}>
                      • {i.quantity} × {i.productNameSnapshot} ({i.variantLabelSnapshot}) @{' '}
                      {formatGHS(i.unitPriceSnapshotPesewas)} = {formatGHS(i.lineTotalPesewas)}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function AddExpenseScreen({
  snapshot,
  onSaved,
}: {
  snapshot: MarketMateSnapshot;
  onSaved: () => Promise<void>;
}) {
  const navigate = useNavigate();
  const categories = snapshot.settings?.expenseCategories ?? [
    'ECG Prepaid Electricity',
    'Shop Rent & AMA Levy',
    'Kayayei & Aboboyaa Haulage',
    'Packaging & Polybags',
  ];
  const [category, setCategory] = useState(categories[0]);
  const [amountGHS, setAmountGHS] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'MOMO' | 'BANK_TRANSFER'>('CASH');
  const [description, setDescription] = useState('');
  const [subKey, setSubKey] = useState(() => generateRandomId('sub'));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshot.currentUser || !snapshot.business) return;
    setSaving(true);
    setError(null);
    try {
      await marketmateService.addExpense({
        actor: snapshot.currentUser,
        businessId: snapshot.business.id,
        category,
        amountPesewas: parseGHSToPesewas(amountGHS),
        paymentMethod,
        description,
        submissionKey: subKey,
      });
      setSubKey(generateRandomId('sub'));
      await onSaved();
      navigate('/expenses');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save expense.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: 560 }}>
      <PageHeader title="Record Shop Expense" description="Track operating costs in integer pesewas." />
      {error && <div className="gh-alert gh-alert-error">{error}</div>}
      <form className="gh-card" onSubmit={(e) => void handleSubmit(e)}>
        <div className="gh-field">
          <label className="gh-label" htmlFor="ex-cat">Expense Category</label>
          <select id="ex-cat" className="gh-select" value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="gh-field">
          <label className="gh-label" htmlFor="ex-amt">Amount (GHS)</label>
          <input id="ex-amt" className="gh-input" inputMode="decimal" value={amountGHS} onChange={(e) => setAmountGHS(e.target.value)} required />
        </div>
        <div className="gh-field">
          <label className="gh-label" htmlFor="ex-method">Paid Via</label>
          <select id="ex-method" className="gh-select" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as 'CASH' | 'MOMO' | 'BANK_TRANSFER')}>
            <option value="CASH">Cash</option>
            <option value="MOMO">Mobile Money</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
          </select>
        </div>
        <div className="gh-field">
          <label className="gh-label" htmlFor="ex-desc">Description</label>
          <input id="ex-desc" className="gh-input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. ECG meter top-up" required />
        </div>
        <button type="submit" className="gh-btn gh-btn-primary gh-btn-block" disabled={saving}>
          {saving ? 'Recording...' : 'Record Expense'}
        </button>
      </form>
    </div>
  );
}

function ExpensesScreen({ snapshot }: { snapshot: MarketMateSnapshot }) {
  const total = snapshot.expenses.reduce((acc, e) => acc + e.amountPesewas, 0);
  return (
    <div>
      <PageHeader
        title="Shop Expenses"
        description={`Total recorded expenses: ${formatGHS(total)}`}
        actions={
          <Link to="/add-expense" className="gh-btn gh-btn-primary">
            + Add Expense
          </Link>
        }
      />
      {snapshot.expenses.length === 0 ? (
        <EmptyState title="No expenses recorded" description="Add your first shop expense above." />
      ) : (
        <div className="gh-row-list">
          {snapshot.expenses.map((e) => (
            <div key={e.id} className="gh-row-item">
              <div>
                <strong>{e.category}</strong> <span className="gh-badge gh-badge-amber">{e.paymentMethod}</span>
                <div>{e.description}</div>
                <div className="gh-hint">
                  {formatAccraDateTime(e.createdAt)} • {e.recordedByName}
                </div>
              </div>
              <strong style={{ color: 'var(--gh-danger)' }}>{formatGHS(e.amountPesewas)}</strong>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function InventoryScreen({
  snapshot,
  role,
  stockViews,
  onChanged,
}: {
  snapshot: MarketMateSnapshot;
  role: MerchantRole;
  stockViews: VariantStockView[];
  onChanged: () => Promise<void>;
}) {
  const canAdjust = role === 'owner' || role === 'manager';
  const [variantId, setVariantId] = useState(stockViews[0]?.variant.id ?? '');
  const [txType, setTxType] = useState<'RESTOCK' | 'ADJUSTMENT' | 'RETURN_IN'>('RESTOCK');
  const [deltaStr, setDeltaStr] = useState('12');
  const [reason, setReason] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshot.currentUser || !snapshot.business) return;
    const target = stockViews.find((v) => v.variant.id === variantId);
    if (!target) return;
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      const rawDelta = Number.parseInt(deltaStr, 10);
      const signedDelta = txType === 'RESTOCK' || txType === 'RETURN_IN' ? Math.abs(rawDelta) : rawDelta;
      await marketmateService.appendStockAdjustment({
        actor: snapshot.currentUser,
        role,
        businessId: snapshot.business.id,
        productId: target.product.id,
        variantId: target.variant.id,
        txType,
        quantityDelta: signedDelta,
        reason,
        supplierId: supplierId || null,
      });
      setReason('');
      await onChanged();
      setMsg('Inventory transaction appended. Derived stock updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Stock adjustment failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Inventory & Derived Stock Ledger"
        description="Stock on hand is always derived from append-only inventory_transactions."
      />
      {error && <div className="gh-alert gh-alert-error">{error}</div>}
      {msg && <div className="gh-alert gh-alert-success">{msg}</div>}

      <div className="gh-grid-2">
        <div className="gh-card">
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Current Derived Stock Levels</h2>
          <div className="gh-row-list">
            {stockViews.map((v) => (
              <div key={v.variant.id} className="gh-row-item">
                <div>
                  <strong>{v.product.name}</strong> ({v.variant.variantLabel})
                  <div className="gh-hint">Alert threshold: {v.variant.lowStockThreshold}</div>
                </div>
                <span className={`gh-badge ${v.isLowStock ? 'gh-badge-red' : 'gh-badge-green'}`}>
                  {v.stockOnHand} units {v.isLowStock ? '(LOW)' : ''}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="gh-card">
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Restock or Adjust Stock</h2>
          {!canAdjust ? (
            <p className="gh-hint">Only Owners and Managers can restock or adjust inventory.</p>
          ) : (
            <form onSubmit={(e) => void handleAdjust(e)}>
              <div className="gh-field">
                <label className="gh-label" htmlFor="inv-var">Variant</label>
                <select id="inv-var" className="gh-select" value={variantId} onChange={(e) => setVariantId(e.target.value)}>
                  {stockViews.map((v) => (
                    <option key={v.variant.id} value={v.variant.id}>
                      {v.product.name} ({v.variant.variantLabel}) — Current: {v.stockOnHand}
                    </option>
                  ))}
                </select>
              </div>
              <div className="gh-field">
                <label className="gh-label" htmlFor="inv-type">Transaction Type</label>
                <select id="inv-type" className="gh-select" value={txType} onChange={(e) => setTxType(e.target.value as 'RESTOCK' | 'ADJUSTMENT' | 'RETURN_IN')}>
                  <option value="RESTOCK">RESTOCK (+ Add New Stock)</option>
                  <option value="ADJUSTMENT">ADJUSTMENT (+ or - Damaged / Stock Count)</option>
                  <option value="RETURN_IN">RETURN_IN (+ Customer Return)</option>
                </select>
              </div>
              <div className="gh-field">
                <label className="gh-label" htmlFor="inv-delta">Quantity Delta (Use negative for damaged/shrinkage)</label>
                <input id="inv-delta" type="number" className="gh-input" value={deltaStr} onChange={(e) => setDeltaStr(e.target.value)} required />
              </div>
              <div className="gh-field">
                <label className="gh-label" htmlFor="inv-sup">Supplier (Optional)</label>
                <select id="inv-sup" className="gh-select" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                  <option value="">-- None --</option>
                  {snapshot.suppliers.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div className="gh-field">
                <label className="gh-label" htmlFor="inv-reason">Audit Reason</label>
                <input id="inv-reason" className="gh-input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Wholesale delivery from Tema" required />
              </div>
              <button type="submit" className="gh-btn gh-btn-primary gh-btn-block" disabled={busy}>
                {busy ? 'Appending...' : 'Append Inventory Transaction'}
              </button>
            </form>
          )}
        </div>
      </div>

      <div className="gh-card">
        <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>
          Immutable Inventory Transactions History ({snapshot.inventoryTransactions.length})
        </h2>
        <div className="gh-row-list">
          {snapshot.inventoryTransactions.slice(0, 20).map((tx) => (
            <div key={tx.id} className="gh-row-item">
              <div>
                <span className="gh-badge gh-badge-blue">{tx.txType}</span>{' '}
                <strong>{tx.reason}</strong>
                <div className="gh-hint">
                  {formatAccraDateTime(tx.createdAt)} • By {tx.recordedByName}
                </div>
              </div>
              <strong style={{ color: tx.quantityDelta > 0 ? 'var(--gh-primary)' : 'var(--gh-danger)' }}>
                {tx.quantityDelta > 0 ? `+${tx.quantityDelta}` : tx.quantityDelta} units
              </strong>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function CustomersScreen({
  snapshot,
  creditSummaries,
  onChanged,
}: {
  snapshot: MarketMateSnapshot;
  creditSummaries: CustomerCreditSummary[];
  onChanged: () => Promise<void>;
}) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [area, setArea] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshot.currentUser || !snapshot.business) return;
    setBusy(true);
    setError(null);
    try {
      await marketmateService.addCustomer({
        actor: snapshot.currentUser,
        businessId: snapshot.business.id,
        fullName,
        phone,
        area,
      });
      setFullName('');
      setPhone('');
      setArea('');
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add customer.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader title="Customers" description="Directory of credit and regular shop customers." />
      {error && <div className="gh-alert gh-alert-error">{error}</div>}
      <form className="gh-card" onSubmit={(e) => void handleAdd(e)}>
        <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.02rem' }}>Add Customer</h2>
        <div className="gh-grid-2">
          <div className="gh-field">
            <label className="gh-label" htmlFor="mc-name">Customer Name</label>
            <input id="mc-name" className="gh-input" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </div>
          <div className="gh-field">
            <label className="gh-label" htmlFor="mc-phone">Phone</label>
            <input id="mc-phone" className="gh-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0244901122" />
          </div>
          <div className="gh-field">
            <label className="gh-label" htmlFor="mc-area">Area / Landmark</label>
            <input id="mc-area" className="gh-input" value={area} onChange={(e) => setArea(e.target.value)} placeholder="Osu / Kaneshie" />
          </div>
        </div>
        <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>
          + Save Customer
        </button>
      </form>

      <div className="gh-row-list">
        {creditSummaries.map((c) => (
          <div key={c.customer.id} className="gh-row-item">
            <div>
              <strong>{c.customer.fullName}</strong>
              <div className="gh-hint">
                {c.customer.phone || 'No phone'} • {c.customer.area || 'No area'}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <strong style={{ color: c.balancePesewas > 0 ? 'var(--gh-danger)' : 'var(--gh-primary)' }}>
                {c.balancePesewas > 0 ? `Owes ${formatGHS(c.balancePesewas)}` : 'Settled'}
              </strong>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CreditBookScreen({ creditSummaries }: { creditSummaries: CustomerCreditSummary[] }) {
  const debtors = creditSummaries.filter((c) => c.balancePesewas > 0);
  const total = debtors.reduce((acc, d) => acc + d.balancePesewas, 0);

  return (
    <div>
      <PageHeader
        title="Shop Credit Book"
        description={`Derived outstanding credit across ${debtors.length} customer(s): ${formatGHS(total)}`}
        actions={
          <Link to="/customer-payments" className="gh-btn gh-btn-primary">
            + Receive Debt Payment
          </Link>
        }
      />
      {debtors.length === 0 ? (
        <EmptyState title="No unpaid customer credit" description="All customer credit balances are settled." />
      ) : (
        <div className="gh-row-list">
          {debtors.map((d) => (
            <div key={d.customer.id} className="gh-row-item">
              <div>
                <strong>{d.customer.fullName}</strong>
                <div className="gh-hint">
                  Earliest unpaid due: {formatAccraDate(d.earliestUnpaidDueDate ?? '')}
                </div>
                {d.isOverdue && (
                  <span className="gh-badge gh-badge-red">{d.daysOverdueCount}d overdue</span>
                )}
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontWeight: 800, color: 'var(--gh-danger)' }}>
                  {formatGHS(d.balancePesewas)}
                </div>
                <Link
                  to={`/customer-payments?customerId=${d.customer.id}`}
                  className="gh-btn gh-btn-secondary"
                  style={{ marginTop: '0.35rem', padding: '0.25rem 0.6rem', fontSize: '0.8rem' }}
                >
                  Record Partial/Full Pay
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CustomerPaymentsScreen({
  snapshot,
  creditSummaries,
  onChanged,
}: {
  snapshot: MarketMateSnapshot;
  creditSummaries: CustomerCreditSummary[];
  onChanged: () => Promise<void>;
}) {
  const [searchParams] = useSearchParams();
  const debtors = creditSummaries.filter((c) => c.balancePesewas > 0);
  const [customerId, setCustomerId] = useState(
    searchParams.get('customerId') ?? debtors[0]?.customer.id ?? snapshot.customers[0]?.id ?? ''
  );
  const [amountGHS, setAmountGHS] = useState('');
  const [method, setMethod] = useState<'CASH' | 'MOMO' | 'BANK_TRANSFER'>('MOMO');
  const [referenceNote, setReferenceNote] = useState('');
  const [subKey, setSubKey] = useState(() => generateRandomId('sub'));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshot.currentUser || !snapshot.business) return;
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      await marketmateService.recordCreditPayment({
        actor: snapshot.currentUser,
        businessId: snapshot.business.id,
        customerId,
        amountPesewas: parseGHSToPesewas(amountGHS),
        method,
        referenceNote,
        submissionKey: subKey,
      });
      setSubKey(generateRandomId('sub'));
      setAmountGHS('');
      setReferenceNote('');
      await onChanged();
      setMsg('Debt repayment recorded and derived balance updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not record payment.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Customer Payment History"
        description="Receive partial or full debt repayments and audit past collections."
      />
      {error && <div className="gh-alert gh-alert-error">{error}</div>}
      {msg && <div className="gh-alert gh-alert-success">{msg}</div>}

      <div className="gh-grid-2">
        <form className="gh-card" onSubmit={(e) => void handlePay(e)}>
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Record Debt Repayment</h2>
          <div className="gh-field">
            <label className="gh-label" htmlFor="cp-cust">Customer</label>
            <select id="cp-cust" className="gh-select" value={customerId} onChange={(e) => setCustomerId(e.target.value)} required>
              {creditSummaries.map((c) => (
                <option key={c.customer.id} value={c.customer.id}>
                  {c.customer.fullName} — Owes {formatGHS(Math.max(0, c.balancePesewas))}
                </option>
              ))}
            </select>
          </div>
          <div className="gh-field">
            <label className="gh-label" htmlFor="cp-amt">Amount Paid (GHS)</label>
            <input id="cp-amt" className="gh-input" inputMode="decimal" value={amountGHS} onChange={(e) => setAmountGHS(e.target.value)} required />
          </div>
          <div className="gh-field">
            <label className="gh-label" htmlFor="cp-meth">Method</label>
            <select id="cp-meth" className="gh-select" value={method} onChange={(e) => setMethod(e.target.value as 'CASH' | 'MOMO' | 'BANK_TRANSFER')}>
              <option value="MOMO">Mobile Money</option>
              <option value="CASH">Cash</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
            </select>
          </div>
          <div className="gh-field">
            <label className="gh-label" htmlFor="cp-ref">Reference Note</label>
            <input id="cp-ref" className="gh-input" value={referenceNote} onChange={(e) => setReferenceNote(e.target.value)} placeholder="e.g. MTN MoMo Ref" />
          </div>
          <button type="submit" className="gh-btn gh-btn-primary gh-btn-block" disabled={busy}>
            {busy ? 'Saving...' : 'Record Payment'}
          </button>
        </form>

        <div className="gh-card">
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>
            Payment Ledger ({snapshot.creditPayments.length})
          </h2>
          <div className="gh-row-list">
            {snapshot.creditPayments.map((p) => {
              const cust = snapshot.customers.find((c) => c.id === p.customerId);
              return (
                <div key={p.id} className="gh-row-item">
                  <div>
                    <strong>{cust?.fullName ?? p.customerId}</strong>{' '}
                    <span className="gh-badge gh-badge-green">{p.method}</span>
                    <div className="gh-hint">
                      {formatAccraDateTime(p.createdAt)} • {p.referenceNote || 'No note'}
                    </div>
                  </div>
                  <strong style={{ color: 'var(--gh-primary)' }}>{formatGHS(p.amountPesewas)}</strong>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function SuppliersScreen({
  snapshot,
  role,
  onChanged,
}: {
  snapshot: MarketMateSnapshot;
  role: MerchantRole;
  onChanged: () => Promise<void>;
}) {
  const canAdd = role === 'owner' || role === 'manager';
  const [name, setName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [marketArea, setMarketArea] = useState('');
  const [suppliedCategories, setSuppliedCategories] = useState('');
  const [busy, setBusy] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshot.currentUser || !snapshot.business) return;
    setBusy(true);
    try {
      await marketmateService.addSupplier({
        actor: snapshot.currentUser,
        role,
        businessId: snapshot.business.id,
        name,
        contactPerson,
        phone,
        marketArea,
        suppliedCategories,
      });
      setName('');
      setContactPerson('');
      setPhone('');
      setMarketArea('');
      setSuppliedCategories('');
      await onChanged();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader title="Wholesale Suppliers" description="Ghanaian wholesale contacts for quick restocking." />
      {canAdd && (
        <form className="gh-card" onSubmit={(e) => void handleAdd(e)}>
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.02rem' }}>Add Supplier</h2>
          <div className="gh-grid-2">
            <div className="gh-field">
              <label className="gh-label" htmlFor="sp-name">Supplier Name</label>
              <input id="sp-name" className="gh-input" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="gh-field">
              <label className="gh-label" htmlFor="sp-person">Contact Person</label>
              <input id="sp-person" className="gh-input" value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} required />
            </div>
            <div className="gh-field">
              <label className="gh-label" htmlFor="sp-phone">Phone</label>
              <input id="sp-phone" className="gh-input" value={phone} onChange={(e) => setPhone(e.target.value)} required />
            </div>
            <div className="gh-field">
              <label className="gh-label" htmlFor="sp-area">Wholesale Hub / Area</label>
              <input id="sp-area" className="gh-input" value={marketArea} onChange={(e) => setMarketArea(e.target.value)} placeholder="Makola / Abossey Okai / Kejetia" required />
            </div>
          </div>
          <div className="gh-field">
            <label className="gh-label" htmlFor="sp-cats">Supplied Goods</label>
            <input id="sp-cats" className="gh-input" value={suppliedCategories} onChange={(e) => setSuppliedCategories(e.target.value)} required />
          </div>
          <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>+ Add Supplier</button>
        </form>
      )}

      <div className="gh-row-list">
        {snapshot.suppliers.map((s) => (
          <div key={s.id} className="gh-row-item">
            <div>
              <strong>{s.name}</strong> ({s.marketArea})
              <div className="gh-hint">
                Contact: {s.contactPerson} • {s.phone} • Goods: {s.suppliedCategories}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ReportsScreen({
  snapshot,
  todayStr,
}: {
  snapshot: MarketMateSnapshot;
  todayStr: string;
}) {
  const weekStart = shiftDateYYYYMMDD(todayStr, -6);
  const monthKey = currentMonthKeyAccra();

  const daily = computeMerchantReport({
    label: `Daily (${formatAccraDate(todayStr)})`,
    fromDateInclusive: todayStr,
    toDateInclusive: todayStr,
    sales: snapshot.sales,
    saleItems: snapshot.saleItems,
    expenses: snapshot.expenses,
  });

  const weekly = computeMerchantReport({
    label: `Last 7 Days (${formatAccraDate(weekStart)} – ${formatAccraDate(todayStr)})`,
    fromDateInclusive: weekStart,
    toDateInclusive: todayStr,
    sales: snapshot.sales,
    saleItems: snapshot.saleItems,
    expenses: snapshot.expenses,
  });

  const monthly = computeMerchantReport({
    label: `Monthly (${monthKey})`,
    fromDateInclusive: `${monthKey}-01`,
    toDateInclusive: `${monthKey}-31`,
    sales: snapshot.sales,
    saleItems: snapshot.saleItems,
    expenses: snapshot.expenses,
  });

  return (
    <div>
      <PageHeader
        title="Daily, Weekly & Monthly Reports"
        description="Revenue, gross profit estimate, operating expenses, and best-selling products."
      />
      {[daily, weekly, monthly].map((rep) => (
        <div key={rep.label} style={{ marginBottom: '1.25rem' }}>
          <h2 style={{ fontSize: '1.05rem', margin: '0 0 0.5rem' }}>{rep.label}</h2>
          <div className="gh-grid-stats">
            <StatCard label="Sales Revenue" value={formatGHS(rep.revenuePesewas)} tone="positive" />
            <StatCard label="Gross Profit Estimate" value={formatGHS(rep.grossProfitEstimatePesewas)} tone="positive" />
            <StatCard label="Operating Expenses" value={formatGHS(rep.expensesPesewas)} tone="warning" />
            <StatCard
              label="Net Profit Estimate"
              value={formatGHS(rep.netOperatingEstimatePesewas)}
              tone={rep.netOperatingEstimatePesewas >= 0 ? 'positive' : 'danger'}
            />
          </div>
        </div>
      ))}

      <div className="gh-card">
        <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Best-Selling Products This Month</h2>
        {monthly.bestSellers.length === 0 ? (
          <p className="gh-hint">No product sales recorded this month.</p>
        ) : (
          <div className="gh-row-list">
            {monthly.bestSellers.map((b, idx) => (
              <div key={b.variantId} className="gh-row-item">
                <div>
                  <strong>
                    #{idx + 1} {b.label}
                  </strong>
                  <div className="gh-hint">Est. Gross Profit: {formatGHS(b.grossProfitPesewas)}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <strong>{b.unitsSold} sold</strong>
                  <div className="gh-hint">{formatGHS(b.revenuePesewas)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function NotificationsScreen({
  snapshot,
  stockViews,
  creditSummaries,
  onChanged,
}: {
  snapshot: MarketMateSnapshot;
  stockViews: VariantStockView[];
  creditSummaries: CustomerCreditSummary[];
  onChanged: () => Promise<void>;
}) {
  const lowItems = stockViews.filter((v) => v.isLowStock);
  const overdueDebtors = creditSummaries.filter((c) => c.isOverdue);

  return (
    <div>
      <PageHeader title="Alerts & Notifications" description="Live low-stock and overdue credit alerts." />

      <div className="gh-grid-2">
        <div className="gh-card">
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>
            Derived Low-Stock Alerts ({lowItems.length})
          </h2>
          {lowItems.length === 0 ? (
            <p className="gh-hint">All products are adequately stocked.</p>
          ) : (
            <div className="gh-row-list">
              {lowItems.map((v) => (
                <div key={v.variant.id} className="gh-row-item">
                  <div>
                    <strong>{v.product.name}</strong> ({v.variant.variantLabel})
                    <div className="gh-hint">Threshold: {v.variant.lowStockThreshold}</div>
                  </div>
                  <span className="gh-badge gh-badge-red">{v.stockOnHand} left</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="gh-card">
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>
            Overdue Credit Alerts ({overdueDebtors.length})
          </h2>
          {overdueDebtors.length === 0 ? (
            <p className="gh-hint">Zero overdue customer debts.</p>
          ) : (
            <div className="gh-row-list">
              {overdueDebtors.map((d) => (
                <div key={d.customer.id} className="gh-row-item">
                  <div>
                    <strong>{d.customer.fullName}</strong>
                    <div className="gh-hint">{d.daysOverdueCount} days overdue</div>
                  </div>
                  <strong style={{ color: 'var(--gh-danger)' }}>{formatGHS(d.balancePesewas)}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="gh-card">
        <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Stored Notifications</h2>
        <div className="gh-row-list">
          {snapshot.notifications.map((n) => (
            <div key={n.id} className="gh-row-item">
              <div>
                <strong>{n.title}</strong> {!n.read && <span className="gh-badge gh-badge-amber">Unread</span>}
                <div style={{ fontSize: '0.9rem' }}>{n.message}</div>
              </div>
              {!n.read && snapshot.business && (
                <button
                  type="button"
                  className="gh-btn gh-btn-secondary"
                  onClick={() =>
                    void marketmateService.markNotificationRead(snapshot.business!.id, n.id).then(onChanged)
                  }
                >
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SettingsScreen({
  snapshot,
  role,
  onChanged,
  onSignedOut,
  onSwitchDemo,
}: {
  snapshot: MarketMateSnapshot;
  role: MerchantRole;
  onChanged: () => Promise<void>;
  onSignedOut: () => void;
  onSwitchDemo: (uid: string) => void;
}) {
  const isOwner = role === 'owner';
  const [aiEnabled, setAiEnabled] = useState(snapshot.settings?.aiAssistantEnabled ?? false);
  const [targetUid, setTargetUid] = useState('');
  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [newRole, setNewRole] = useState<MerchantRole>('staff');
  const [msg, setMsg] = useState<string | null>(null);

  return (
    <div>
      <PageHeader
        title="Settings & Team Roles"
        description={`Signed in as ${snapshot.currentUser?.fullName} (${snapshot.currentUser?.email})`}
        actions={
          <button
            type="button"
            className="gh-btn gh-btn-danger"
            onClick={() => void marketmateService.signOutUser().then(onSignedOut)}
          >
            Sign Out
          </button>
        }
      />
      {msg && <div className="gh-alert gh-alert-success">{msg}</div>}

      {snapshot.business && (
        <div className="gh-grid-2">
          <div className="gh-card">
            <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Shop Preferences</h2>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minHeight: 44 }}>
              <input
                type="checkbox"
                checked={aiEnabled}
                disabled={!isOwner}
                onChange={(e) => setAiEnabled(e.target.checked)}
              />
              Enable optional GEB AI Assistant interface (Off by default; uses deterministic figures)
            </label>
            <button
              type="button"
              className="gh-btn gh-btn-primary"
              disabled={!isOwner}
              onClick={() => {
                if (!snapshot.currentUser || !snapshot.business) return;
                void marketmateService
                  .updateSettings({
                    actor: snapshot.currentUser,
                    role,
                    businessId: snapshot.business.id,
                    aiAssistantEnabled: aiEnabled,
                    expenseCategories: snapshot.settings?.expenseCategories ?? [],
                  })
                  .then(() => onChanged())
                  .then(() => setMsg('Preferences saved.'));
              }}
            >
              Save Settings
            </button>
          </div>

          <div className="gh-card">
            <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Shop Team ({snapshot.members.length})</h2>
            <div className="gh-row-list" style={{ marginBottom: '0.9rem' }}>
              {snapshot.members.map((m) => (
                <div key={m.id} className="gh-row-item">
                  <div>
                    <strong>{m.memberName}</strong>{' '}
                    <span className="gh-badge gh-badge-green">{m.role}</span>
                    <div className="gh-hint">{m.memberEmail}</div>
                  </div>
                </div>
              ))}
            </div>
            {isOwner && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!snapshot.currentUser || !snapshot.business) return;
                  void marketmateService
                    .manageMemberRole({
                      actor: snapshot.currentUser,
                      actorRole: role,
                      businessId: snapshot.business.id,
                      targetUid,
                      memberName,
                      memberEmail,
                      newRole,
                      active: true,
                    })
                    .then(() => {
                      setTargetUid('');
                      setMemberName('');
                      setMemberEmail('');
                      return onChanged();
                    });
                }}
              >
                <div className="gh-field">
                  <label className="gh-label" htmlFor="tm-uid">User UID</label>
                  <input id="tm-uid" className="gh-input" value={targetUid} onChange={(e) => setTargetUid(e.target.value)} required />
                </div>
                <div className="gh-field">
                  <label className="gh-label" htmlFor="tm-name">Member Name</label>
                  <input id="tm-name" className="gh-input" value={memberName} onChange={(e) => setMemberName(e.target.value)} required />
                </div>
                <div className="gh-field">
                  <label className="gh-label" htmlFor="tm-email">Member Email</label>
                  <input id="tm-email" type="email" className="gh-input" value={memberEmail} onChange={(e) => setMemberEmail(e.target.value)} required />
                </div>
                <div className="gh-field">
                  <label className="gh-label" htmlFor="tm-role">Role</label>
                  <select id="tm-role" className="gh-select" value={newRole} onChange={(e) => setNewRole(e.target.value as MerchantRole)}>
                    <option value="staff">Staff</option>
                    <option value="manager">Manager</option>
                  </select>
                </div>
                <button type="submit" className="gh-btn gh-btn-secondary">Assign Role</button>
              </form>
            )}
          </div>
        </div>
      )}

      {snapshot.mode === 'demo-local' && (
        <div className="gh-card">
          <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.05rem' }}>Demo Role Switcher</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button type="button" className="gh-btn gh-btn-secondary" onClick={() => onSwitchDemo('usr_esi_owner')}>
              Owner (Esi)
            </button>
            <button type="button" className="gh-btn gh-btn-secondary" onClick={() => onSwitchDemo('usr_kojo_mgr')}>
              Manager (Kojo)
            </button>
            <button type="button" className="gh-btn gh-btn-secondary" onClick={() => onSwitchDemo('usr_akua_staff')}>
              Staff (Akua)
            </button>
            <button type="button" className="gh-btn gh-btn-secondary" onClick={() => onSwitchDemo('usr_mm_admin')}>
              Platform Admin (Yaw)
            </button>
            <button
              type="button"
              className="gh-btn gh-btn-danger"
              onClick={() => {
                marketmateService.resetDemoData();
                onSwitchDemo('usr_esi_owner');
              }}
            >
              Reset Seed Data
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminModerationScreen({
  snapshot,
  role,
  stockViews,
  onChanged,
}: {
  snapshot: MarketMateSnapshot;
  role: MerchantRole;
  stockViews: VariantStockView[];
  onChanged: () => Promise<void>;
}) {
  const isPlatAdmin = snapshot.currentUser?.platformRole === 'admin';
  const isShopOwner = !isPlatAdmin && role === 'owner';

  if (!isPlatAdmin && !isShopOwner) {
    return (
      <div className="gh-card" role="alert">
        <h1 style={{ margin: '0 0 0.5rem', fontSize: '1.2rem', color: 'var(--gh-danger)' }}>
          Access Restricted — Owner or Administrator Required
        </h1>
        <p className="gh-hint">
          Your role ({role}) cannot open the governance and audit console. Enforced in both UI and Firestore Security Rules.
        </p>
        <Link to="/" className="gh-btn gh-btn-primary">Return to Dashboard</Link>
      </div>
    );
  }

  if (isPlatAdmin) {
    return (
      <div>
        <PageHeader
          title="Platform Administrator Moderation"
          description="Merchant support tickets and platform audit logs (private shop ledgers remain isolated)."
        />
        <div className="gh-row-list">
          {snapshot.supportTickets.map((t) => (
            <div key={t.id} className="gh-card">
              <strong>{t.subject}</strong> <span className="gh-badge gh-badge-blue">{t.status}</span>
              <div className="gh-hint">{t.businessName}</div>
              <p style={{ fontSize: '0.9rem' }}>{t.message}</p>
              <button
                type="button"
                className="gh-btn gh-btn-primary"
                onClick={() => {
                  if (!snapshot.currentUser) return;
                  void marketmateService
                    .resolveSupportTicket({
                      actor: snapshot.currentUser,
                      ticketId: t.id,
                      status: 'resolved',
                      resolutionNote: 'Multi-branch support confirmed via separate business setup.',
                    })
                    .then(onChanged);
                }}
              >
                Mark Resolved
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Business Owner Governance & Audit Log"
        description="Review staff roles, stock adjustment history, and sensitive price/role audit records."
      />
      <div className="gh-grid-2">
        <div className="gh-card">
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Catalogue &amp; Stock Review</h2>
          <div className="gh-row-list">
            {stockViews.map((v) => (
              <div key={v.variant.id} className="gh-row-item">
                <div>
                  <strong>{v.product.name}</strong> ({v.variant.variantLabel})
                </div>
                <span className="gh-badge gh-badge-green">Stock: {v.stockOnHand}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="gh-card">
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>
            Shop Audit Log ({snapshot.auditLogs.length})
          </h2>
          <div className="gh-row-list">
            {snapshot.auditLogs.map((a) => (
              <div key={a.id} className="gh-row-item">
                <div>
                  <span className="gh-badge gh-badge-amber">{a.action}</span>
                  <div>{a.details}</div>
                  <div className="gh-hint">
                    {a.actorName} • {formatAccraDateTime(a.createdAt)}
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
