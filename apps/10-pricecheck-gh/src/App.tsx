import {
  AppShell,
  ConfirmDialog,
  EmptyState,
  LoadingState,
  NavItem,
  PageHeader,
  StatCard,
  formatAccraDateTime,
  formatGHS,
  todayAccraDate
} from '@ghana-apps/core';
import {
  BarChart3,
  Flag,
  History,
  List,
  Package,
  PlusCircle,
  Search,
  ShieldCheck,
  ShoppingCart,
  Store
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { BrowserRouter, HashRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { calculateShoppingBasketEstimate, safeParseGHS } from './domain/priceStatsEngine';
import { priceQueryAiService } from './services/priceQueryAiService';
import { PriceCheckSnapshot, priceService } from './services/priceService';
import {
  FreshnessLevel,
  PriceCheckRole,
  ShoppingListEntry,
  SuspiciousPriceReport,
  VariantPriceSummary
} from './types';

const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter;

const SHOPPING_KEY = 'pricecheck_gh_shopping_list_v1';

function Pill({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'success' | 'warning' | 'danger' }) {
  const cls: Record<string, string> = {
    neutral: 'gh-badge',
    success: 'gh-badge gh-badge-green',
    warning: 'gh-badge gh-badge-amber',
    danger: 'gh-badge gh-badge-red'
  };
  return <span className={cls[tone]}>{label}</span>;
}

const FRESHNESS_TONE: Record<FreshnessLevel, 'success' | 'warning' | 'danger' | 'neutral'> = {
  fresh: 'success',
  aging: 'warning',
  stale: 'danger',
  no_data: 'neutral'
};

/** ADR-002: every price display shows median, sample size, and date range. Never a single unexplained price. */
function PriceSummaryBadge({ summary }: { summary?: VariantPriceSummary }) {
  if (!summary || summary.medianPesewas === null) {
    return <p className="gh-hint">No submissions yet (n = 0). Be the first to submit a dated price.</p>;
  }
  const single = summary.totalSampleSize === 1;
  return (
    <div style={{ display: 'grid', gap: '0.35rem' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', flexWrap: 'wrap' }}>
        <span style={{ fontSize: '1.25rem', fontWeight: 800, color: '#b45309' }}>
          {single ? '' : 'Median '}
          {formatGHS(summary.medianPesewas)}
        </span>
        <Pill label={`n = ${summary.cleanSampleSize}`} />
        <Pill label={summary.freshness.replace('_', ' ')} tone={FRESHNESS_TONE[summary.freshness]} />
        {single && <Pill label="Single submission — unconfirmed" tone="warning" />}
        {summary.outlierCount > 0 && <Pill label={`${summary.outlierCount} outlier(s) flagged`} tone="danger" />}
      </div>
      <span className="gh-hint">
        Range {formatGHS(summary.lowestPesewas!)} – {formatGHS(summary.highestPesewas!)} • Observed{' '}
        {summary.earliestDate === summary.latestDate
          ? summary.latestDate
          : `${summary.earliestDate} to ${summary.latestDate}`}
      </span>
      <span className="gh-hint" style={{ fontStyle: 'italic' }}>
        {summary.contextBanner}
      </span>
    </div>
  );
}

function loadShoppingList(): ShoppingListEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    return JSON.parse(window.localStorage.getItem(SHOPPING_KEY) || '[]') as ShoppingListEntry[];
  } catch {
    return [];
  }
}

function PriceCheckWorkspace() {
  const navigate = useNavigate();
  const [role, setRole] = useState<PriceCheckRole>('contributor');
  const [snap, setSnap] = useState<PriceCheckSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [selectedProductId, setSelectedProductId] = useState('prod-perfumed-rice');
  const [selectedVariantId, setSelectedVariantId] = useState('var-rice-5kg');
  const [locationFilter, setLocationFilter] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL');

  const [subVariant, setSubVariant] = useState('var-rice-5kg');
  const [subLocation, setSubLocation] = useState('loc-makola');
  const [subPrice, setSubPrice] = useState('');
  const [subDate, setSubDate] = useState(todayAccraDate());

  const [reportPriceId, setReportPriceId] = useState('');
  const [reportReason, setReportReason] = useState<SuspiciousPriceReport['reason']>('typo_extreme');
  const [reportDetails, setReportDetails] = useState('');

  const [shopping, setShopping] = useState<ShoppingListEntry[]>(loadShoppingList);
  const [shopVariant, setShopVariant] = useState('var-oil-1l');
  const [shopQty, setShopQty] = useState('1');

  const [aiQuestion, setAiQuestion] = useState('How much is 5kg perfumed rice?');
  const [aiAnswer, setAiAnswer] = useState('');

  const [mergeFrom, setMergeFrom] = useState('');
  const [mergeInto, setMergeInto] = useState('');
  const [pendingArchive, setPendingArchive] = useState<SuspiciousPriceReport | null>(null);

  const reload = useCallback(async (r?: PriceCheckRole) => {
    setLoading(true);
    try {
      setSnap(await priceService.loadSnapshot(r));
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Failed to load prices.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload(role);
  }, [reload, role]);

  useEffect(() => {
    window.localStorage.setItem(SHOPPING_KEY, JSON.stringify(shopping));
  }, [shopping]);

  const isStaff = snap?.currentUser.role === 'moderator' || snap?.currentUser.role === 'administrator';

  const filteredVariants = useMemo(() => {
    if (!snap) return [];
    const q = searchTerm.trim().toLowerCase();
    return snap.variants.filter((v) => {
      const product = snap.products.find((p) => p.id === v.productId);
      if (!product || product.status !== 'active' || v.status !== 'active') return false;
      if (categoryFilter !== 'ALL' && product.category !== categoryFilter) return false;
      if (!q) return true;
      return `${v.productName} ${v.variantLabel} ${product.brand} ${product.category}`.toLowerCase().includes(q);
    });
  }, [snap, searchTerm, categoryFilter]);

  const selectedVariant = snap?.variants.find((v) => v.id === selectedVariantId);
  const selectedSummary = snap?.summaries[selectedVariantId];

  const filteredLedger = useMemo(() => {
    if (!selectedSummary) return [];
    return selectedSummary.annotatedObservations.filter(
      (o) =>
        (locationFilter === 'ALL' || o.locationId === locationFilter) &&
        (sourceFilter === 'ALL' || o.sourceType === sourceFilter)
    );
  }, [selectedSummary, locationFilter, sourceFilter]);

  const basket = useMemo(
    () => (snap ? calculateShoppingBasketEstimate(shopping, snap.summaries) : null),
    [snap, shopping]
  );

  function openVariant(variantId: string) {
    setSelectedVariantId(variantId);
    const v = snap?.variants.find((x) => x.id === variantId);
    if (v) setSelectedProductId(v.productId);
    navigate('/variant');
  }

  async function handleSubmitPrice(e: FormEvent) {
    e.preventDefault();
    if (!snap || busy) return;
    const variant = snap.variants.find((v) => v.id === subVariant);
    const location = snap.locations.find((l) => l.id === subLocation);
    const pesewas = safeParseGHS(subPrice);
    if (!variant || !location) {
      setFeedback({ type: 'error', text: 'Select an exact product variant and market location.' });
      return;
    }
    if (pesewas === null || pesewas <= 0) {
      setFeedback({ type: 'error', text: 'Enter a valid positive GHS price (e.g. 128.50).' });
      return;
    }
    const merchant = snap.merchants.find((m) => m.ownerUid === snap.currentUser.uid);
    const shop = merchant ? snap.shops.find((s) => s.merchantId === merchant.id) : undefined;
    setBusy(true);
    try {
      const obs = await priceService.submitPrice({
        user: snap.currentUser,
        variant,
        location,
        pricePesewas: pesewas,
        observedDate: subDate,
        merchant,
        shopId: shop?.id
      });
      setSubPrice('');
      await reload();
      setFeedback({
        type: 'success',
        text: `Recorded ${formatGHS(obs.pricePesewas)} for ${variant.productName} (${variant.variantLabel}) at ${location.name} as ${obs.sourceType.replace(/_/g, ' ')}.`
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Submission failed.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleReport(e: FormEvent) {
    e.preventDefault();
    if (!snap || busy) return;
    const price = snap.prices.find((p) => p.id === reportPriceId);
    if (!price) {
      setFeedback({ type: 'error', text: 'Choose the price observation you want to report.' });
      return;
    }
    if (snap.currentUser.role === 'public_user') {
      setFeedback({ type: 'error', text: 'Sign in as a contributor to report a price.' });
      return;
    }
    if (reportDetails.trim().length < 5) {
      setFeedback({ type: 'error', text: 'Describe the problem (at least 5 characters).' });
      return;
    }
    setBusy(true);
    try {
      await priceService.reportPrice({ reporterUid: snap.currentUser.uid, price, reason: reportReason, details: reportDetails });
      setReportDetails('');
      await reload();
      setFeedback({ type: 'success', text: 'Report sent to a human moderator. The price stays visible until reviewed.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Report failed.' });
    } finally {
      setBusy(false);
    }
  }

  function addToShopping(e: FormEvent) {
    e.preventDefault();
    const qty = Number.parseInt(shopQty, 10);
    if (!Number.isInteger(qty) || qty <= 0 || qty > 999) {
      setFeedback({ type: 'error', text: 'Quantity must be a whole number between 1 and 999.' });
      return;
    }
    setShopping((prev) => {
      const existing = prev.find((x) => x.variantId === shopVariant);
      if (existing) return prev.map((x) => (x.variantId === shopVariant ? { ...x, quantity: qty } : x));
      return [...prev, { variantId: shopVariant, quantity: qty }];
    });
    setFeedback({ type: 'success', text: 'Shopping list updated.' });
  }

  const navItems: NavItem[] = [
    { to: '/', label: 'Product Search', shortLabel: 'Search', icon: <Search size={18} />, primaryMobile: true },
    { to: '/variant', label: 'Variant Stats', shortLabel: 'Stats', icon: <BarChart3 size={18} />, primaryMobile: true },
    { to: '/submit-price', label: 'Submit Price', shortLabel: 'Submit', icon: <PlusCircle size={18} />, primaryMobile: true },
    { to: '/shopping-list', label: 'Shopping List', shortLabel: 'List', icon: <ShoppingCart size={18} />, primaryMobile: true },
    { to: '/product-details', label: 'Product Details', icon: <Package size={18} /> },
    { to: '/price-list', label: 'Price List', icon: <List size={18} /> },
    { to: '/price-history', label: 'Price History', icon: <History size={18} /> },
    { to: '/merchant-profile', label: 'Merchant Profiles', icon: <Store size={18} /> },
    { to: '/report-price', label: 'Report Suspicious Price', icon: <Flag size={18} /> },
    { to: '/admin', label: 'Admin Moderation', icon: <ShieldCheck size={18} />, adminOnly: true }
  ];

  if (loading || !snap) return <LoadingState message="Loading Ghana market price observations..." />;

  const selectedProduct = snap.products.find((p) => p.id === selectedProductId);
  const productVariants = snap.variants.filter((v) => v.productId === selectedProductId);
  const variantLabel = (id: string) => {
    const v = snap.variants.find((x) => x.id === id);
    return v ? `${v.productName} — ${v.variantLabel}` : id;
  };

  return (
    <AppShell
      appName="PriceCheck GH"
      appShortMark="PC"
      subtitle="Transparent medians, sample sizes & dates — never a single unexplained price"
      roleLabel={snap.currentUser.displayName}
      dataModeLabel={snap.dataMode === 'firebase' ? 'Firebase Spark' : 'Local Demo Data'}
      bannerNotice="Every price shows median, sample size (n) and observed date range. Outliers are flagged, not hidden."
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
            setRole(e.target.value as PriceCheckRole);
          }}
        >
          <option value="public_user">Public user</option>
          <option value="contributor">Contributor</option>
          <option value="merchant">Merchant</option>
          <option value="moderator">Moderator</option>
          <option value="administrator">Administrator</option>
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
              <PageHeader title="Product Search" description="Search exact Ghana staples and building materials by variant." />
              <div className="gh-grid gh-grid-3" style={{ marginBottom: '1rem' }}>
                <StatCard label="Tracked variants" value={String(snap.variants.length)} />
                <StatCard label="Price observations" value={String(snap.prices.length)} hint="Active + flagged" />
                <StatCard label="Market locations" value={String(snap.locations.filter((l) => l.active).length)} />
              </div>
              <div className="gh-card" style={{ marginBottom: '1rem' }}>
                <div className="gh-grid gh-grid-2">
                  <div>
                    <label className="gh-label" htmlFor="pc-search">Product, brand or pack size</label>
                    <input id="pc-search" className="gh-input" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="e.g. rice, Frytol, cement" />
                  </div>
                  <div>
                    <label className="gh-label" htmlFor="pc-cat">Category</label>
                    <select id="pc-cat" className="gh-input" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                      <option value="ALL">All categories</option>
                      {Array.from(new Set(snap.products.map((p) => p.category))).map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
              {filteredVariants.length === 0 ? (
                <EmptyState title="No matching variants" description="Try a broader search or another category." />
              ) : (
                <div style={{ display: 'grid', gap: '0.75rem' }}>
                  {filteredVariants.map((v) => (
                    <article key={v.id} className="gh-card">
                      <h3 style={{ margin: '0 0 0.25rem' }}>{v.productName}</h3>
                      <p className="gh-hint" style={{ margin: '0 0 0.5rem' }}>{v.variantLabel} • {v.barcodeOrCode}</p>
                      <PriceSummaryBadge summary={snap.summaries[v.id]} />
                      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.75rem' }}>
                        <button type="button" className="gh-btn gh-btn-primary" onClick={() => openVariant(v.id)}>View statistics</button>
                        <button type="button" className="gh-btn gh-btn-secondary" onClick={() => { setSubVariant(v.id); navigate('/submit-price'); }}>Submit price</button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
              <div className="gh-card" style={{ marginTop: '1rem' }}>
                <h3 style={{ marginTop: 0 }}>Ask a price question</h3>
                <p className="gh-hint">
                  {priceQueryAiService.isAiEnabled ? 'Mock AI preview (grounded).' : 'AI is off — answers come from calculated data only.'} Never invents a price.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void priceQueryAiService.answerPriceQuestion(aiQuestion, snap.variants, snap.summaries).then(setAiAnswer);
                  }}
                  style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}
                >
                  <input aria-label="Price question" className="gh-input" style={{ flex: '1 1 220px' }} value={aiQuestion} onChange={(e) => setAiQuestion(e.target.value)} />
                  <button type="submit" className="gh-btn gh-btn-primary">Ask</button>
                </form>
                {aiAnswer && <p style={{ marginBottom: 0 }}>{aiAnswer}</p>}
              </div>
            </section>
          }
        />

        <Route
          path="/product-details"
          element={
            <section>
              <PageHeader title="Product Details" description="Compare all pack-size variants of a product." />
              <div className="gh-card" style={{ marginBottom: '1rem' }}>
                <label className="gh-label" htmlFor="pc-prod">Product</label>
                <select id="pc-prod" className="gh-input" value={selectedProductId} onChange={(e) => setSelectedProductId(e.target.value)}>
                  {snap.products.filter((p) => p.status === 'active').map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.brand})</option>
                  ))}
                </select>
              </div>
              {selectedProduct && (
                <div className="gh-card" style={{ marginBottom: '1rem' }}>
                  <h3 style={{ marginTop: 0 }}>{selectedProduct.name}</h3>
                  <p className="gh-hint">{selectedProduct.brand} • {selectedProduct.category}</p>
                </div>
              )}
              {productVariants.length === 0 ? (
                <EmptyState title="No variants" description="This product has no active pack sizes yet." />
              ) : (
                productVariants.map((v) => (
                  <div key={v.id} className="gh-card" style={{ marginBottom: '0.75rem' }}>
                    <strong>{v.variantLabel}</strong> <span className="gh-hint">({v.unitSize})</span>
                    <div style={{ marginTop: '0.5rem' }}><PriceSummaryBadge summary={snap.summaries[v.id]} /></div>
                    <button type="button" className="gh-btn gh-btn-secondary" style={{ marginTop: '0.5rem' }} onClick={() => openVariant(v.id)}>Open variant</button>
                  </div>
                ))
              )}
            </section>
          }
        />

        <Route
          path="/variant"
          element={
            <section>
              <PageHeader title="Variant Statistics" description={selectedVariant ? `${selectedVariant.productName} — ${selectedVariant.variantLabel}` : 'Choose a variant'} />
              <div className="gh-card" style={{ marginBottom: '1rem' }}>
                <label className="gh-label" htmlFor="pc-var">Exact variant</label>
                <select id="pc-var" className="gh-input" value={selectedVariantId} onChange={(e) => setSelectedVariantId(e.target.value)}>
                  {snap.variants.map((v) => (
                    <option key={v.id} value={v.id}>{v.productName} — {v.variantLabel}</option>
                  ))}
                </select>
              </div>
              {!selectedSummary || selectedSummary.medianPesewas === null ? (
                <EmptyState title="No price data (n = 0)" description="Submit the first dated observation for this variant." />
              ) : (
                <>
                  <div className="gh-card" style={{ marginBottom: '1rem' }}>
                    <PriceSummaryBadge summary={selectedSummary} />
                  </div>
                  <div className="gh-grid gh-grid-3">
                    <StatCard label="Median" value={formatGHS(selectedSummary.medianPesewas)} hint={`n = ${selectedSummary.cleanSampleSize}`} tone="positive" />
                    <StatCard label="Average" value={formatGHS(selectedSummary.averagePesewas!)} hint="Outliers excluded" />
                    <StatCard label="Lowest" value={formatGHS(selectedSummary.lowestPesewas!)} />
                    <StatCard label="Highest" value={formatGHS(selectedSummary.highestPesewas!)} />
                    <StatCard label="Date range" value={selectedSummary.earliestDate === selectedSummary.latestDate ? selectedSummary.latestDate! : `${selectedSummary.earliestDate} → ${selectedSummary.latestDate}`} />
                    <StatCard label="Outliers flagged" value={String(selectedSummary.outlierCount)} tone={selectedSummary.outlierCount > 0 ? 'warning' : 'default'} hint="Shown in Price List" />
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '1rem' }}>
                    <button type="button" className="gh-btn gh-btn-secondary" onClick={() => navigate('/price-list')}>View all observations</button>
                    <button type="button" className="gh-btn gh-btn-secondary" onClick={() => navigate('/price-history')}>Price history</button>
                  </div>
                </>
              )}
            </section>
          }
        />

        <Route
          path="/price-list"
          element={
            <section>
              <PageHeader title="Price List" description={`Every observation for ${variantLabel(selectedVariantId)} — outliers flagged, never hidden.`} />
              <div className="gh-card gh-grid gh-grid-2" style={{ marginBottom: '1rem' }}>
                <div>
                  <label className="gh-label" htmlFor="pl-loc">Location</label>
                  <select id="pl-loc" className="gh-input" value={locationFilter} onChange={(e) => setLocationFilter(e.target.value)}>
                    <option value="ALL">All locations</option>
                    {snap.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="gh-label" htmlFor="pl-src">Source</label>
                  <select id="pl-src" className="gh-input" value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
                    <option value="ALL">All sources</option>
                    <option value="community">Community</option>
                    <option value="verified_merchant">Verified merchant</option>
                    <option value="unverified_merchant">Unverified merchant</option>
                  </select>
                </div>
              </div>
              {filteredLedger.length === 0 ? (
                <EmptyState title="No observations match" description="Clear the filters or submit a price." />
              ) : (
                filteredLedger.map((o) => (
                  <div key={o.id} className="gh-card" style={{ marginBottom: '0.6rem', borderLeft: o.isStatisticalOutlier ? '4px solid #dc2626' : undefined }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                      <strong>{formatGHS(o.pricePesewas)}</strong>
                      <span style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
                        <Pill label={o.sourceType.replace(/_/g, ' ')} tone={o.sourceType === 'verified_merchant' ? 'success' : 'neutral'} />
                        {o.isStatisticalOutlier && <Pill label="Outlier" tone="danger" />}
                      </span>
                    </div>
                    <p className="gh-hint" style={{ margin: '0.3rem 0' }}>{o.locationName} • observed {o.observedDate}</p>
                    {o.outlierReason && <p className="gh-hint" style={{ margin: 0, color: '#b91c1c' }}>{o.outlierReason}</p>}
                    <button type="button" className="gh-btn gh-btn-secondary" style={{ marginTop: '0.4rem' }} onClick={() => { setReportPriceId(o.id); navigate('/report-price'); }}>Report</button>
                  </div>
                ))
              )}
            </section>
          }
        />

        <Route
          path="/price-history"
          element={
            <section>
              <PageHeader title="Price History" description={`Chronological observations for ${variantLabel(selectedVariantId)} (Africa/Accra dates).`} />
              {!selectedSummary || selectedSummary.annotatedObservations.length === 0 ? (
                <EmptyState title="No history yet" description="Submissions will appear here by date." />
              ) : (
                <div className="gh-card" style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                    <thead>
                      <tr style={{ textAlign: 'left' }}>
                        <th scope="col">Date</th><th scope="col">Location</th><th scope="col">Price</th><th scope="col">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...selectedSummary.annotatedObservations]
                        .sort((a, b) => a.observedDate.localeCompare(b.observedDate))
                        .map((o) => (
                          <tr key={o.id} style={{ borderTop: '1px solid #e5e7eb' }}>
                            <td style={{ padding: '0.4rem 0' }}>{o.observedDate}</td>
                            <td>{o.locationName}</td>
                            <td>{formatGHS(o.pricePesewas)}</td>
                            <td>{o.isStatisticalOutlier ? 'Outlier' : 'Included'}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          }
        />

        <Route
          path="/submit-price"
          element={
            <section>
              <PageHeader title="Submit a Price" description="Record the exact pack size, market, date and amount you saw." />
              {snap.currentUser.role === 'public_user' ? (
                <div className="gh-alert gh-alert-warning">Public users can browse only. Switch to Contributor or Merchant to submit prices.</div>
              ) : (
                <form className="gh-card" onSubmit={(e) => void handleSubmitPrice(e)}>
                  <div className="gh-grid gh-grid-2">
                    <div>
                      <label className="gh-label" htmlFor="sp-var">Exact variant</label>
                      <select id="sp-var" className="gh-input" value={subVariant} onChange={(e) => setSubVariant(e.target.value)}>
                        {snap.variants.map((v) => <option key={v.id} value={v.id}>{v.productName} — {v.variantLabel}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="gh-label" htmlFor="sp-loc">Market / location</label>
                      <select id="sp-loc" className="gh-input" value={subLocation} onChange={(e) => setSubLocation(e.target.value)}>
                        {snap.locations.filter((l) => l.active).map((l) => <option key={l.id} value={l.id}>{l.name} ({l.city})</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="gh-label" htmlFor="sp-price">Price paid / shelf price (GHS)</label>
                      <input id="sp-price" className="gh-input" inputMode="decimal" value={subPrice} onChange={(e) => setSubPrice(e.target.value)} placeholder="e.g. 128.50" required />
                    </div>
                    <div>
                      <label className="gh-label" htmlFor="sp-date">Date observed</label>
                      <input id="sp-date" type="date" className="gh-input" max={todayAccraDate()} value={subDate} onChange={(e) => setSubDate(e.target.value)} required />
                    </div>
                  </div>
                  <p className="gh-hint">
                    Source will be recorded as{' '}
                    {snap.currentUser.role === 'merchant'
                      ? snap.merchants.find((m) => m.ownerUid === snap.currentUser.uid)?.verificationStatus === 'verified'
                        ? 'verified merchant'
                        : 'unverified merchant'
                      : 'community'}
                    .
                  </p>
                  <button type="submit" className="gh-btn gh-btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Submit price'}</button>
                </form>
              )}
            </section>
          }
        />

        <Route
          path="/merchant-profile"
          element={
            <section>
              <PageHeader title="Merchant Profiles" description="Shops and their dated shelf prices." />
              {snap.merchants.map((m) => {
                const shops = snap.shops.filter((s) => s.merchantId === m.id);
                const merchantPrices = snap.prices.filter((p) => p.merchantId === m.id);
                return (
                  <div key={m.id} className="gh-card" style={{ marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                      <strong>{m.businessName}</strong>
                      <Pill label={m.verificationStatus} tone={m.verificationStatus === 'verified' ? 'success' : m.verificationStatus === 'pending' ? 'warning' : 'danger'} />
                    </div>
                    <p className="gh-hint" style={{ margin: '0.3rem 0' }}>{m.city} • {shops.map((s) => `${s.shopName} (${s.landmark})`).join('; ') || 'No shop registered'}</p>
                    {merchantPrices.length === 0 ? (
                      <p className="gh-hint">No shelf prices posted yet.</p>
                    ) : (
                      <ul style={{ margin: 0, paddingLeft: '1.1rem', fontSize: '0.88rem' }}>
                        {merchantPrices.map((p) => (
                          <li key={p.id}>{variantLabel(p.variantId)}: {formatGHS(p.pricePesewas)} on {p.observedDate}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </section>
          }
        />

        <Route
          path="/shopping-list"
          element={
            <section>
              <PageHeader title="Shopping List Estimate" description="Basket totals from medians, with per-item sample sizes and dates." />
              <form className="gh-card" onSubmit={addToShopping} style={{ marginBottom: '1rem' }}>
                <div className="gh-grid gh-grid-2">
                  <div>
                    <label className="gh-label" htmlFor="sl-var">Item</label>
                    <select id="sl-var" className="gh-input" value={shopVariant} onChange={(e) => setShopVariant(e.target.value)}>
                      {snap.variants.map((v) => <option key={v.id} value={v.id}>{v.productName} — {v.variantLabel}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="gh-label" htmlFor="sl-qty">Quantity</label>
                    <input id="sl-qty" type="number" min="1" max="999" className="gh-input" value={shopQty} onChange={(e) => setShopQty(e.target.value)} />
                  </div>
                </div>
                <button type="submit" className="gh-btn gh-btn-primary" style={{ marginTop: '0.75rem' }}>Add / update item</button>
              </form>
              {shopping.length === 0 ? (
                <EmptyState title="Your list is empty" description="Add items to estimate a basket total." />
              ) : (
                <>
                  {shopping.map((item) => (
                    <div key={item.variantId} className="gh-card" style={{ marginBottom: '0.6rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                        <strong>{item.quantity} × {variantLabel(item.variantId)}</strong>
                        <button type="button" className="gh-btn gh-btn-secondary" onClick={() => setShopping((prev) => prev.filter((x) => x.variantId !== item.variantId))}>Remove</button>
                      </div>
                      <PriceSummaryBadge summary={snap.summaries[item.variantId]} />
                    </div>
                  ))}
                  {basket && (
                    <div className="gh-grid gh-grid-3">
                      <StatCard label="Median basket" value={formatGHS(basket.totalMedianPesewas)} tone="positive" hint={`${basket.itemsWithData} item(s) priced`} />
                      <StatCard label="Low estimate" value={formatGHS(basket.totalLowestPesewas)} />
                      <StatCard label="High estimate" value={formatGHS(basket.totalHighestPesewas)} hint={basket.itemsMissingData > 0 ? `${basket.itemsMissingData} item(s) lack data` : undefined} />
                    </div>
                  )}
                </>
              )}
            </section>
          }
        />

        <Route
          path="/report-price"
          element={
            <section>
              <PageHeader title="Report Suspicious Price" description="Reports go to a human moderator. Prices stay visible until reviewed." />
              <form className="gh-card" onSubmit={(e) => void handleReport(e)}>
                <label className="gh-label" htmlFor="rp-price">Price observation</label>
                <select id="rp-price" className="gh-input" value={reportPriceId} onChange={(e) => setReportPriceId(e.target.value)}>
                  <option value="">Select an observation…</option>
                  {snap.prices.map((p) => (
                    <option key={p.id} value={p.id}>{variantLabel(p.variantId)} — {formatGHS(p.pricePesewas)} @ {p.locationName} ({p.observedDate})</option>
                  ))}
                </select>
                <label className="gh-label" htmlFor="rp-reason" style={{ marginTop: '0.75rem' }}>Reason</label>
                <select id="rp-reason" className="gh-input" value={reportReason} onChange={(e) => setReportReason(e.target.value as SuspiciousPriceReport['reason'])}>
                  <option value="typo_extreme">Extreme typo</option>
                  <option value="wrong_pack_size">Wrong pack size</option>
                  <option value="outdated_shelf_tag">Outdated shelf tag</option>
                  <option value="fake_promo">Fake promotion</option>
                </select>
                <label className="gh-label" htmlFor="rp-details" style={{ marginTop: '0.75rem' }}>Details</label>
                <textarea id="rp-details" rows={3} className="gh-input" value={reportDetails} onChange={(e) => setReportDetails(e.target.value)} required />
                <button type="submit" className="gh-btn gh-btn-primary" style={{ marginTop: '0.75rem' }} disabled={busy}>Send report</button>
              </form>
              {snap.reports.length > 0 && (
                <div className="gh-card" style={{ marginTop: '1rem' }}>
                  <h3 style={{ marginTop: 0 }}>{isStaff ? 'All reports' : 'Your reports'}</h3>
                  {snap.reports.map((r) => (
                    <p key={r.id} style={{ fontSize: '0.88rem' }}>{r.reason.replace(/_/g, ' ')} — <strong>{r.status}</strong> ({formatAccraDateTime(r.createdAt)})</p>
                  ))}
                </div>
              )}
            </section>
          }
        />

        <Route
          path="/admin"
          element={
            !isStaff ? (
              <div className="gh-alert gh-alert-error">Access restricted to moderators and administrators (enforced by Firestore rules and role records).</div>
            ) : (
              <section>
                <PageHeader title="Admin Moderation" description="Suspicious prices, merchant verification, duplicates, categories and locations." />
                <div className="gh-card" style={{ marginBottom: '1rem' }}>
                  <h3 style={{ marginTop: 0 }}>Suspicious price reports</h3>
                  {snap.reports.filter((r) => r.status === 'open').length === 0 ? (
                    <p className="gh-hint">No open reports.</p>
                  ) : (
                    snap.reports.filter((r) => r.status === 'open').map((r) => {
                      const p = snap.prices.find((x) => x.id === r.priceId);
                      return (
                        <div key={r.id} style={{ borderTop: '1px solid #e5e7eb', padding: '0.6rem 0' }}>
                          <strong>{variantLabel(r.variantId)}</strong> — {p ? `${formatGHS(p.pricePesewas)} @ ${p.locationName}` : r.priceId}
                          <p className="gh-hint" style={{ margin: '0.25rem 0' }}>{r.reason.replace(/_/g, ' ')}: {r.details}</p>
                          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <button type="button" className="gh-btn gh-btn-danger" onClick={() => setPendingArchive(r)}>Uphold &amp; archive price</button>
                            <button type="button" className="gh-btn gh-btn-secondary" onClick={async () => { await priceService.resolveReport(r, 'dismissed', snap.currentUser.uid, 'Price confirmed plausible.'); await reload(); }}>Dismiss</button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
                <div className="gh-card" style={{ marginBottom: '1rem' }}>
                  <h3 style={{ marginTop: 0 }}>Merchant verification</h3>
                  {snap.merchants.map((m) => (
                    <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem', borderTop: '1px solid #e5e7eb', padding: '0.5rem 0' }}>
                      <span>{m.businessName} <Pill label={m.verificationStatus} /></span>
                      <span style={{ display: 'flex', gap: '0.4rem' }}>
                        <button type="button" className="gh-btn gh-btn-primary" disabled={m.verificationStatus === 'verified'} onClick={async () => { await priceService.setMerchantVerification(m.id, 'verified', snap.currentUser.uid); await reload(); }}>Verify</button>
                        <button type="button" className="gh-btn gh-btn-secondary" disabled={m.verificationStatus === 'suspended'} onClick={async () => { await priceService.setMerchantVerification(m.id, 'suspended', snap.currentUser.uid); await reload(); }}>Suspend</button>
                      </span>
                    </div>
                  ))}
                </div>
                <div className="gh-card" style={{ marginBottom: '1rem' }}>
                  <h3 style={{ marginTop: 0 }}>Duplicate products</h3>
                  <div className="gh-grid gh-grid-2">
                    <select aria-label="Duplicate product" className="gh-input" value={mergeFrom} onChange={(e) => setMergeFrom(e.target.value)}>
                      <option value="">Duplicate…</option>
                      {snap.products.filter((p) => p.status === 'active').map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                    <select aria-label="Merge into product" className="gh-input" value={mergeInto} onChange={(e) => setMergeInto(e.target.value)}>
                      <option value="">Merge into…</option>
                      {snap.products.filter((p) => p.status === 'active').map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </div>
                  <button
                    type="button"
                    className="gh-btn gh-btn-secondary"
                    style={{ marginTop: '0.6rem' }}
                    disabled={!mergeFrom || !mergeInto}
                    onClick={async () => {
                      try {
                        await priceService.mergeDuplicateProduct(mergeFrom, mergeInto, snap.currentUser.uid);
                        setMergeFrom('');
                        setMergeInto('');
                        await reload();
                        setFeedback({ type: 'success', text: 'Duplicate product merged (archived, not deleted).' });
                      } catch (err) {
                        setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Merge failed.' });
                      }
                    }}
                  >
                    Merge duplicate
                  </button>
                </div>
                <div className="gh-card" style={{ marginBottom: '1rem' }}>
                  <h3 style={{ marginTop: 0 }}>Locations &amp; categories</h3>
                  {snap.locations.map((l) => (
                    <div key={l.id} style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem', padding: '0.35rem 0' }}>
                      <span>{l.name} ({l.region}) <Pill label={l.active ? 'active' : 'inactive'} tone={l.active ? 'success' : 'neutral'} /></span>
                      <button type="button" className="gh-btn gh-btn-secondary" onClick={async () => { await priceService.toggleLocation(l.id, snap.currentUser.uid); await reload(); }}>{l.active ? 'Deactivate' : 'Activate'}</button>
                    </div>
                  ))}
                  <p className="gh-hint">Categories: {Array.from(new Set(snap.products.map((p) => p.category))).join(', ')}</p>
                </div>
                <div className="gh-card">
                  <h3 style={{ marginTop: 0 }}>Moderation audit log</h3>
                  {snap.moderationActions.map((a) => (
                    <p key={a.id} style={{ fontSize: '0.85rem', margin: '0.3rem 0' }}><strong>{a.actionType}</strong> {a.targetId} — {a.reason} ({formatAccraDateTime(a.createdAt)})</p>
                  ))}
                </div>
              </section>
            )
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <ConfirmDialog
        open={pendingArchive !== null}
        title="Archive this price observation?"
        message="The observation will be excluded from statistics and recorded in the moderation audit log. It is archived, not deleted."
        confirmLabel="Archive price"
        danger
        busy={busy}
        onCancel={() => setPendingArchive(null)}
        onConfirm={async () => {
          if (!pendingArchive) return;
          setBusy(true);
          await priceService.resolveReport(pendingArchive, 'upheld_archived', snap.currentUser.uid, 'Confirmed wrong pack size / typo.');
          setPendingArchive(null);
          setBusy(false);
          await reload();
        }}
      />
    </AppShell>
  );
}

export default function App() {
  return (
    <Router>
      <PriceCheckWorkspace />
    </Router>
  );
}
