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
  parseGHSToPesewas,
  todayAccraDate,
  type NavItem,
} from '@ghana-apps/core';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  BarChart3,
  CalendarClock,
  FolderKanban,
  Home,
  Lock,
  PiggyBank,
  ReceiptText,
  Settings,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';
import { computeMonthlyFinanceReport } from './domain/financeEngine';
import { describeFinancialPatterns } from './services/patternAiService';
import { sikaService, type SikaSnapshot } from './services/sikaService';
import type { CategoryKind, MoneyChannel } from './types';

export function App() {
  const navigate = useNavigate();
  const [uid, setUid] = useState<string | null>('usr_aku_owner');
  const [snap, setSnap] = useState<SikaSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState<string>(() => currentMonthKeyAccra());
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const notify = (type: 'ok' | 'err', text: string) => setToast({ type, text });

  const refresh = useCallback(async (targetUid: string | null) => {
    setLoading(true);
    try {
      const data = await sikaService.loadSnapshot(targetUid);
      setSnap(data);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to load SikaSense records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = sikaService.subscribeAuth((nextUid) => {
      setUid(nextUid);
      void refresh(nextUid);
    });
    return unsub;
  }, [refresh]);

  const isAdmin = snap?.currentUser?.role === 'admin';

  const navItems: NavItem[] = useMemo(
    () => [
      { to: '/', label: 'Financial Dashboard', shortLabel: 'Home', icon: <Home size={16} />, primaryMobile: true },
      { to: '/add-expense', label: 'Add Expense', shortLabel: '+Expense', icon: <ArrowDownCircle size={16} />, primaryMobile: true },
      { to: '/add-income', label: 'Add Income', shortLabel: '+Income', icon: <ArrowUpCircle size={16} />, primaryMobile: true },
      { to: '/budget', label: 'Monthly Budget', shortLabel: 'Budget', icon: <Target size={16} />, primaryMobile: true },
      { to: '/transactions', label: 'Transactions History', icon: <ReceiptText size={16} /> },
      { to: '/categories', label: 'Categories', icon: <FolderKanban size={16} /> },
      { to: '/savings', label: 'Savings Goals', icon: <PiggyBank size={16} /> },
      { to: '/bills', label: 'Bills & Recurring', icon: <CalendarClock size={16} /> },
      { to: '/reports', label: 'Monthly Report & Trends', icon: <BarChart3 size={16} /> },
      { to: '/insights', label: 'Pattern Insights', icon: <Sparkles size={16} /> },
      { to: '/onboarding', label: 'Payday Onboarding', icon: <Settings size={16} /> },
      { to: '/settings', label: 'Settings', icon: <Settings size={16} /> },
      { to: '/privacy', label: 'Account Privacy (Act 843)', icon: <Lock size={16} /> },
      { to: '/admin', label: 'System Categories Admin', icon: <ShieldCheck size={16} />, adminOnly: true },
    ],
    []
  );

  if (loading || !snap) {
    return (
      <div style={{ maxWidth: 680, margin: '2rem auto', padding: '1rem' }}>
        <LoadingState message="Unlocking private SikaSense ledger..." />
      </div>
    );
  }

  const report = computeMonthlyFinanceReport({
    monthKey: selectedMonth,
    incomes: snap.incomes,
    expenses: snap.expenses,
    categories: snap.categories,
    budgets: snap.budgets,
    savingsGoals: snap.savingsGoals,
    bills: snap.bills,
  });

  const catMap = new Map(snap.categories.map((c) => [c.id, c.name]));

  return (
    <AppShell
      appName="SikaSense"
      appShortMark="₵S"
      subtitle="Strictly Private Ghana Personal Finance & Savings"
      roleLabel={snap.currentUser ? snap.currentUser.role.toUpperCase() : 'GUEST'}
      dataModeLabel={snap.mode === 'firebase' ? 'Spark Firestore' : 'Private Local Seed'}
      bannerNotice="PRIVACY & NON-ADVICE GUARANTEE: Your income, spending, budgets, and goals are strictly private to your UID — platform administrators are blocked by Firestore rules from reading personal finance records. Insights describe stored patterns only and never give financial advice."
      navItems={navItems}
      isAdmin={isAdmin}
      headerActions={
        snap.currentUser ? (
          <Link to="/privacy" className="gh-btn gh-btn-secondary" style={{ padding: '0.4rem 0.65rem' }}>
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
                sikaService.switchDemoRole(nextUid);
                setUid(nextUid);
                void refresh(nextUid);
                notify('ok', 'Switched SikaSense session.');
                navigate(nextUid === 'usr_sika_admin' ? '/admin' : '/');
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
          path="/onboarding"
          element={
            <OnboardingScreen
              snap={snap}
              onSaved={async () => {
                await refresh(uid);
                notify('ok', 'Saved payday cycle and privacy preferences.');
                navigate('/');
              }}
              notify={notify}
            />
          }
        />

        <Route
          path="/"
          element={
            isAdmin ? (
              <Navigate to="/admin" replace />
            ) : !snap.currentUser ? (
              <Navigate to="/login" replace />
            ) : (
              <DashboardScreen
                snap={snap}
                report={report}
                selectedMonth={selectedMonth}
                setSelectedMonth={setSelectedMonth}
              />
            )
          }
        />

        <Route
          path="/add-income"
          element={
            <AddIncomeScreen
              snap={snap}
              onSaved={async () => {
                await refresh(uid);
                notify('ok', 'Income recorded in integer pesewas.');
                navigate('/');
              }}
              notify={notify}
            />
          }
        />

        <Route
          path="/add-expense"
          element={
            <AddExpenseScreen
              snap={snap}
              onSaved={async () => {
                await refresh(uid);
                notify('ok', 'Expense recorded in integer pesewas.');
                navigate('/');
              }}
              notify={notify}
            />
          }
        />

        <Route
          path="/transactions"
          element={
            <TransactionsScreen
              snap={snap}
              catMap={catMap}
              onArchived={async () => {
                await refresh(uid);
                notify('ok', 'Transaction archived from monthly totals (audit record preserved).');
              }}
            />
          }
        />

        <Route
          path="/categories"
          element={
            <CategoriesScreen
              snap={snap}
              report={report}
              onAdded={async () => {
                await refresh(uid);
                notify('ok', 'Added private custom category.');
              }}
              notify={notify}
            />
          }
        />

        <Route
          path="/budget"
          element={
            <BudgetScreen
              snap={snap}
              report={report}
              selectedMonth={selectedMonth}
              onUpdated={async () => {
                await refresh(uid);
                notify('ok', 'Updated monthly budget limit.');
              }}
              notify={notify}
            />
          }
        />

        <Route
          path="/savings"
          element={
            <SavingsScreen
              snap={snap}
              report={report}
              onUpdated={async () => refresh(uid)}
              notify={notify}
            />
          }
        />

        <Route
          path="/bills"
          element={
            <BillsScreen
              snap={snap}
              catMap={catMap}
              onUpdated={async () => refresh(uid)}
              notify={notify}
            />
          }
        />

        <Route
          path="/reports"
          element={
            <MonthlyReportScreen
              report={report}
              selectedMonth={selectedMonth}
              setSelectedMonth={setSelectedMonth}
            />
          }
        />

        <Route
          path="/insights"
          element={<InsightsScreen snap={snap} report={report} />}
        />

        <Route
          path="/settings"
          element={
            <OnboardingScreen
              snap={snap}
              onSaved={async () => {
                await refresh(uid);
                notify('ok', 'Settings saved.');
              }}
              notify={notify}
            />
          }
        />

        <Route
          path="/privacy"
          element={
            <AccountPrivacyScreen
              snap={snap}
              onSignOut={async () => {
                await sikaService.signOutUser();
                setUid(null);
                await refresh(null);
                navigate('/login');
              }}
              onSwitchDemo={(nextUid) => {
                sikaService.switchDemoRole(nextUid);
                setUid(nextUid);
                void refresh(nextUid);
                notify('ok', 'Switched role.');
              }}
              onResetDemo={async () => {
                sikaService.resetDemoData();
                setUid('usr_aku_owner');
                await refresh('usr_aku_owner');
                notify('ok', 'Reset demo data.');
              }}
            />
          }
        />

        <Route
          path="/admin"
          element={
            isAdmin && snap.currentUser ? (
              <AdminSystemCategoriesScreen
                snap={snap}
                onUpdated={async () => refresh(uid)}
                notify={notify}
              />
            ) : (
              <EmptyState
                title="Platform Administrator Access Only"
                description="System categories & platform abuse controls require an administrator account. Note: Administrators have ZERO read access to user personal finance records."
                action={
                  <Link to="/login" className="gh-btn gh-btn-primary">
                    Switch Role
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
  snap: SikaSnapshot;
  onSwitchDemo: (uid: string) => void;
  onAuthDone: () => Promise<void>;
  notify: (t: 'ok' | 'err', msg: string) => void;
}) {
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('aku.mensah@sikasense.gh');
  const [password, setPassword] = useState('SikaPrivate123!');
  const [busy, setBusy] = useState(false);

  return (
    <div style={{ maxWidth: 540, margin: '0 auto' }}>
      <PageHeader
        title="Sign In to SikaSense"
        description="Your money records belong strictly to you — blocked from cross-user and administrator reads."
      />

      {!sikaService.isFirebaseConfigured() && (
        <div className="gh-card" style={{ marginBottom: '1rem' }}>
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Demo Account & Privacy Boundary Switcher</h2>
          <div style={{ display: 'grid', gap: '0.5rem' }}>
            <button
              type="button"
              className="gh-btn gh-btn-secondary"
              onClick={() => onSwitchDemo('usr_aku_owner')}
            >
              Individual User A — Aku Sika Mensah (Ridge Nurse & Weekend Baker)
            </button>
            <button
              type="button"
              className="gh-btn gh-btn-secondary"
              onClick={() => onSwitchDemo('usr_yaw_second')}
            >
              Individual User B — Yaw Frimpong (Isolated Empty Ledger)
            </button>
            <button
              type="button"
              className="gh-btn gh-btn-secondary"
              onClick={() => onSwitchDemo('usr_sika_admin')}
            >
              Platform Admin — Kobby Ofori (System Categories Only — Zero User Finance Access)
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
            Sign In
          </button>
          <button
            type="button"
            className={`gh-btn ${mode === 'register' ? 'gh-btn-primary' : 'gh-btn-secondary'}`}
            onClick={() => setMode('register')}
          >
            Create Private Account
          </button>
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              if (mode === 'signin') await sikaService.signInEmail(email, password);
              else await sikaService.registerEmail(fullName, email, password);
              await onAuthDone();
            } catch (err) {
              notify('err', err instanceof Error ? err.message : 'Sign-in failed.');
            } finally {
              setBusy(false);
            }
          }}
          className="gh-form-grid"
        >
          {mode === 'register' && (
            <div className="gh-field">
              <label htmlFor="sk-name">Full Name</label>
              <input
                id="sk-name"
                className="gh-input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
          )}
          <div className="gh-field">
            <label htmlFor="sk-email">Email</label>
            <input
              id="sk-email"
              type="email"
              className="gh-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="gh-field">
            <label htmlFor="sk-pass">Password</label>
            <input
              id="sk-pass"
              type="password"
              className="gh-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>
            {busy ? 'Processing...' : mode === 'signin' ? 'Unlock My Ledger' : 'Create Private Account'}
          </button>
        </form>
        {snap.currentUser && (
          <p className="gh-hint" style={{ marginTop: '0.7rem' }}>
            Active session: {snap.currentUser.fullName} ({snap.currentUser.role})
          </p>
        )}
      </div>
    </div>
  );
}

function OnboardingScreen({
  snap,
  onSaved,
  notify,
}: {
  snap: SikaSnapshot;
  onSaved: () => Promise<void>;
  notify: (t: 'ok' | 'err', msg: string) => void;
}) {
  const [payday, setPayday] = useState(String(snap.settings?.paydayDayOfMonth ?? 26));
  const [channel, setChannel] = useState<MoneyChannel>(snap.settings?.defaultChannel ?? 'MOMO');
  const [aiPreview, setAiPreview] = useState(Boolean(snap.settings?.aiInsightsPreview));

  if (!snap.currentUser || snap.currentUser.role === 'admin') {
    return <Navigate to="/login" replace />;
  }

  return (
    <div style={{ maxWidth: 560, margin: '0 auto' }}>
      <PageHeader
        title="Payday & Preferences Setup"
        description="Configure your monthly Ghana payday anchor and default payment channel."
      />
      <div className="gh-card">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!snap.currentUser) return;
            try {
              await sikaService.saveUserSettings({
                actor: snap.currentUser,
                paydayDayOfMonth: Number(payday) || 25,
                defaultChannel: channel,
                aiInsightsPreview: aiPreview,
                markOnboarded: true,
              });
              await onSaved();
            } catch (err) {
              notify('err', err instanceof Error ? err.message : 'Failed to save preferences.');
            }
          }}
          className="gh-form-grid"
        >
          <div className="gh-field">
            <label htmlFor="ob-day">Usual Monthly Payday (Day 1–28)</label>
            <input
              id="ob-day"
              type="number"
              min={1}
              max={28}
              className="gh-input"
              value={payday}
              onChange={(e) => setPayday(e.target.value)}
              required
            />
          </div>
          <div className="gh-field">
            <label htmlFor="ob-ch">Default Transaction Channel</label>
            <select
              id="ob-ch"
              className="gh-select"
              value={channel}
              onChange={(e) => setChannel(e.target.value as MoneyChannel)}
            >
              <option value="MOMO">Mobile Money (MTN MoMo / Telecel Cash / ATMoney)</option>
              <option value="CASH">Cash (GHS Notes & Coins)</option>
              <option value="BANK">Bank Account / Standing Order</option>
            </select>
          </div>
          <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '0.9rem' }}>
            <input
              type="checkbox"
              checked={aiPreview}
              onChange={(e) => setAiPreview(e.target.checked)}
            />
            Opt-in to Mock Pattern Wording Preview when VITE_ENABLE_AI=true (Off by default)
          </label>
          <button type="submit" className="gh-btn gh-btn-primary">
            Save Preferences
          </button>
        </form>
      </div>
    </div>
  );
}

