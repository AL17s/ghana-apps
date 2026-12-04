import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BrowserRouter, HashRouter,
  Link,
  Route,
  Routes,
  useParams,
} from 'react-router-dom';
import {
  AlertOctagon,
  Bell,
  Bookmark,
  Building2,
  ClipboardCheck,
  HeartPulse,
  LogIn,
  Pill as PillIcon,
  Search,
  ShieldCheck,
  Tag,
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
  parseGHSToPesewas,
  todayAccraDate,
} from '@ghana-apps/core';
import {
  FRESHNESS_WINDOW_HOURS,
  evaluateStockFreshness,
} from './domain/stockFreshness';
import { DEMO_MED_USERS } from './data/seedData';
import { getFirebaseBundle } from './services/firebaseClient';
import {
  createStockAlertRequest,
  fetchMedWorkspace,
  resetDemoMedState,
  setDemoMedUser,
  toggleSavedMedicine,
  updatePharmacyStockAndPrice,
  verifyPharmacyRecord,
  type MedWorkspaceSnapshot,
} from './services/medService';
import {
  isSpellingAiEnabled,
  matchVerifiedMedicines,
} from './services/spellingMatchService';
import type { DisplayStockStatus, ReportedStockStatus } from './types';

const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter;

function StatusBadge({ status }: { status: DisplayStockStatus }) {
  const styles: Record<DisplayStockStatus, { bg: string; fg: string }> = {
    'in stock': { bg: '#DCFCE7', fg: '#166534' },
    unconfirmed: { bg: '#FEF3C7', fg: '#92400E' },
    'out of stock': { bg: '#FEE2E2', fg: '#991B1B' },
  };
  const s = styles[status];
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '3px 10px',
        borderRadius: 999,
        fontSize: '0.76rem',
        fontWeight: 700,
        background: s.bg,
        color: s.fg,
        textTransform: 'uppercase',
      }}
    >
      {status}
    </span>
  );
}

function NoMedicalAdviceBanner() {
  return (
    <div
      role="note"
      aria-label="Medical safety disclaimer"
      style={{
        background: '#FEF2F2',
        border: '1px solid #F87171',
        borderRadius: 12,
        padding: '10px 14px',
        marginBottom: 14,
        fontSize: '0.85rem',
        color: '#7F1D1D',
        display: 'flex',
        gap: 10,
        alignItems: 'flex-start',
      }}
    >
      <AlertOctagon size={18} style={{ flexShrink: 0, marginTop: 2 }} />
      <div>
        <strong>NO MEDICAL ADVICE:</strong> MedFind Ghana only displays pharmacy-reported stock
        availability and dated indicative prices. Never start, stop, or substitute medicine without
        a licensed doctor or registered Pharmacist. Stock shows <strong>&ldquo;in stock&rdquo;</strong>{' '}
        only within {FRESHNESS_WINDOW_HOURS} hours of a pharmacy update; older reports show{' '}
        <strong>&ldquo;unconfirmed&rdquo;</strong>.
      </div>
    </div>
  );
}

