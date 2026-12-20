import {
  AppShell,
  EmptyState,
  LoadingState,
  NavItem,
  PageHeader,
  StatCard,
  formatGHS,
  todayAccraDate,
  tryParseGHSToPesewas
} from '@ghana-apps/core';
import {
  BarChart3,
  Coins,
  Home,
  LayoutDashboard,
  PieChart,
  PiggyBank,
  PlusCircle,
  Receipt,
  Settings,
  ShoppingBasket,
  Utensils
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { BrowserRouter, HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  computeMarketListTotals,
  computeMonthlySummary,
  computeWeeklyBudgetSummary,
  formatBudgetVariance
} from './domain/householdLedger';
import { ChopMoneySnapshot, chopMoneyService } from './services/chopMoneyService';
import { spendingCoachService } from './services/spendingCoachService';
import { ChopMoneyRole, ExpenseCategoryId } from './types';

const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter;

function ChopMoneyWorkspace() {
  const [role, setRole] = useState<ChopMoneyRole>('household_owner');
  const [snap, setSnap] = useState<ChopMoneySnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [insight, setInsight] = useState('');

  const [weeklyGhs, setWeeklyGhs] = useState('1200');
  const [foodCapGhs, setFoodCapGhs] = useState('750');

  const [expCat, setExpCat] = useState<ExpenseCategoryId>('food');
  const [expDesc, setExpDesc] = useState('');
  const [expGhs, setExpGhs] = useState('');
  const [expDate, setExpDate] = useState(todayAccraDate());

  const [mktItem, setMktItem] = useState('');
  const [mktQty, setMktQty] = useState('1 bundle');
  const [mktGhs, setMktGhs] = useState('');

  const [incName, setIncName] = useState('');
  const [incSource, setIncSource] = useState('Weekly Chop-Money Contribution');
  const [incGhs, setIncGhs] = useState('');

  const [savTopUpGhs, setSavTopUpGhs] = useState('50');

  const reload = useCallback(async (r?: ChopMoneyRole) => {
    setLoading(true);
    try {
      const data = await chopMoneyService.loadSnapshot(r);
      setSnap(data);
      setWeeklyGhs(String(data.budget.weeklyLimitPesewas / 100));
      setFoodCapGhs(String(data.budget.foodCapPesewas / 100));
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Unable to load ChopMoney.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload(role);
  }, [reload, role]);

  if (loading || !snap) return <LoadingState message="Loading private household budget ledger…" />;

  const isOwner = snap.currentUser.role === 'household_owner';
  const isPlatAdmin = snap.currentUser.role === 'platform_admin';
  const summary = computeWeeklyBudgetSummary(snap.budget, snap.expenses, 4);
  const monthly = computeMonthlySummary('2026-12', snap.incomes, snap.expenses, snap.savingsGoals);
  const marketTotals = computeMarketListTotals(snap.marketList);

  const navItems: NavItem[] = [
    { to: '/dashboard', label: 'Household Dashboard', shortLabel: 'Home', icon: <LayoutDashboard size={18} />, primaryMobile: true },
    { to: '/add-expense', label: 'Add Expense', shortLabel: 'Spend', icon: <PlusCircle size={18} />, primaryMobile: true },
    { to: '/food-spending', label: 'Food Spending', shortLabel: 'Food', icon: <Utensils size={18} />, primaryMobile: true },
    { to: '/market-list', label: 'Market List', shortLabel: 'Market', icon: <ShoppingBasket size={18} />, primaryMobile: true },
    { to: '/', label: 'Onboarding', icon: <Home size={18} /> },
    { to: '/weekly-budget', label: 'Weekly Budget', icon: <PieChart size={18} /> },
    { to: '/bills', label: 'Bills (ECG/Gas)', icon: <Receipt size={18} /> },
    { to: '/contributions', label: 'Family Contributions', icon: <Coins size={18} /> },
    { to: '/savings', label: 'Savings Goals', icon: <PiggyBank size={18} /> },
    { to: '/monthly-report', label: 'Monthly Report', icon: <BarChart3 size={18} /> },
    { to: '/settings', label: 'Settings & Permissions', icon: <Settings size={18} /> }
  ];

  async function handleAddExpense(e: FormEvent) {
    e.preventDefault();
    if (!snap || busy) return;
    const pesewas = tryParseGHSToPesewas(expGhs);
    if (pesewas === null || pesewas <= 0 || !expDesc.trim()) {
      setFeedback({ type: 'error', text: 'Enter description and positive GHS amount.' });
      return;
    }
    const cat = snap.systemCategories.find((c) => c.id === expCat);
    setBusy(true);
    try {
      await chopMoneyService.addExpense({
        householdId: snap.household.id,
        categoryId: expCat,
        categoryLabel: cat?.name ?? expCat,
        description: expDesc,
        amountPesewas: pesewas,
        spentDate: expDate,
        recordedByUid: snap.currentUser.uid
      });
      setExpDesc('');
      setExpGhs('');
      await reload();
      setFeedback({ type: 'success', text: `Recorded ${formatGHS(pesewas)} expense.` });
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Failed to save expense.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell
      appName="ChopMoney"
      appShortMark="₵M"
      subtitle="Ghana Household Food, Market, Transport & Weekly Budget Tracker"
      roleLabel={snap.currentUser.displayName}
      dataModeLabel={snap.dataMode === 'firebase' ? 'Firebase Spark' : 'Local Demo Data'}
      bannerNotice="Household finances are strictly isolated. Members only see modules enabled by the household owner."
      navItems={navItems}
      isAdmin={isOwner || isPlatAdmin}
      headerActions={
        <select
          aria-label="Switch demo role"
          className="gh-input"
          style={{ minHeight: '44px', width: 'auto', padding: '0.3rem 0.5rem' }}
          value={role}
          onChange={(e) => {
            setFeedback(null);
            setRole(e.target.value as ChopMoneyRole);
          }}
        >
          <option value="household_owner">Household Owner (Ama)</option>
          <option value="household_member">Household Member (Kojo)</option>
          <option value="platform_admin">Platform Admin (Categories Only)</option>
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
              <PageHeader title="Onboarding & Household Privacy" description={snap.household.name} />
              <div className="gh-card">
                <p><strong>Weekly Chop-Money Cap:</strong> {formatGHS(snap.budget.weeklyLimitPesewas)}</p>
                <p><strong>Your Visibility:</strong> {isPlatAdmin ? 'System Categories & Support ONLY (Private household ledgers hidden)' : snap.membership?.memberRole === 'owner' ? 'Full Household Owner Access' : 'Scoped Member (Owner-controlled)'}</p>
              </div>
            </section>
          }
        />

        <Route
          path="/dashboard"
          element={
            isPlatAdmin ? (
              <div className="gh-alert gh-alert-warning">Platform Administrators cannot inspect private household finances. Open Settings for category governance.</div>
            ) : (
              <section>
                <PageHeader title="Household Dashboard" description={formatBudgetVariance(summary)} />
                <div className="gh-grid gh-grid-3" style={{ marginBottom: '1rem' }}>
                  <StatCard label="Weekly Budget" value={formatGHS(summary.weeklyLimitPesewas)} />
                  <StatCard label="Remaining" value={formatGHS(summary.remainingPesewas)} tone={summary.isOverBudget ? 'danger' : 'positive'} />
                  <StatCard label="Avg Daily Spend" value={formatGHS(summary.averageDailySpendPesewas)} hint="Deterministic 4-day run rate" />
                </div>
                <div className="gh-card" style={{ marginBottom: '1rem' }}>
                  <button
                    type="button"
                    className="gh-btn gh-btn-secondary"
                    onClick={async () => setInsight(await spendingCoachService.explainSpendingPattern(snap.household.name, summary))}
                  >
                    Explain Pattern (Deterministic / AI Off by Default)
                  </button>
                  {insight && <p style={{ marginBottom: 0 }}>{insight}</p>}
                </div>
                <div className="gh-card">
                  <h3 style={{ marginTop: 0 }}>Recent Expenses</h3>
                  {snap.expenses.map((ex) => (
                    <p key={ex.id} style={{ fontSize: '0.9rem', margin: '0.35rem 0' }}>
                      {ex.spentDate} • <strong>{ex.categoryLabel}</strong>: {ex.description} — <strong>{formatGHS(ex.amountPesewas)}</strong>
                    </p>
                  ))}
                </div>
              </section>
            )
          }
        />

        <Route
          path="/weekly-budget"
          element={
            <section>
              <PageHeader title="Weekly Budget Setup" description="Integer pesewas enforced in UI & rules." />
              {!isOwner ? (
                <div className="gh-alert gh-alert-warning">Only the household owner can adjust the weekly budget cap.</div>
              ) : (
                <form
                  className="gh-card"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const w = tryParseGHSToPesewas(weeklyGhs);
                    const f = tryParseGHSToPesewas(foodCapGhs);
                    if (w === null || f === null || w <= 0) {
                      setFeedback({ type: 'error', text: 'Enter valid GHS limits.' });
                      return;
                    }
                    try {
                      await chopMoneyService.updateWeeklyBudget(w, f, snap.currentUser.uid);
                      await reload();
                      setFeedback({ type: 'success', text: 'Weekly budget updated.' });
                    } catch (err) {
                      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Update failed.' });
                    }
                  }}
                >
                  <div className="gh-grid gh-grid-2">
                    <div>
                      <label className="gh-label" htmlFor="wb-total">Weekly Household Budget (GHS)</label>
                      <input id="wb-total" className="gh-input" value={weeklyGhs} onChange={(e) => setWeeklyGhs(e.target.value)} required />
                    </div>
                    <div>
                      <label className="gh-label" htmlFor="wb-food">Food & Market Cap (GHS)</label>
                      <input id="wb-food" className="gh-input" value={foodCapGhs} onChange={(e) => setFoodCapGhs(e.target.value)} required />
                    </div>
                  </div>
                  <button type="submit" className="gh-btn gh-btn-primary" style={{ marginTop: '0.75rem' }}>Save Budget</button>
                </form>
              )}
            </section>
          }
        />

        <Route
          path="/add-expense"
          element={
            isPlatAdmin ? (
              <div className="gh-alert gh-alert-warning">Platform admins do not log household expenses.</div>
            ) : (
              <section>
                <PageHeader title="Add Expense" description="Fast Ghana cedi entry for market, transport, bills and food." />
                <form className="gh-card" onSubmit={(e) => void handleAddExpense(e)}>
                  <div className="gh-grid gh-grid-2">
                    <div>
                      <label className="gh-label" htmlFor="ex-cat">Category</label>
                      <select id="ex-cat" className="gh-input" value={expCat} onChange={(e) => setExpCat(e.target.value as ExpenseCategoryId)}>
                        {snap.systemCategories.filter((c) => c.active).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="gh-label" htmlFor="ex-amt">Amount (GHS)</label>
                      <input id="ex-amt" className="gh-input" value={expGhs} onChange={(e) => setExpGhs(e.target.value)} placeholder="e.g. 65.50" required />
                    </div>
                    <div>
                      <label className="gh-label" htmlFor="ex-desc">Description</label>
                      <input id="ex-desc" className="gh-input" value={expDesc} onChange={(e) => setExpDesc(e.target.value)} placeholder="e.g. Plantain & groundnut paste" required />
                    </div>
                    <div>
                      <label className="gh-label" htmlFor="ex-date">Date (Africa/Accra)</label>
                      <input id="ex-date" type="date" className="gh-input" value={expDate} onChange={(e) => setExpDate(e.target.value)} required />
                    </div>
                  </div>
                  <button type="submit" className="gh-btn gh-btn-primary" style={{ marginTop: '0.75rem' }} disabled={busy}>Record Expense</button>
                </form>
              </section>
            )
          }
        />

        <Route
          path="/food-spending"
          element={
            <section>
              <PageHeader title="Food Spending" description={`Food spent: ${formatGHS(summary.foodSpentPesewas)} / ${formatGHS(summary.foodCapPesewas)}`} />
              {snap.expenses.filter((e) => e.categoryId === 'food').map((e) => (
                <div key={e.id} className="gh-card" style={{ marginBottom: '0.5rem' }}>
                  <strong>{e.description}</strong> — {formatGHS(e.amountPesewas)} ({e.spentDate})
                </div>
              ))}
            </section>
          }
        />

        <Route
          path="/market-list"
          element={
            <section>
              <PageHeader title="Market List" description={`Estimated remaining basket: ${formatGHS(marketTotals.estimatedRemainingPesewas)}`} />
              <form
                className="gh-card"
                style={{ marginBottom: '1rem' }}
                onSubmit={async (e) => {
                  e.preventDefault();
                  const p = tryParseGHSToPesewas(mktGhs);
                  if (!mktItem.trim() || p === null || p <= 0) {
                    setFeedback({ type: 'error', text: 'Enter item and valid GHS estimate.' });
                    return;
                  }
                  await chopMoneyService.addMarketItem(snap.household.id, mktItem, mktQty, p);
                  setMktItem('');
                  setMktGhs('');
                  await reload();
                }}
              >
                <div className="gh-grid gh-grid-3">
                  <input aria-label="Item name" className="gh-input" value={mktItem} onChange={(e) => setMktItem(e.target.value)} placeholder="e.g. Koobi & palm oil" required />
                  <input aria-label="Quantity" className="gh-input" value={mktQty} onChange={(e) => setMktQty(e.target.value)} required />
                  <input aria-label="Est GHS" className="gh-input" value={mktGhs} onChange={(e) => setMktGhs(e.target.value)} placeholder="GHS e.g. 55" required />
                </div>
                <button type="submit" className="gh-btn gh-btn-primary" style={{ marginTop: '0.6rem' }}>Add to Market List</button>
              </form>
              {snap.marketList.map((m) => (
                <div key={m.id} className="gh-card" style={{ marginBottom: '0.5rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                  <span style={{ textDecoration: m.purchased ? 'line-through' : 'none' }}>
                    {m.itemName} ({m.quantityLabel}) — {formatGHS(m.estimatedPesewas)}
                  </span>
                  <button type="button" className="gh-btn gh-btn-secondary" onClick={async () => { await chopMoneyService.toggleMarketItem(m.id); await reload(); }}>
                    {m.purchased ? 'Mark Needed' : 'Mark Bought'}
                  </button>
                </div>
              ))}
            </section>
          }
        />

        <Route
          path="/bills"
          element={
            snap.bills.length === 0 && !isOwner ? (
              <EmptyState title="Bills restricted by household owner" description="Ask the household owner to enable Bills visibility for your member account." />
            ) : (
              <section>
                <PageHeader title="Household Bills (ECG, GWCL, LPG)" description="Track upcoming utilities alongside chop money." />
                {snap.bills.map((b) => (
                  <div key={b.id} className="gh-card" style={{ marginBottom: '0.6rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                    <span><strong>{b.providerLabel}</strong> — {formatGHS(b.amountPesewas)} (due {b.dueDate}) • {b.paid ? 'PAID' : 'UNPAID'}</span>
                    {isOwner && (
                      <button type="button" className="gh-btn gh-btn-secondary" onClick={async () => { await chopMoneyService.toggleBillPaid(b.id); await reload(); }}>
                        {b.paid ? 'Mark Unpaid' : 'Mark Paid'}
                      </button>
                    )}
                  </div>
                ))}
              </section>
            )
          }
        />

        <Route
          path="/contributions"
          element={
            !isOwner && !snap.membership?.canViewIncomeAndSavings ? (
              <EmptyState title="Income & Contributions Hidden" description="Household members only see family contributions if the owner enables it." />
            ) : (
              <section>
                <PageHeader title="Family Contributions & Income" description="Inflows available for household expenses & bills." />
                {isOwner && (
                  <form
                    className="gh-card"
                    style={{ marginBottom: '1rem' }}
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const p = tryParseGHSToPesewas(incGhs);
                      if (!incName.trim() || p === null || p <= 0) {
                        setFeedback({ type: 'error', text: 'Enter contributor name and positive GHS amount.' });
                        return;
                      }
                      await chopMoneyService.addIncome(snap.household.id, incName, incSource, p, snap.currentUser.uid);
                      setIncName('');
                      setIncGhs('');
                      await reload();
                    }}
                  >
                    <div className="gh-grid gh-grid-3">
                      <input aria-label="Contributor" className="gh-input" value={incName} onChange={(e) => setIncName(e.target.value)} placeholder="Contributor name" required />
                      <input aria-label="Source" className="gh-input" value={incSource} onChange={(e) => setIncSource(e.target.value)} required />
                      <input aria-label="Amount GHS" className="gh-input" value={incGhs} onChange={(e) => setIncGhs(e.target.value)} placeholder="GHS e.g. 500" required />
                    </div>
                    <button type="submit" className="gh-btn gh-btn-primary" style={{ marginTop: '0.6rem' }}>Record Contribution</button>
                  </form>
                )}
                {snap.incomes.map((i) => (
                  <div key={i.id} className="gh-card" style={{ marginBottom: '0.5rem' }}>
                    <strong>{i.contributorName}</strong> — {i.sourceLabel}: <strong>{formatGHS(i.amountPesewas)}</strong> ({i.receivedDate})
                  </div>
                ))}
              </section>
            )
          }
        />

        <Route
          path="/savings"
          element={
            !isOwner && !snap.membership?.canViewIncomeAndSavings ? (
              <EmptyState title="Savings Goals Hidden" description="Owner permission required to inspect household savings reserves." />
            ) : (
              <section>
                <PageHeader title="Household Savings Goals" description="School fees, rent reserve & emergency health pots." />
                {snap.savingsGoals.map((g) => (
                  <div key={g.id} className="gh-card">
                    <strong>{g.title}</strong>
                    <p>{formatGHS(g.savedPesewas)} saved of {formatGHS(g.targetPesewas)} target</p>
                    {isOwner && (
                      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <input aria-label="Top-up GHS" className="gh-input" style={{ width: '130px' }} value={savTopUpGhs} onChange={(e) => setSavTopUpGhs(e.target.value)} />
                        <button
                          type="button"
                          className="gh-btn gh-btn-primary"
                          onClick={async () => {
                            const p = tryParseGHSToPesewas(savTopUpGhs);
                            if (p && p > 0) {
                              await chopMoneyService.topUpSavings(g.id, p);
                              await reload();
                            }
                          }}
                        >
                          Add Savings
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </section>
            )
          }
        />

        <Route
          path="/monthly-report"
          element={
            <section>
              <PageHeader title="Monthly Summary & Category Breakdown" description="2026-12 — Deterministic integer-pesewa cashflow" />
              <div className="gh-grid gh-grid-3" style={{ marginBottom: '1rem' }}>
                <StatCard label="Monthly Expenses" value={formatGHS(monthly.totalExpensePesewas)} />
                <StatCard label="Visible Contributions" value={formatGHS(monthly.totalIncomePesewas)} />
                <StatCard label="Monthly Net" value={formatGHS(monthly.netCashflowPesewas)} tone="positive" />
              </div>
              <div className="gh-card">
                {monthly.categoryBreakdown.map((c) => (
                  <div key={c.categoryId} style={{ marginBottom: '0.6rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <strong>{c.categoryId}</strong>
                      <span>{formatGHS(c.totalPesewas)} ({c.sharePercent}%)</span>
                    </div>
                    <div style={{ height: '10px', background: '#e5e7eb', borderRadius: '999px' }}>
                      <div style={{ width: `${c.sharePercent}%`, height: '100%', background: '#15803d', borderRadius: '999px' }} />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          }
        />

        <Route
          path="/settings"
          element={
            <section>
              <PageHeader title="Settings, Permissions & Categories" description="Owner permission matrix & platform admin category governance." />
              {isOwner && (
                <div className="gh-card" style={{ marginBottom: '1rem' }}>
                  <h3 style={{ marginTop: 0 }}>Owner-Controlled Member Visibility</h3>
                  {snap.allMembers
                    .filter((m) => m.memberRole !== 'owner')
                    .map((m) => (
                      <div key={m.id} style={{ borderTop: '1px solid #e5e7eb', paddingTop: '0.6rem' }}>
                        <strong>{m.displayName}</strong>
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.4rem' }}>
                          <button type="button" className="gh-btn gh-btn-secondary" onClick={async () => { await chopMoneyService.updateMemberPermission(m.id, { canViewBills: !m.canViewBills }, snap.currentUser.uid); await reload(); }}>
                            Bills: {m.canViewBills ? 'ALLOWED' : 'HIDDEN'}
                          </button>
                          <button type="button" className="gh-btn gh-btn-secondary" onClick={async () => { await chopMoneyService.updateMemberPermission(m.id, { canViewIncomeAndSavings: !m.canViewIncomeAndSavings }, snap.currentUser.uid); await reload(); }}>
                            Income & Savings: {m.canViewIncomeAndSavings ? 'ALLOWED' : 'HIDDEN'}
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
              {isPlatAdmin && (
                <div className="gh-card">
                  <h3 style={{ marginTop: 0 }}>Non-Private System Categories (Platform Admin)</h3>
                  {snap.systemCategories.map((c) => (
                    <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.4rem 0' }}>
                      <span>{c.name} ({c.active ? 'active' : 'inactive'})</span>
                      <button type="button" className="gh-btn gh-btn-secondary" onClick={async () => { await chopMoneyService.toggleSystemCategory(c.id, snap.currentUser.uid); await reload(); }}>
                        {c.active ? 'Disable' : 'Enable'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          }
        />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  return (
    <Router>
      <ChopMoneyWorkspace />
    </Router>
  );
}