function DashboardScreen({
  snap,
  report,
  selectedMonth,
  setSelectedMonth,
}: {
  snap: SikaSnapshot;
  report: ReturnType<typeof computeMonthlyFinanceReport>;
  selectedMonth: string;
  setSelectedMonth: (m: string) => void;
}) {
  return (
    <div>
      <PageHeader
        title={`Financial Dashboard (${selectedMonth})`}
        description="Deterministic GHS summary derived from your private pesewa ledger."
        actions={
          <>
            <input
              type="month"
              aria-label="Select budget month"
              className="gh-input"
              style={{ width: 'auto' }}
              value={selectedMonth}
              onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
            />
            <Link to="/add-income" className="gh-btn gh-btn-secondary">
              + Income
            </Link>
            <Link to="/add-expense" className="gh-btn gh-btn-primary">
              + Expense
            </Link>
          </>
        }
      />

      <div className="gh-grid-stats" style={{ marginBottom: '1rem' }}>
        <StatCard
          label="Monthly Income"
          value={formatGHS(report.totalIncomePesewas)}
          hint={`${selectedMonth} inflow`}
          tone="positive"
        />
        <StatCard
          label="Monthly Spending"
          value={formatGHS(report.totalExpensePesewas)}
          hint={`${selectedMonth} expenses`}
          tone="warning"
        />
        <StatCard
          label="Remaining Budget"
          value={
            report.overallRemainingBudgetPesewas !== null
              ? formatGHS(report.overallRemainingBudgetPesewas)
              : 'Set Budget'
          }
          hint={
            report.overallBudgetLimitPesewas !== null
              ? `${report.overallBudgetUsedPercent}% of ${formatGHS(report.overallBudgetLimitPesewas)} used`
              : 'Tap Budget to set monthly cap'
          }
          tone={
            report.overallRemainingBudgetPesewas !== null &&
            report.overallRemainingBudgetPesewas < 0
              ? 'danger'
              : 'positive'
          }
        />
        <StatCard
          label="Total Goal Savings"
          value={formatGHS(report.totalSavedAcrossGoalsPesewas)}
          hint={`${report.savingsGoals.length} active goal(s)`}
          tone="positive"
        />
      </div>

      <div className="gh-grid-2">
        <div className="gh-card">
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Top Spending Categories ({selectedMonth})</h2>
          {report.expenseByCategory.length === 0 ? (
            <p className="gh-hint">No expenses recorded in {selectedMonth} yet.</p>
          ) : (
            report.expenseByCategory.map((row) => (
              <div key={row.categoryId} style={{ marginBottom: '0.7rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                  <strong>{row.categoryName}</strong>
                  <span>
                    {formatGHS(row.totalPesewas)} ({row.sharePercent}%)
                  </span>
                </div>
                <div
                  style={{
                    height: 8,
                    borderRadius: 4,
                    background: '#e2e8f0',
                    overflow: 'hidden',
                    marginTop: '0.25rem',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.min(100, row.sharePercent)}%`,
                      height: '100%',
                      background: 'var(--gh-primary)',
                    }}
                  />
                </div>
              </div>
            ))
          )}
          <Link to="/budget" className="gh-btn gh-btn-secondary" style={{ width: '100%' }}>
            Manage Monthly Budgets
          </Link>
        </div>

        <div className="gh-card">
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Savings Goals & Upcoming Bills</h2>
          {report.savingsGoals.map((sg) => (
            <div key={sg.goal.id} style={{ marginBottom: '0.75rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                <strong>{sg.goal.title}</strong>
                <span>
                  {formatGHS(sg.goal.savedPesewas)} / {formatGHS(sg.goal.targetPesewas)} (
                  {sg.progressPercent}%)
                </span>
              </div>
              <div
                style={{
                  height: 8,
                  borderRadius: 4,
                  background: '#e2e8f0',
                  overflow: 'hidden',
                  marginTop: '0.25rem',
                }}
              >
                <div
                  style={{
                    width: `${sg.progressPercent}%`,
                    height: '100%',
                    background: '#059669',
                  }}
                />
              </div>
            </div>
          ))}
          <hr style={{ border: 'none', borderTop: '1px solid var(--gh-border)', margin: '0.8rem 0' }} />
          <div style={{ fontSize: '0.9rem', marginBottom: '0.6rem' }}>
            <strong>Upcoming Bills:</strong> {formatGHS(report.upcomingBillsPesewas)} across{' '}
            {snap.bills.filter((b) => b.status === 'upcoming').length} unpaid bill(s).
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Link to="/savings" className="gh-btn gh-btn-secondary">
              Goals
            </Link>
            <Link to="/bills" className="gh-btn gh-btn-secondary">
              Pay Bills
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function AddIncomeScreen({
  snap,
  onSaved,
  notify,
}: {
  snap: SikaSnapshot;
  onSaved: () => Promise<void>;
  notify: (t: 'ok' | 'err', msg: string) => void;
}) {
  const incCats = snap.categories.filter((c) => c.kind === 'INCOME' && c.active);
  const [sourceName, setSourceName] = useState('');
  const [categoryId, setCategoryId] = useState(incCats[0]?.id ?? 'cat_inc_salary');
  const [ghsAmount, setGhsAmount] = useState('');
  const [channel, setChannel] = useState<MoneyChannel>(snap.settings?.defaultChannel ?? 'MOMO');
  const [businessDate, setBusinessDate] = useState(() => todayAccraDate());
  const [note, setNote] = useState('');
  const [submissionKey] = useState(() => generateRandomId('sub'));
  const [busy, setBusy] = useState(false);

  if (!snap.currentUser || snap.currentUser.role === 'admin') {
    return <Navigate to="/login" replace />;
  }

  return (
    <div style={{ maxWidth: 560, margin: '0 auto' }}>
      <PageHeader title="Record Income (GHS)" description="Stored privately in integer pesewas." />
      <div className="gh-card">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!snap.currentUser) return;
            setBusy(true);
            try {
              const pesewas = parseGHSToPesewas(ghsAmount);
              await sikaService.addIncome({
                actor: snap.currentUser,
                sourceName,
                categoryId,
                amountPesewas: pesewas,
                channel,
                businessDate,
                note,
                submissionKey,
              });
              await onSaved();
            } catch (err) {
              notify('err', err instanceof Error ? err.message : 'Failed to record income.');
            } finally {
              setBusy(false);
            }
          }}
          className="gh-form-grid"
        >
          <div className="gh-field">
            <label htmlFor="inc-src">Income Source</label>
            <input
              id="inc-src"
              className="gh-input"
              value={sourceName}
              onChange={(e) => setSourceName(e.target.value)}
              placeholder="e.g. Monthly Salary, Tailoring Order, MoMo Commission"
              required
            />
          </div>
          <div className="gh-grid-2">
            <div className="gh-field">
              <label htmlFor="inc-amt">Amount (GHS)</label>
              <input
                id="inc-amt"
                className="gh-input"
                inputMode="decimal"
                value={ghsAmount}
                onChange={(e) => setGhsAmount(e.target.value)}
                placeholder="e.g. 2500.00"
                required
              />
            </div>
            <div className="gh-field">
              <label htmlFor="inc-dt">Date Received</label>
              <input
                id="inc-dt"
                type="date"
                className="gh-input"
                value={businessDate}
                onChange={(e) => setBusinessDate(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="gh-grid-2">
            <div className="gh-field">
              <label htmlFor="inc-cat">Category</label>
              <select
                id="inc-cat"
                className="gh-select"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                {incCats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="gh-field">
              <label htmlFor="inc-ch">Channel</label>
              <select
                id="inc-ch"
                className="gh-select"
                value={channel}
                onChange={(e) => setChannel(e.target.value as MoneyChannel)}
              >
                <option value="MOMO">Mobile Money</option>
                <option value="BANK">Bank</option>
                <option value="CASH">Cash</option>
              </select>
            </div>
          </div>
          <div className="gh-field">
            <label htmlFor="inc-note">Note (Optional)</label>
            <input
              id="inc-note"
              className="gh-input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>
            {busy ? 'Saving...' : 'Save Private Income Entry'}
          </button>
        </form>
      </div>
    </div>
  );
}

function AddExpenseScreen({
  snap,
  onSaved,
  notify,
}: {
  snap: SikaSnapshot;
  onSaved: () => Promise<void>;
  notify: (t: 'ok' | 'err', msg: string) => void;
}) {
  const expCats = snap.categories.filter((c) => c.kind === 'EXPENSE' && c.active);
  const [payee, setPayee] = useState('');
  const [categoryId, setCategoryId] = useState(expCats[0]?.id ?? 'cat_exp_chop');
  const [ghsAmount, setGhsAmount] = useState('');
  const [channel, setChannel] = useState<MoneyChannel>(snap.settings?.defaultChannel ?? 'MOMO');
  const [businessDate, setBusinessDate] = useState(() => todayAccraDate());
  const [note, setNote] = useState('');
  const [submissionKey] = useState(() => generateRandomId('sub'));
  const [busy, setBusy] = useState(false);

  if (!snap.currentUser || snap.currentUser.role === 'admin') {
    return <Navigate to="/login" replace />;
  }

  return (
    <div style={{ maxWidth: 560, margin: '0 auto' }}>
      <PageHeader title="Record Expense (GHS)" description="Track chop money, trotro, prepaid utilities, and household spending." />
      <div className="gh-card">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!snap.currentUser) return;
            setBusy(true);
            try {
              const pesewas = parseGHSToPesewas(ghsAmount);
              await sikaService.addExpense({
                actor: snap.currentUser,
                merchantOrPayee: payee,
                categoryId,
                amountPesewas: pesewas,
                channel,
                businessDate,
                note,
                submissionKey,
              });
              await onSaved();
            } catch (err) {
              notify('err', err instanceof Error ? err.message : 'Failed to record expense.');
            } finally {
              setBusy(false);
            }
          }}
          className="gh-form-grid"
        >
          <div className="gh-field">
            <label htmlFor="exp-payee">Item / Payee / Vendor</label>
            <input
              id="exp-payee"
              className="gh-input"
              value={payee}
              onChange={(e) => setPayee(e.target.value)}
              placeholder="e.g. Makola Foodstuffs, ECG Prepaid, Circle Trotro"
              required
            />
          </div>
          <div className="gh-grid-2">
            <div className="gh-field">
              <label htmlFor="exp-amt">Amount (GHS)</label>
              <input
                id="exp-amt"
                className="gh-input"
                inputMode="decimal"
                value={ghsAmount}
                onChange={(e) => setGhsAmount(e.target.value)}
                placeholder="e.g. 85.50"
                required
              />
            </div>
            <div className="gh-field">
              <label htmlFor="exp-dt">Date</label>
              <input
                id="exp-dt"
                type="date"
                className="gh-input"
                value={businessDate}
                onChange={(e) => setBusinessDate(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="gh-grid-2">
            <div className="gh-field">
              <label htmlFor="exp-cat">Spending Category</label>
              <select
                id="exp-cat"
                className="gh-select"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                {expCats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="gh-field">
              <label htmlFor="exp-ch">Channel</label>
              <select
                id="exp-ch"
                className="gh-select"
                value={channel}
                onChange={(e) => setChannel(e.target.value as MoneyChannel)}
              >
                <option value="MOMO">Mobile Money</option>
                <option value="CASH">Cash</option>
                <option value="BANK">Bank</option>
              </select>
            </div>
          </div>
          <div className="gh-field">
            <label htmlFor="exp-note">Note (Optional)</label>
            <input
              id="exp-note"
              className="gh-input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>
            {busy ? 'Saving...' : 'Save Private Expense Entry'}
          </button>
        </form>
      </div>
    </div>
  );
}

function TransactionsScreen({
  snap,
  catMap,
  onArchived,
}: {
  snap: SikaSnapshot;
  catMap: Map<string, string>;
  onArchived: () => Promise<void>;
}) {
  const [filterKind, setFilterKind] = useState<'ALL' | 'INCOME' | 'EXPENSE'>('ALL');
  const [searchText, setSearchText] = useState('');
  const [confirmTarget, setConfirmTarget] = useState<{ kind: 'INCOME' | 'EXPENSE'; id: string; title: string } | null>(null);

  const combined = [
    ...snap.incomes.map((i) => ({
      id: i.id,
      kind: 'INCOME' as const,
      title: i.sourceName,
      categoryId: i.categoryId,
      amountPesewas: i.amountPesewas,
      channel: i.channel,
      businessDate: i.businessDate,
      note: i.note,
      archived: i.archived,
    })),
    ...snap.expenses.map((e) => ({
      id: e.id,
      kind: 'EXPENSE' as const,
      title: e.merchantOrPayee,
      categoryId: e.categoryId,
      amountPesewas: e.amountPesewas,
      channel: e.channel,
      businessDate: e.businessDate,
      note: e.note,
      archived: e.archived,
    })),
  ]
    .filter((row) => {
      if (filterKind !== 'ALL' && row.kind !== filterKind) return false;
      const q = searchText.trim().toLowerCase();
      if (!q) return true;
      return row.title.toLowerCase().includes(q) || row.note.toLowerCase().includes(q);
    })
    .sort((a, b) => b.businessDate.localeCompare(a.businessDate));

  return (
    <div>
      <PageHeader
        title="Transactions History"
        description="Search or archive entries while preserving audit history."
      />
      <div className="gh-card" style={{ marginBottom: '1rem' }}>
        <div className="gh-grid-2">
          <div className="gh-field">
            <label htmlFor="tx-q">Search Description</label>
            <input
              id="tx-q"
              className="gh-input"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="e.g. ECG, Madina, Salary..."
            />
          </div>
          <div className="gh-field">
            <label htmlFor="tx-kind">Filter Type</label>
            <select
              id="tx-kind"
              className="gh-select"
              value={filterKind}
              onChange={(e) => setFilterKind(e.target.value as 'ALL' | 'INCOME' | 'EXPENSE')}
            >
              <option value="ALL">All Income & Expenses</option>
              <option value="INCOME">Incomes Only</option>
              <option value="EXPENSE">Expenses Only</option>
            </select>
          </div>
        </div>
      </div>

      {combined.length === 0 ? (
        <EmptyState title="No Matching Transactions" description="Record income or expenses to populate your history." />
      ) : (
        <div style={{ display: 'grid', gap: '0.65rem' }}>
          {combined.map((tx) => (
            <div key={tx.id} className="gh-card" style={{ opacity: tx.archived ? 0.6 : 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <div>
                  <span className={`gh-badge ${tx.kind === 'INCOME' ? 'gh-badge-green' : 'gh-badge-amber'}`}>
                    {tx.kind}
                  </span>{' '}
                  <strong>{tx.title}</strong>
                  <div className="gh-hint">
                    {catMap.get(tx.categoryId) ?? tx.categoryId} · {tx.channel} · {formatAccraDate(tx.businessDate)}
                  </div>
                  {tx.note && <div className="gh-hint">{tx.note}</div>}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 800, fontSize: '1.08rem' }}>
                    {tx.kind === 'INCOME' ? '+' : '-'}
                    {formatGHS(tx.amountPesewas)}
                  </div>
                  {tx.archived ? (
                    <span className="gh-badge gh-badge-red">Archived</span>
                  ) : (
                    <button
                      type="button"
                      className="gh-btn gh-btn-secondary"
                      style={{ padding: '0.3rem 0.6rem', marginTop: '0.25rem' }}
                      onClick={() => setConfirmTarget({ kind: tx.kind, id: tx.id, title: tx.title })}
                    >
                      Archive
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title="Archive Transaction?"
        message={`Archive "${confirmTarget?.title}" so it no longer counts in active monthly totals?`}
        confirmLabel="Archive Record"
        danger
        onCancel={() => setConfirmTarget(null)}
        onConfirm={async () => {
          if (!confirmTarget || !snap.currentUser) return;
          await sikaService.archiveTransaction({
            actor: snap.currentUser,
            kind: confirmTarget.kind,
            id: confirmTarget.id,
          });
          setConfirmTarget(null);
          await onArchived();
        }}
      />
    </div>
  );
}

function CategoriesScreen({
  snap,
  report,
  onAdded,
  notify,
}: {
  snap: SikaSnapshot;
  report: ReturnType<typeof computeMonthlyFinanceReport>;
  onAdded: () => Promise<void>;
  notify: (t: 'ok' | 'err', msg: string) => void;
}) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<CategoryKind>('EXPENSE');

  return (
    <div>
      <PageHeader
        title="Ghana Income & Spending Categories"
        description="System categories plus your private custom categories."
      />
      <div className="gh-grid-2">
        <div className="gh-card">
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Create Private Custom Category</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!snap.currentUser) return;
              try {
                await sikaService.addCategory({
                  actor: snap.currentUser,
                  name,
                  kind,
                  asSystemAdmin: false,
                });
                setName('');
                await onAdded();
              } catch (err) {
                notify('err', err instanceof Error ? err.message : 'Could not create category.');
              }
            }}
            className="gh-form-grid"
          >
            <div className="gh-field">
              <label htmlFor="cat-name">Category Name</label>
              <input
                id="cat-name"
                className="gh-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Professional Exam Fees"
                required
              />
            </div>
            <div className="gh-field">
              <label htmlFor="cat-kind">Kind</label>
              <select
                id="cat-kind"
                className="gh-select"
                value={kind}
                onChange={(e) => setKind(e.target.value as CategoryKind)}
              >
                <option value="EXPENSE">Expense Category</option>
                <option value="INCOME">Income Category</option>
              </select>
            </div>
            <button type="submit" className="gh-btn gh-btn-primary">
              Add Custom Category
            </button>
          </form>
        </div>

        <div className="gh-card">
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Active Categories ({snap.categories.length})</h2>
          {snap.categories.map((c) => {
            const expRow = report.expenseByCategory.find((r) => r.categoryId === c.id);
            const incRow = report.incomeByCategory.find((r) => r.categoryId === c.id);
            const total = expRow?.totalPesewas ?? incRow?.totalPesewas ?? 0;
            return (
              <div
                key={c.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '0.45rem 0',
                  borderBottom: '1px solid var(--gh-border)',
                  fontSize: '0.9rem',
                }}
              >
                <span>
                  <strong>{c.name}</strong> ({c.kind}){' '}
                  <span className="gh-badge gh-badge-blue">
                    {c.isSystem ? 'System' : 'Private'}
                  </span>
                </span>
                <strong>{formatGHS(total)}</strong>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function BudgetScreen({
  snap,
  report,
  selectedMonth,
  onUpdated,
  notify,
}: {
  snap: SikaSnapshot;
  report: ReturnType<typeof computeMonthlyFinanceReport>;
  selectedMonth: string;
  onUpdated: () => Promise<void>;
  notify: (t: 'ok' | 'err', msg: string) => void;
}) {
  const expCats = snap.categories.filter((c) => c.kind === 'EXPENSE');
  const [categoryId, setCategoryId] = useState('OVERALL');
  const [limitGhs, setLimitGhs] = useState('3800.00');

  return (
    <div>
      <PageHeader
        title={`Monthly Budget (${selectedMonth})`}
        description="Set overall and category spending limits; remaining balances derive automatically."
      />
      <div className="gh-grid-2">
        <div className="gh-card">
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Set Budget Cap ({selectedMonth})</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!snap.currentUser) return;
              try {
                const limitPesewas = parseGHSToPesewas(limitGhs);
                await sikaService.upsertBudget({
                  actor: snap.currentUser,
                  monthKey: selectedMonth,
                  categoryId,
                  limitPesewas,
                });
                await onUpdated();
              } catch (err) {
                notify('err', err instanceof Error ? err.message : 'Failed to save budget.');
              }
            }}
            className="gh-form-grid"
          >
            <div className="gh-field">
              <label htmlFor="bud-cat">Scope</label>
              <select
                id="bud-cat"
                className="gh-select"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                <option value="OVERALL">Overall Monthly Spending Cap</option>
                {expCats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="gh-field">
              <label htmlFor="bud-lim">Monthly Limit (GHS)</label>
              <input
                id="bud-lim"
                className="gh-input"
                inputMode="decimal"
                value={limitGhs}
                onChange={(e) => setLimitGhs(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="gh-btn gh-btn-primary">
              Save Budget Limit
            </button>
          </form>
        </div>

        <div className="gh-card">
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Remaining Budget Status</h2>
          {report.overallBudgetLimitPesewas !== null && (
            <div style={{ marginBottom: '0.8rem', paddingBottom: '0.6rem', borderBottom: '1px solid var(--gh-border)' }}>
              <strong>Overall Monthly Cap:</strong> {formatGHS(report.overallBudgetLimitPesewas)}
              <div>
                Spent: {formatGHS(report.totalExpensePesewas)} · Remaining:{' '}
                <strong>{formatGHS(report.overallRemainingBudgetPesewas ?? 0)}</strong>
              </div>
            </div>
          )}
          {report.expenseByCategory.map((row) => (
            <div key={row.categoryId} style={{ marginBottom: '0.6rem', fontSize: '0.9rem' }}>
              <strong>{row.categoryName}:</strong> Spent {formatGHS(row.totalPesewas)}
              {row.budgetLimitPesewas !== null && (
                <span>
                  {' '}
                  / Limit {formatGHS(row.budgetLimitPesewas)} (Remaining{' '}
                  {formatGHS(row.remainingBudgetPesewas ?? 0)})
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SavingsScreen({
  snap,
  report,
  onUpdated,
  notify,
}: {
  snap: SikaSnapshot;
  report: ReturnType<typeof computeMonthlyFinanceReport>;
  onUpdated: () => Promise<void>;
  notify: (t: 'ok' | 'err', msg: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [targetGhs, setTargetGhs] = useState('5000.00');
  const [targetDate, setTargetDate] = useState('2027-06-30');
  const [depositGhs, setDepositGhs] = useState('200.00');

  return (
    <div>
      <PageHeader
        title="Savings Goals"
        description="Track rent advance reserves, emergency susu buffers, and project targets."
      />
      <div className="gh-grid-2">
        <div className="gh-card">
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Create New Savings Goal</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!snap.currentUser) return;
              try {
                await sikaService.createSavingsGoal({
                  actor: snap.currentUser,
                  title,
                  targetPesewas: parseGHSToPesewas(targetGhs),
                  initialSavedPesewas: 0,
                  targetDate,
                  note: '',
                });
                setTitle('');
                await onUpdated();
                notify('ok', 'Created savings goal.');
              } catch (err) {
                notify('err', err instanceof Error ? err.message : 'Failed to create goal.');
              }
            }}
            className="gh-form-grid"
          >
            <div className="gh-field">
              <label htmlFor="gol-t">Goal Name</label>
              <input
                id="gol-t"
                className="gh-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. 2027 Rent Advance Fund"
                required
              />
            </div>
            <div className="gh-grid-2">
              <div className="gh-field">
                <label htmlFor="gol-amt">Target (GHS)</label>
                <input
                  id="gol-amt"
                  className="gh-input"
                  value={targetGhs}
                  onChange={(e) => setTargetGhs(e.target.value)}
                  required
                />
              </div>
              <div className="gh-field">
                <label htmlFor="gol-dt">Target Date</label>
                <input
                  id="gol-dt"
                  type="date"
                  className="gh-input"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  required
                />
              </div>
            </div>
            <button type="submit" className="gh-btn gh-btn-primary">
              Create Goal
            </button>
          </form>
        </div>

        <div className="gh-card">
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Goal Progress & Top-Up</h2>
          <div className="gh-field" style={{ marginBottom: '0.75rem' }}>
            <label htmlFor="dep-amt">Quick Top-Up Amount (GHS)</label>
            <input
              id="dep-amt"
              className="gh-input"
              value={depositGhs}
              onChange={(e) => setDepositGhs(e.target.value)}
            />
          </div>
          {report.savingsGoals.map((sg) => (
            <div
              key={sg.goal.id}
              style={{
                paddingBottom: '0.75rem',
                marginBottom: '0.75rem',
                borderBottom: '1px solid var(--gh-border)',
              }}
            >
              <strong>{sg.goal.title}</strong>
              <div className="gh-hint">
                Saved {formatGHS(sg.goal.savedPesewas)} of {formatGHS(sg.goal.targetPesewas)} (
                {sg.progressPercent}%) · Remaining {formatGHS(sg.remainingPesewas)}
              </div>
              <button
                type="button"
                className="gh-btn gh-btn-secondary"
                style={{ marginTop: '0.4rem' }}
                onClick={async () => {
                  if (!snap.currentUser) return;
                  try {
                    await sikaService.depositToSavingsGoal({
                      actor: snap.currentUser,
                      goal: sg.goal,
                      addPesewas: parseGHSToPesewas(depositGhs),
                    });
                    await onUpdated();
                    notify('ok', `Added ${depositGhs} GHS to ${sg.goal.title}.`);
                  } catch (err) {
                    notify('err', err instanceof Error ? err.message : 'Top-up failed.');
                  }
                }}
              >
                + Record Top-Up ({depositGhs} GHS)
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function BillsScreen({
  snap,
  catMap,
  onUpdated,
  notify,
}: {
  snap: SikaSnapshot;
  catMap: Map<string, string>;
  onUpdated: () => Promise<void>;
  notify: (t: 'ok' | 'err', msg: string) => void;
}) {
  const expCats = snap.categories.filter((c) => c.kind === 'EXPENSE');
  const [billTitle, setBillTitle] = useState('');
  const [billAmt, setBillAmt] = useState('150.00');
  const [billDue, setBillDue] = useState(() => todayAccraDate());
  const [billCat, setBillCat] = useState(expCats[0]?.id ?? 'cat_exp_utilities');

  return (
    <div>
      <PageHeader
        title="Bills & Recurring Items"
        description="Track GWCL water, waste collection, school fees, and recurring family remittances."
      />
      <div className="gh-grid-2">
        <div className="gh-card">
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Add Upcoming Bill</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!snap.currentUser) return;
              try {
                await sikaService.addBill({
                  actor: snap.currentUser,
                  title: billTitle,
                  categoryId: billCat,
                  amountPesewas: parseGHSToPesewas(billAmt),
                  dueDate: billDue,
                });
                setBillTitle('');
                await onUpdated();
                notify('ok', 'Added upcoming bill.');
              } catch (err) {
                notify('err', err instanceof Error ? err.message : 'Could not add bill.');
              }
            }}
            className="gh-form-grid"
          >
            <div className="gh-field">
              <label htmlFor="bil-t">Bill Description</label>
              <input
                id="bil-t"
                className="gh-input"
                value={billTitle}
                onChange={(e) => setBillTitle(e.target.value)}
                placeholder="e.g. GWCL Water Bill"
                required
              />
            </div>
            <div className="gh-grid-2">
              <div className="gh-field">
                <label htmlFor="bil-a">Amount (GHS)</label>
                <input
                  id="bil-a"
                  className="gh-input"
                  value={billAmt}
                  onChange={(e) => setBillAmt(e.target.value)}
                  required
                />
              </div>
              <div className="gh-field">
                <label htmlFor="bil-d">Due Date</label>
                <input
                  id="bil-d"
                  type="date"
                  className="gh-input"
                  value={billDue}
                  onChange={(e) => setBillDue(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="gh-field">
              <label htmlFor="bil-c">Category</label>
              <select
                id="bil-c"
                className="gh-select"
                value={billCat}
                onChange={(e) => setBillCat(e.target.value)}
              >
                {expCats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className="gh-btn gh-btn-primary">
              Add Bill
            </button>
          </form>
        </div>

        <div className="gh-card">
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Bills & Recurring Checklist</h2>
          {snap.bills.map((b) => (
            <div
              key={b.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.55rem 0',
                borderBottom: '1px solid var(--gh-border)',
              }}
            >
              <div>
                <strong>{b.title}</strong> — {formatGHS(b.amountPesewas)}
                <div className="gh-hint">
                  Due {formatAccraDate(b.dueDate)} · {catMap.get(b.categoryId) ?? b.categoryId}
                </div>
              </div>
              {b.status === 'paid' ? (
                <span className="gh-badge gh-badge-green">Paid</span>
              ) : (
                <button
                  type="button"
                  className="gh-btn gh-btn-primary"
                  onClick={async () => {
                    if (!snap.currentUser) return;
                    await sikaService.markBillPaidAndLogExpense({
                      actor: snap.currentUser,
                      bill: b,
                      channel: snap.settings?.defaultChannel ?? 'MOMO',
                    });
                    await onUpdated();
                    notify('ok', 'Marked bill paid and logged expense entry.');
                  }}
                >
                  Mark Paid
                </button>
              )}
            </div>
          ))}

          <h3 style={{ fontSize: '0.95rem', marginTop: '1rem' }}>
            Recurring Templates ({snap.recurringItems.length})
          </h3>
          {snap.recurringItems.map((r) => (
            <div key={r.id} className="gh-hint" style={{ marginBottom: '0.35rem' }}>
              {r.title} ({r.frequency}) — {formatGHS(r.amountPesewas)} · Next {r.nextRunDate}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function MonthlyReportScreen({
  report,
  selectedMonth,
  setSelectedMonth,
}: {
  report: ReturnType<typeof computeMonthlyFinanceReport>;
  selectedMonth: string;
  setSelectedMonth: (m: string) => void;
}) {
  return (
    <div>
      <PageHeader
        title={`Monthly Financial Report (${selectedMonth})`}
        description="Income vs spending trend bar breakdown in GHS."
        actions={
          <input
            type="month"
            aria-label="Report month"
            className="gh-input"
            style={{ width: 'auto' }}
            value={selectedMonth}
            onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
          />
        }
      />

      <div className="gh-grid-stats" style={{ marginBottom: '1rem' }}>
        <StatCard label="Total Income" value={formatGHS(report.totalIncomePesewas)} tone="positive" />
        <StatCard label="Total Expenses" value={formatGHS(report.totalExpensePesewas)} tone="warning" />
        <StatCard
          label="Net Monthly Cashflow"
          value={formatGHS(report.netCashflowPesewas)}
          tone={report.netCashflowPesewas >= 0 ? 'positive' : 'danger'}
        />
      </div>

      <div className="gh-card">
        <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Category Breakdown Chart</h2>
        {report.expenseByCategory.map((row) => (
          <div key={row.categoryId} style={{ marginBottom: '0.75rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
              <strong>{row.categoryName}</strong>
              <span>
                {formatGHS(row.totalPesewas)} ({row.sharePercent}%)
              </span>
            </div>
            <div style={{ height: 10, background: '#e2e8f0', borderRadius: 5, marginTop: '0.25rem' }}>
              <div
                style={{
                  width: `${Math.min(100, row.sharePercent)}%`,
                  height: '100%',
                  background: '#065f46',
                  borderRadius: 5,
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function InsightsScreen({
  snap,
  report,
}: {
  snap: SikaSnapshot;
  report: ReturnType<typeof computeMonthlyFinanceReport>;
}) {
  const result = describeFinancialPatterns(
    report,
    Boolean(snap.settings?.aiInsightsPreview)
  );

  return (
    <div style={{ maxWidth: 660, margin: '0 auto' }}>
      <PageHeader
        title="Pattern-Descriptive Financial Insights"
        description="Describes your stored income and spending numbers ONLY — never gives investment or financial advice."
      />
      <div className="gh-card">
        <div className="gh-badge gh-badge-blue" style={{ marginBottom: '0.75rem' }}>
          Provider: {result.provider}
        </div>
        <ul style={{ paddingLeft: '1.25rem', margin: 0 }}>
          {result.bullets.map((b, i) => (
            <li key={i} style={{ marginBottom: '0.55rem', fontSize: '0.95rem' }}>
              {b}
            </li>
          ))}
        </ul>
        <div className="gh-alert gh-alert-info" style={{ marginTop: '1rem' }}>
          {result.disclaimer}
        </div>
      </div>
    </div>
  );
}

function AccountPrivacyScreen({
  snap,
  onSignOut,
  onSwitchDemo,
  onResetDemo,
}: {
  snap: SikaSnapshot;
  onSignOut: () => Promise<void>;
  onSwitchDemo: (uid: string) => void;
  onResetDemo: () => Promise<void>;
}) {
  const [exportedJson, setExportedJson] = useState('');

  if (!snap.currentUser) return <Navigate to="/login" replace />;

  return (
    <div style={{ maxWidth: 640, margin: '0 auto' }}>
      <PageHeader
        title="Account Privacy & Ghana Act 843 Controls"
        description="Verify strict user-level isolation, export your personal ledger JSON, or sign out."
      />
      <div className="gh-card" style={{ marginBottom: '1rem' }}>
        <p style={{ margin: '0 0 0.4rem' }}>
          <strong>Account Holder:</strong> {snap.currentUser.fullName} ({snap.currentUser.email})
        </p>
        <p style={{ margin: '0 0 0.75rem' }}>
          <strong>Firestore Access Guarantee:</strong> Every personal finance document (`incomes`,
          `expenses`, `budgets`, `savings_goals`, `bills`, `recurring_items`, `settings`) requires{' '}
          <code>uid == request.auth.uid && !isAdmin()</code>. Platform administrators are hard-blocked from reading your money records.
        </p>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="gh-btn gh-btn-primary"
            onClick={() =>
              setExportedJson(
                JSON.stringify(
                  {
                    exportedAt: new Date().toISOString(),
                    user: snap.currentUser,
                    incomesCount: snap.incomes.length,
                    expensesCount: snap.expenses.length,
                    savingsGoalsCount: snap.savingsGoals.length,
                  },
                  null,
                  2
                )
              )
            }
          >
            Generate Act 843 Data Summary JSON
          </button>
          <button type="button" className="gh-btn gh-btn-danger" onClick={onSignOut}>
            Sign Out
          </button>
          {!sikaService.isFirebaseConfigured() && (
            <button type="button" className="gh-btn gh-btn-secondary" onClick={onResetDemo}>
              Reset Demo Seed
            </button>
          )}
        </div>

        {exportedJson && (
          <pre
            style={{
              background: '#0f172a',
              color: '#f8fafc',
              padding: '0.75rem',
              borderRadius: 8,
              overflowX: 'auto',
              fontSize: '0.8rem',
              marginTop: '0.8rem',
            }}
          >
            {exportedJson}
          </pre>
        )}
      </div>

      {!sikaService.isFirebaseConfigured() && (
        <div className="gh-card">
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Test Isolation Across Roles</h2>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="gh-btn gh-btn-secondary"
              onClick={() => onSwitchDemo('usr_aku_owner')}
            >
              Aku (User A)
            </button>
            <button
              type="button"
              className="gh-btn gh-btn-secondary"
              onClick={() => onSwitchDemo('usr_yaw_second')}
            >
              Yaw (User B)
            </button>
            <button
              type="button"
              className="gh-btn gh-btn-secondary"
              onClick={() => onSwitchDemo('usr_sika_admin')}
            >
              Platform Admin
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminSystemCategoriesScreen({
  snap,
  onUpdated,
  notify,
}: {
  snap: SikaSnapshot;
  onUpdated: () => Promise<void>;
  notify: (t: 'ok' | 'err', msg: string) => void;
}) {
  const [catName, setCatName] = useState('');
  const [catKind, setCatKind] = useState<CategoryKind>('EXPENSE');

  return (
    <div>
      <PageHeader
        title="Platform Admin — System Categories & Abuse Controls"
        description="Zero-Admin-Access Privacy Active: Personal incomes, expenses, budgets, and savings goals are strictly inaccessible to administrators."
      />

      <div className="gh-alert gh-alert-info" style={{ marginBottom: '1rem' }}>
        Privacy Check: Loaded personal incomes = <strong>{snap.incomes.length}</strong>, personal expenses ={' '}
        <strong>{snap.expenses.length}</strong>. Firestore Security Rules block administrators from reading personal finance collections.
      </div>

      <div className="gh-grid-2">
        <div className="gh-card">
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Publish System Default Category</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!snap.currentUser) return;
              try {
                await sikaService.addCategory({
                  actor: snap.currentUser,
                  name: catName,
                  kind: catKind,
                  asSystemAdmin: true,
                });
                setCatName('');
                await onUpdated();
                notify('ok', 'Published system category and logged audit entry.');
              } catch (err) {
                notify('err', err instanceof Error ? err.message : 'Failed to publish category.');
              }
            }}
            className="gh-form-grid"
          >
            <div className="gh-field">
              <label htmlFor="adm-c-name">System Category Name</label>
              <input
                id="adm-c-name"
                className="gh-input"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g. NHIS & Hospital Out-of-Pocket"
                required
              />
            </div>
            <div className="gh-field">
              <label htmlFor="adm-c-kind">Kind</label>
              <select
                id="adm-c-kind"
                className="gh-select"
                value={catKind}
                onChange={(e) => setCatKind(e.target.value as CategoryKind)}
              >
                <option value="EXPENSE">EXPENSE</option>
                <option value="INCOME">INCOME</option>
              </select>
            </div>
            <button type="submit" className="gh-btn gh-btn-primary">
              Publish System Category
            </button>
          </form>
        </div>

        <div className="gh-card">
          <h2 style={{ fontSize: '1rem', marginTop: 0 }}>
            System Categories ({snap.categories.length}) & Audit Log
          </h2>
          {snap.categories.map((c) => (
            <div key={c.id} style={{ padding: '0.35rem 0', borderBottom: '1px solid var(--gh-border)', fontSize: '0.9rem' }}>
              <strong>{c.name}</strong> ({c.kind})
            </div>
          ))}
          <h3 style={{ fontSize: '0.95rem', marginTop: '1rem' }}>Admin Audit Log</h3>
          {snap.auditLogs.map((a) => (
            <div key={a.id} className="gh-hint" style={{ marginBottom: '0.35rem' }}>
              <strong>{a.action}</strong>: {a.details} ({formatAccraDateTime(a.createdAt)})
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