function SearchAndResultsScreen({ workspace }: { workspace: MedWorkspaceSnapshot }) {
  const [queryText, setQueryText] = useState('');
  const [cityFilter, setCityFilter] = useState('ALL');
  const nowMs = Date.now();

  const matches = useMemo(
    () => matchVerifiedMedicines(queryText, workspace.medicines, workspace.aliases),
    [queryText, workspace.medicines, workspace.aliases],
  );

  return (
    <div className="gh-stack">
      <NoMedicalAdviceBanner />
      <section className="gh-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <h2 style={{ margin: 0 }}>Search Verified Medicines in Ghana</h2>
          <span className="gh-hint">
            Spelling matcher: {isSpellingAiEnabled() ? 'Safe Catalogue Alias Mode' : 'Deterministic (AI Off)'}
          </span>
        </div>
        <div className="gh-grid-2" style={{ marginTop: 10 }}>
          <label className="gh-field">
            <span>Generic Name, Brand Alias, or Spelling Variation</span>
            <input
              className="gh-input"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="e.g. Coartem, Augmentin, Amlodipine, Metformn..."
            />
          </label>
          <label className="gh-field">
            <span>Filter Participating Pharmacies by City</span>
            <select
              className="gh-input"
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
            >
              <option value="ALL">All Ghana Cities</option>
              <option value="Accra">Accra</option>
              <option value="Kumasi">Kumasi</option>
              <option value="Tema">Tema</option>
            </select>
          </label>
        </div>
      </section>

      {matches.length === 0 ? (
        <EmptyState
          title="No Verified Medicine Found"
          description="MedFind Ghana only displays verified catalogue items and never guesses clinical substitutes."
        />
      ) : (
        <div className="gh-stack">
          {matches.map(({ medicine, matchedVia }) => {
            const medInv = workspace.inventory.filter((inv) => {
              if (inv.medicineId !== medicine.id) return false;
              const pharm = workspace.pharmacies.find((p) => p.id === inv.pharmacyId);
              if (!pharm || !pharm.isVerified) return false;
              return cityFilter === 'ALL' || pharm.city === cityFilter;
            });

            const freshInStockCount = medInv.filter(
              (inv) =>
                evaluateStockFreshness(inv.reportedStatus, inv.lastReportedAt, nowMs)
                  .displayStatus === 'in stock',
            ).length;

            const unconfirmedCount = medInv.filter(
              (inv) =>
                evaluateStockFreshness(inv.reportedStatus, inv.lastReportedAt, nowMs)
                  .displayStatus === 'unconfirmed',
            ).length;

            return (
              <div key={medicine.id} className="gh-card" style={{ marginBottom: 0 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <strong>{medicine.genericName}</strong> — <span>{medicine.strengthForm}</span>
                    <div style={{ fontSize: '0.83rem', color: '#475569', marginTop: 3 }}>
                      {medicine.category} •{' '}
                      {medicine.requiresPrescription
                        ? 'Prescription Required at Pharmacy'
                        : 'Over-the-Counter / Pharmacist Guided'}
                      {matchedVia !== 'EXACT_OR_SUBSTRING' ? ` • Matched via ${matchedVia}` : ''}
                    </div>
                  </div>
                  <StatusBadge
                    status={
                      freshInStockCount > 0
                        ? 'in stock'
                        : unconfirmedCount > 0
                          ? 'unconfirmed'
                          : 'out of stock'
                    }
                  />
                </div>

                <div style={{ fontSize: '0.86rem', color: '#334155', marginTop: 10 }}>
                  <strong>{freshInStockCount}</strong> pharmacy(ies) reporting{' '}
                  <strong>in stock</strong> (&le;48h) • <strong>{unconfirmedCount}</strong>{' '}
                  <strong>unconfirmed</strong> (&gt;48h)
                </div>

                <div style={{ marginTop: 10 }}>
                  <Link to={`/medicine/${medicine.id}`} className="gh-btn gh-btn-primary">
                    View Pharmacies &amp; Dated Indicative Prices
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

function MedicineDetailsScreen({
  workspace,
  onRefresh,
}: {
  workspace: MedWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const { id } = useParams<{ id: string }>();
  const medicine = workspace.medicines.find((m) => m.id === id) ?? workspace.medicines[0];
  const nowMs = Date.now();

  if (!medicine) {
    return <EmptyState title="Medicine Not Found" description="Return to search." />;
  }

  const isSaved = workspace.savedMedicines.some((s) => s.medicineId === medicine.id);
  const aliases = workspace.aliases.filter((a) => a.medicineId === medicine.id);
  const invRows = workspace.inventory
    .filter((i) => i.medicineId === medicine.id)
    .map((inv) => {
      const pharm = workspace.pharmacies.find((p) => p.id === inv.pharmacyId);
      const price = workspace.prices.find(
        (pr) => pr.pharmacyId === inv.pharmacyId && pr.medicineId === medicine.id,
      );
      const freshness = evaluateStockFreshness(inv.reportedStatus, inv.lastReportedAt, nowMs);
      return { inv, pharm, price, freshness };
    })
    .filter((row) => row.pharm && row.pharm.isVerified);

  return (
    <div className="gh-stack">
      <NoMedicalAdviceBanner />
      <section className="gh-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h2 style={{ margin: 0 }}>{medicine.genericName}</h2>
            <div style={{ fontSize: '0.88rem', color: '#475569', marginTop: 4 }}>
              {medicine.strengthForm} • {medicine.category}
            </div>
            {aliases.length > 0 && (
              <div style={{ fontSize: '0.83rem', color: '#64748B', marginTop: 4 }}>
                Verified Brand Aliases: {aliases.map((a) => a.aliasName).join(', ')}
              </div>
            )}
          </div>
          <button
            type="button"
            className="gh-btn gh-btn-secondary"
            onClick={async () => {
              await toggleSavedMedicine(workspace.currentUser, medicine.id);
              await onRefresh();
            }}
          >
            <Bookmark size={16} /> {isSaved ? 'Saved' : 'Save Medicine'}
          </button>
        </div>
      </section>

      <section className="gh-card">
        <h3 style={{ marginTop: 0 }}>Participating Pharmacies &amp; Freshness Timestamps</h3>
        {invRows.length === 0 ? (
          <EmptyState
            title="No Recent Pharmacy Reports"
            description="Request an availability alert so participating pharmacies see local demand."
            action={
              <Link to="/alerts" className="gh-btn gh-btn-primary">
                Request Availability Alert
              </Link>
            }
          />
        ) : (
          <div className="gh-stack">
            {invRows.map(({ inv, pharm, price, freshness }) => (
              <div
                key={inv.id}
                style={{ border: '1px solid #E2E8F0', borderRadius: 12, padding: 14 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{pharm!.name}</strong>
                  <StatusBadge status={freshness.displayStatus} />
                </div>
                <div style={{ fontSize: '0.85rem', color: '#475569', marginTop: 4 }}>
                  {pharm!.neighbourhood}, {pharm!.city} • Landmark: {pharm!.landmarkDirections}
                </div>
                <div style={{ fontSize: '0.85rem', color: '#0F172A', marginTop: 6 }}>
                  {price ? (
                    <>
                      Indicative Price: <strong>{formatGHS(price.indicativePricePesewas)}</strong> (
                      {price.packUnitLabel}) •{' '}
                      <span>Price recorded on: {price.priceDate}</span>
                    </>
                  ) : (
                    'Indicative price not posted — call pharmacy to confirm'
                  )}
                </div>
                <div style={{ fontSize: '0.82rem', color: '#64748B', marginTop: 4 }}>
                  Stock timestamp: {freshness.ageHours}h ago (
                  {freshness.isWithinFreshnessWindow
                    ? 'Within 48h freshness window'
                    : 'Older than 48h — treated as unconfirmed'}
                  ) • Tel: {pharm!.contactPhone}
                </div>
                <div style={{ marginTop: 8 }}>
                  <Link to={`/pharmacy/${pharm!.id}`} className="gh-btn gh-btn-secondary">
                    Pharmacy Profile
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

function PharmacyDirectoryScreen({ workspace }: { workspace: MedWorkspaceSnapshot }) {
  return (
    <div className="gh-stack">
      <NoMedicalAdviceBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>
          Licensed Participating Pharmacies ({workspace.pharmacies.length})
        </h2>
        <div className="gh-stack">
          {workspace.pharmacies.map((p) => (
            <div key={p.id} style={{ border: '1px solid #E2E8F0', borderRadius: 12, padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <strong>{p.name}</strong>
                <span className="gh-badge gh-badge-green">
                  {p.isVerified ? `Verified (${p.licenceReference})` : 'Pending Review'}
                </span>
              </div>
              <div style={{ fontSize: '0.85rem', color: '#475569', marginTop: 4 }}>
                {p.neighbourhood}, {p.city} • {p.openingHours} • Tel: {p.contactPhone}
              </div>
              <div style={{ marginTop: 8 }}>
                <Link to={`/pharmacy/${p.id}`} className="gh-btn gh-btn-primary">
                  Open Pharmacy Profile
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function PharmacyProfileScreen({ workspace }: { workspace: MedWorkspaceSnapshot }) {
  const { id } = useParams<{ id: string }>();
  const pharm = workspace.pharmacies.find((p) => p.id === id) ?? workspace.pharmacies[0];
  const nowMs = Date.now();
  if (!pharm) return <EmptyState title="Pharmacy Not Found" description="Return to directory." />;

  const items = workspace.inventory.filter((i) => i.pharmacyId === pharm.id);

  return (
    <div className="gh-stack">
      <NoMedicalAdviceBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>{pharm.name}</h2>
        <p style={{ fontSize: '0.88rem', color: '#475569' }}>
          Licence: <strong>{pharm.licenceReference}</strong> • {pharm.neighbourhood}, {pharm.city} •
          Landmark: {pharm.landmarkDirections} • Tel: {pharm.contactPhone}
        </p>
        <h3>Reported Catalogue Availability ({items.length})</h3>
        <div className="gh-stack">
          {items.map((inv) => {
            const med = workspace.medicines.find((m) => m.id === inv.medicineId);
            const price = workspace.prices.find((pr) => pr.id === inv.id);
            const f = evaluateStockFreshness(inv.reportedStatus, inv.lastReportedAt, nowMs);
            return (
              <div
                key={inv.id}
                style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: 12 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{med?.genericName ?? inv.medicineId}</strong>
                  <StatusBadge status={f.displayStatus} />
                </div>
                <div style={{ fontSize: '0.84rem', color: '#475569', marginTop: 4 }}>
                  {price
                    ? `Indicative: ${formatGHS(price.indicativePricePesewas)} (dated ${price.priceDate})`
                    : 'No price listed'}{' '}
                  • Reported {f.ageHours}h ago
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function OperatorUpdateScreen({
  workspace,
  onRefresh,
}: {
  workspace: MedWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const isMod =
    workspace.currentUser.role === 'admin' || workspace.currentUser.role === 'moderator';
  const allowedPharmacies = isMod
    ? workspace.pharmacies
    : workspace.pharmacies.filter((p) =>
        workspace.myPharmacyMemberships.some((m) => m.pharmacyId === p.id),
      );

  const [pharmacyId, setPharmacyId] = useState(allowedPharmacies[0]?.id ?? '');
  const [medicineId, setMedicineId] = useState(workspace.medicines[0]?.id ?? '');
  const [reportedStatus, setReportedStatus] = useState<ReportedStockStatus>('IN_STOCK');
  const [packLabel, setPackLabel] = useState('Standard Pack');
  const [priceGhs, setPriceGhs] = useState('48.50');
  const [priceDate, setPriceDate] = useState(todayAccraDate());
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (allowedPharmacies.length === 0) {
    return (
      <div className="gh-stack">
        <NoMedicalAdviceBanner />
        <EmptyState
          title="Pharmacy Operator Role Required"
          description="Switch to Pharm. Kojo Asante (Ernest Chemists Osu) in Auth/Demo to post timestamped stock and dated indicative prices."
        />
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const pesewas = parseGHSToPesewas(priceGhs);
    if (!pesewas || pesewas <= 0) {
      setError('Enter a valid positive indicative price in GHS.');
      return;
    }
    setSaving(true);
    try {
      await updatePharmacyStockAndPrice(
        workspace.currentUser,
        workspace.myPharmacyMemberships,
        {
          pharmacyId: pharmacyId || allowedPharmacies[0].id,
          medicineId,
          reportedStatus,
          packUnitLabel: packLabel,
          indicativePricePesewas: pesewas,
          priceDate,
        },
      );
      setFeedback('Stock status and dated indicative price published (valid for 48h as in stock).');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update stock.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="gh-stack">
      <NoMedicalAdviceBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Pharmacy Availability &amp; Dated Price Update</h2>
        {error && <div className="gh-alert gh-alert-error">{error}</div>}
        {feedback && <div className="gh-alert gh-alert-success">{feedback}</div>}
        <form onSubmit={handleSubmit} className="gh-stack">
          <label className="gh-field">
            <span>Pharmacy Branch</span>
            <select
              className="gh-input"
              value={pharmacyId}
              onChange={(e) => setPharmacyId(e.target.value)}
            >
              {allowedPharmacies.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="gh-field">
            <span>Verified Medicine</span>
            <select
              className="gh-input"
              value={medicineId}
              onChange={(e) => setMedicineId(e.target.value)}
            >
              {workspace.medicines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.genericName} ({m.strengthForm})
                </option>
              ))}
            </select>
          </label>
          <div className="gh-grid-2">
            <label className="gh-field">
              <span>Stock Status</span>
              <select
                className="gh-input"
                value={reportedStatus}
                onChange={(e) => setReportedStatus(e.target.value as ReportedStockStatus)}
              >
                <option value="IN_STOCK">IN STOCK (Fresh for 48h)</option>
                <option value="OUT_OF_STOCK">OUT OF STOCK</option>
              </select>
            </label>
            <label className="gh-field">
              <span>Pack / Unit Label</span>
              <input
                className="gh-input"
                value={packLabel}
                onChange={(e) => setPackLabel(e.target.value)}
                required
              />
            </label>
          </div>
          <div className="gh-grid-2">
            <label className="gh-field">
              <span>Indicative Price (GHS)</span>
              <input
                className="gh-input"
                inputMode="decimal"
                value={priceGhs}
                onChange={(e) => setPriceGhs(e.target.value)}
                required
              />
            </label>
            <label className="gh-field">
              <span>Price Date</span>
              <input
                className="gh-input"
                type="date"
                value={priceDate}
                onChange={(e) => setPriceDate(e.target.value)}
                required
              />
            </label>
          </div>
          <button type="submit" className="gh-btn gh-btn-primary" disabled={saving}>
            {saving ? 'Publishing...' : 'Publish Fresh Stock & Indicative Price'}
          </button>
        </form>
      </section>
    </div>
  );
}

function PriceDisplayScreen({ workspace }: { workspace: MedWorkspaceSnapshot }) {
  return (
    <div className="gh-stack">
      <NoMedicalAdviceBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Dated Indicative Medicine Prices Across Pharmacies</h2>
        <div className="gh-stack">
          {workspace.prices.map((pr) => {
            const med = workspace.medicines.find((m) => m.id === pr.medicineId);
            const pharm = workspace.pharmacies.find((p) => p.id === pr.pharmacyId);
            return (
              <div
                key={pr.id}
                style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: 12 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{med?.genericName ?? pr.medicineId}</strong>
                  <strong>{formatGHS(pr.indicativePricePesewas)}</strong>
                </div>
                <div style={{ fontSize: '0.84rem', color: '#475569', marginTop: 4 }}>
                  {pharm?.name ?? pr.pharmacyId} • {pr.packUnitLabel} •{' '}
                  <strong>Indicative as of {pr.priceDate}</strong>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function SavedMedicinesScreen({
  workspace,
  onRefresh,
}: {
  workspace: MedWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  return (
    <div className="gh-stack">
      <NoMedicalAdviceBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>My Private Saved Medicines ({workspace.savedMedicines.length})</h2>
        {workspace.savedMedicines.length === 0 ? (
          <EmptyState
            title="No Saved Medicines"
            description="Saved medicines are strictly private to your account under Act 843."
          />
        ) : (
          <div className="gh-stack">
            {workspace.savedMedicines.map((s) => {
              const med = workspace.medicines.find((m) => m.id === s.medicineId);
              return (
                <div
                  key={s.id}
                  style={{
                    border: '1px solid #E2E8F0',
                    borderRadius: 10,
                    padding: 12,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <Link to={`/medicine/${s.medicineId}`}>
                    <strong>{med?.genericName ?? s.medicineId}</strong>
                  </Link>
                  <button
                    type="button"
                    className="gh-btn gh-btn-secondary"
                    onClick={async () => {
                      await toggleSavedMedicine(workspace.currentUser, s.medicineId);
                      await onRefresh();
                    }}
                  >
                    Remove
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function AlertsScreen({
  workspace,
  onRefresh,
}: {
  workspace: MedWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const [medicineId, setMedicineId] = useState(workspace.medicines[0]?.id ?? '');
  const [city, setCity] = useState('Accra');

  return (
    <div className="gh-stack">
      <NoMedicalAdviceBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Private Availability Alert Requests</h2>
        <form
          className="gh-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            await createStockAlertRequest(workspace.currentUser, medicineId, city);
            await onRefresh();
          }}
        >
          <div className="gh-grid-2">
            <label className="gh-field">
              <span>Verified Medicine</span>
              <select
                className="gh-input"
                value={medicineId}
                onChange={(e) => setMedicineId(e.target.value)}
              >
                {workspace.medicines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.genericName}
                  </option>
                ))}
              </select>
            </label>
            <label className="gh-field">
              <span>Preferred City</span>
              <select className="gh-input" value={city} onChange={(e) => setCity(e.target.value)}>
                <option value="Accra">Accra</option>
                <option value="Kumasi">Kumasi</option>
                <option value="Tema">Tema</option>
                <option value="Takoradi">Takoradi</option>
              </select>
            </label>
          </div>
          <button type="submit" className="gh-btn gh-btn-primary">
            Save Private Alert Request
          </button>
        </form>

        <div className="gh-stack" style={{ marginTop: 14 }}>
          {workspace.alerts.map((a) => {
            const med = workspace.medicines.find((m) => m.id === a.medicineId);
            return (
              <div
                key={a.id}
                style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: 12 }}
              >
                <strong>{med?.genericName ?? a.medicineId}</strong> — {a.preferredCity} ({a.status})
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function SafetyScreen() {
  return (
    <div className="gh-stack">
      <NoMedicalAdviceBanner />
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Patient Safety &amp; Pharmacy Verification Policy</h2>
        <div className="gh-grid-2">
          <StatCard
            label="Freshness Threshold"
            value="48 Hours"
            hint="Older stock reports automatically show as 'unconfirmed'"
          />
          <StatCard
            label="Clinical Advice"
            value="Strictly Zero"
            hint="Consult your prescriber or a Pharmacy Council Ghana pharmacist"
          />
        </div>
        <ul style={{ marginTop: 14, lineHeight: 1.6 }}>
          <li>
            Always present a valid prescription for Prescription-Only Medicines (POM) at the
            dispensary counter.
          </li>
          <li>
            Call the pharmacy ahead using the listed telephone number to reserve urgent packs before
            travelling.
          </li>
          <li>
            Verify FDA Ghana registration numbers and intact blister seals upon collection.
          </li>
        </ul>
      </section>
    </div>
  );
}

function AdminScreen({
  workspace,
  onRefresh,
}: {
  workspace: MedWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const isMod =
    workspace.currentUser.role === 'admin' || workspace.currentUser.role === 'moderator';
  if (!isMod) {
    return (
      <EmptyState
        title="Catalogue Moderator / Admin Access Only"
        description="Ordinary users and pharmacy operators cannot modify Pharmacy Council verification records."
      />
    );
  }

  return (
    <div className="gh-stack">
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Pharmacy Verification &amp; Stale Stock Governance</h2>
        <div className="gh-stack">
          {workspace.pharmacies.map((p) => (
            <div key={p.id} style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <strong>
                  {p.name} ({p.licenceReference})
                </strong>
                <span>{p.isVerified ? 'VERIFIED' : 'SUSPENDED'}</span>
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <button
                  type="button"
                  className="gh-btn gh-btn-primary"
                  onClick={async () => {
                    await verifyPharmacyRecord(
                      workspace.currentUser,
                      p.id,
                      !p.isVerified,
                      'Toggled Pharmacy Council verification status',
                    );
                    await onRefresh();
                  }}
                >
                  {p.isVerified ? 'Suspend Verification' : 'Verify Pharmacy'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="gh-card">
        <h3 style={{ marginTop: 0 }}>Verification Audit Trail ({workspace.verifications.length})</h3>
        {workspace.verifications.map((v) => (
          <div key={v.id} style={{ fontSize: '0.85rem', padding: '6px 0' }}>
            <strong>{v.action}</strong> on <code>{v.targetId}</code> — {v.notes} ({v.createdAt})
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
  workspace: MedWorkspaceSnapshot;
  onRefresh: () => Promise<void>;
}) {
  const bundle = getFirebaseBundle();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  return (
    <div className="gh-stack">
      <section className="gh-card">
        <h2 style={{ marginTop: 0 }}>Demo Role Switcher (Patient, Pharmacist &amp; Admin)</h2>
        <div className="gh-stack">
          {Object.values(DEMO_MED_USERS).map((u) => {
            const active = workspace.currentUser.uid === u.uid;
            return (
              <button
                key={u.uid}
                type="button"
                className={`gh-btn ${active ? 'gh-btn-primary' : 'gh-btn-secondary'}`}
                onClick={async () => {
                  setDemoMedUser(u.uid);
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
              resetDemoMedState();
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
  const [workspace, setWorkspace] = useState<MedWorkspaceSnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const snap = await fetchMedWorkspace(authUid);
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
    { to: '/', label: 'Medicine Search', shortLabel: 'Search', icon: <Search size={18} />, primaryMobile: true },
    { to: '/pharmacies', label: 'Pharmacies', shortLabel: 'Pharmacies', icon: <Building2 size={18} />, primaryMobile: true },
    { to: '/prices', label: 'Indicative Prices', shortLabel: 'Prices', icon: <Tag size={18} />, primaryMobile: true },
    { to: '/saved', label: 'Saved Medicines', shortLabel: 'Saved', icon: <Bookmark size={18} />, primaryMobile: true },
    { to: '/operator', label: 'Pharmacy Update', icon: <ClipboardCheck size={18} /> },
    { to: '/alerts', label: 'Alert Requests', icon: <Bell size={18} /> },
    { to: '/safety', label: 'Safety Policy', icon: <HeartPulse size={18} /> },
    { to: '/admin', label: 'Admin Verification', icon: <ShieldCheck size={18} />, adminOnly: true },
    { to: '/auth', label: 'Auth / Demo Role', icon: <LogIn size={18} /> },
  ];

  const isAdmin =
    workspace?.currentUser.role === 'admin' || workspace?.currentUser.role === 'moderator';

  return (
    <Router>
      <AppShell
        appName="MedFind Ghana"
        appShortMark="MF"
        subtitle="Verified Pharmacy Stock & Dated Indicative Prices — No Medical Advice"
        roleLabel={workspace?.currentUser.role ?? 'loading'}
        dataModeLabel={workspace?.isLiveFirebase ? 'Firebase Spark' : 'Demo Seed'}
        navItems={navItems}
        isAdmin={isAdmin}
      >
        {loading || !workspace ? (
          <div className="gh-card">
            <PillIcon size={18} /> Loading MedFind Ghana verified catalogue...
          </div>
        ) : (
          <Routes>
            <Route path="/" element={<SearchAndResultsScreen workspace={workspace} />} />
            <Route
              path="/medicine/:id"
              element={<MedicineDetailsScreen workspace={workspace} onRefresh={refresh} />}
            />
            <Route path="/pharmacies" element={<PharmacyDirectoryScreen workspace={workspace} />} />
            <Route path="/pharmacy/:id" element={<PharmacyProfileScreen workspace={workspace} />} />
            <Route
              path="/operator"
              element={<OperatorUpdateScreen workspace={workspace} onRefresh={refresh} />}
            />
            <Route path="/prices" element={<PriceDisplayScreen workspace={workspace} />} />
            <Route
              path="/saved"
              element={<SavedMedicinesScreen workspace={workspace} onRefresh={refresh} />}
            />
            <Route
              path="/alerts"
              element={<AlertsScreen workspace={workspace} onRefresh={refresh} />}
            />
            <Route path="/safety" element={<SafetyScreen />} />
            <Route
              path="/admin"
              element={<AdminScreen workspace={workspace} onRefresh={refresh} />}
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
