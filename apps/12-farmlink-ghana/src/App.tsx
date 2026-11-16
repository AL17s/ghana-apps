import {
  AppShell,
  EmptyState,
  LoadingState,
  NavItem,
  PageHeader,
  StatCard,
  formatAccraDate,
  formatGHS,
  parseGHSToPesewas
} from '@ghana-apps/core';
import { LineChart, ShieldCheck, ShoppingBasket, Sprout, Store } from 'lucide-react';
import { FormEvent, ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import {
  BrowserRouter,
  HashRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useParams
} from 'react-router-dom';
import { REGIONS } from './data/seedData';
import {
  TrendSummary,
  compareToMarket,
  daysSince,
  enquiryCountFor,
  farmerBadge,
  isStale,
  searchListings,
  staleListings,
  summarisePrices
} from './domain/farmEngine';
import { FarmSnapshot, farmService } from './services/farmService';
import { marketTrendService } from './services/marketTrendService';
import { FarmRole, Listing, ListingStatus, PriceSourceKind, RecordType, UNITS, Unit } from './types';

const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter;

/* ------------------------------ small pieces ------------------------------ */

type Tone = 'neutral' | 'success' | 'warning' | 'danger';
const TONE: Record<Tone, string> = { neutral: 'gh-badge', success: 'gh-badge gh-badge-green', warning: 'gh-badge gh-badge-amber', danger: 'gh-badge gh-badge-red' };
const Pill = ({ label, tone = 'neutral' }: { label: string; tone?: Tone }) => <span className={TONE[tone]}>{label}</span>;

const fd = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return new FormData(e.currentTarget);
};
const val = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
const money = (p: number, unit: Unit) => `${formatGHS(p)} per ${unit}`;

interface Ctx {
  snap: FarmSnapshot;
  now: Date;
  busy: boolean;
  run: (fn: () => Promise<unknown>, ok: string) => Promise<boolean>;
}

const cropName = (s: FarmSnapshot, id: string) => s.crops.find((c) => c.id === id)?.name ?? id;
const farmerName = (s: FarmSnapshot, id: string) => s.farmers.find((f) => f.id === id)?.farmName ?? s.users.find((u) => u.uid === id)?.displayName ?? 'Unknown';
const sourceName = (s: FarmSnapshot, id: string) => s.sources.find((x) => x.id === id)?.name ?? 'Unknown source';
const STATUS_TONE: Record<ListingStatus, Tone> = { draft: 'neutral', active: 'success', reserved: 'warning', sold: 'neutral', hidden: 'danger', expired: 'warning' };

/* -------------------------------- sign in -------------------------------- */

function AuthPanel({ ctx }: { ctx: Ctx }) {
  const [signUp, setSignUp] = useState(false);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    const f = fd(e);
    void ctx.run(
      () => (signUp ? farmService.signUp(val(f, 'email'), val(f, 'password'), val(f, 'name'), val(f, 'role') as 'farmer' | 'buyer') : farmService.signIn(val(f, 'email'), val(f, 'password'))),
      signUp ? 'Account created.' : 'Signed in.'
    );
  };
  return (
    <div className="gh-card" style={{ maxWidth: 440, margin: '1rem auto' }}>
      <h2>{signUp ? 'Create your account' : 'Sign in'}</h2>
      <form onSubmit={submit} className="gh-field">
        {signUp && (
          <>
            <label className="gh-label">Your name<input className="gh-input" name="name" required maxLength={120} /></label>
            <label className="gh-label">I am a
              <select className="gh-select" name="role"><option value="farmer">Farmer selling produce</option><option value="buyer">Buyer, trader or aggregator</option></select>
            </label>
          </>
        )}
        <label className="gh-label">Email<input className="gh-input" name="email" type="email" required /></label>
        <label className="gh-label">Password<input className="gh-input" name="password" type="password" minLength={8} required /></label>
        <button className="gh-btn gh-btn-primary gh-btn-block" disabled={ctx.busy}>{signUp ? 'Create account' : 'Sign in'}</button>
      </form>
      <button className="gh-btn gh-btn-secondary gh-btn-block" style={{ marginTop: '0.5rem' }} onClick={() => setSignUp((v) => !v)}>
        {signUp ? 'I already have an account' : 'Create a new account'}
      </button>
    </div>
  );
}

/* ---------------------------------- market ---------------------------------- */

function ListingCard({ l, ctx }: { l: Listing; ctx: Ctx }) {
  const { snap, now } = ctx;
  const farmer = snap.farmers.find((f) => f.id === l.farmerId);
  const cmp = compareToMarket(l, snap.prices, snap.sources, now);
  return (
    <li className="gh-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
        <Link to={`/listing/${l.id}`} style={{ fontWeight: 800 }}>{cropName(snap, l.cropId)} · {l.quantity} {l.unit}</Link>
        {isStale(l, now) ? <Pill label="Not updated recently" tone="warning" /> : <Pill label={l.status} tone={STATUS_TONE[l.status]} />}
      </div>
      <p style={{ margin: '0.25rem 0', fontSize: '1.15rem', fontWeight: 800 }}>{money(l.askingPesewasPerUnit, l.unit)}</p>
      <p className="gh-hint" style={{ margin: 0 }}>{l.location}, {l.region} · harvest {formatAccraDate(l.harvestDate)} · {farmer?.farmName ?? 'Farmer'} {farmer && <Pill label={farmerBadge(farmer.verificationStatus).label} tone={farmerBadge(farmer.verificationStatus).tone} />}</p>
      {cmp.position !== 'no_reference' && <p className="gh-hint" style={{ margin: '0.25rem 0 0' }}>{cmp.label}</p>}
    </li>
  );
}

function MarketPage({ ctx }: { ctx: Ctx }) {
  const { snap, now } = ctx;
  const [f, setF] = useState({ cropId: '', region: '', minQuantity: '', harvestFrom: '', harvestTo: '', maxPrice: '' });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));
  const farmers = useMemo(() => new Map(snap.farmers.map((x) => [x.id, x])), [snap.farmers]);
  let maxPrice: number | undefined;
  try {
    maxPrice = f.maxPrice ? parseGHSToPesewas(f.maxPrice) : undefined;
  } catch {
    maxPrice = undefined;
  }
  const results = searchListings(
    snap.listings,
    { cropId: f.cropId || undefined, region: f.region || undefined, minQuantity: f.minQuantity ? Number(f.minQuantity) : undefined, harvestFrom: f.harvestFrom || undefined, harvestTo: f.harvestTo || undefined, maxPricePesewas: maxPrice },
    farmers,
    now
  );
  const active = snap.listings.filter((l) => l.status === 'active').length;

  return (
    <>
      <PageHeader title="Find fresh produce" description="Search by crop, quantity, location and harvest date, then send an enquiry through FarmLink." />
      <div className="gh-grid-stats">
        <StatCard label="Active listings" value={String(active)} />
        <StatCard label="Farms" value={String(snap.farmers.filter((x) => x.verificationStatus !== 'suspended').length)} />
        <StatCard label="Recorded market prices" value={String(snap.prices.length)} />
      </div>
      <form className="gh-card gh-grid-2" onSubmit={(e) => e.preventDefault()} aria-label="Search filters">
        <label className="gh-label">Crop
          <select className="gh-select" value={f.cropId} onChange={set('cropId')}><option value="">Any crop</option>{snap.crops.filter((c) => c.active).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        </label>
        <label className="gh-label">Region
          <select className="gh-select" value={f.region} onChange={set('region')}><option value="">Anywhere</option>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select>
        </label>
        <label className="gh-label">At least this many units<input className="gh-input" inputMode="numeric" value={f.minQuantity} onChange={set('minQuantity')} placeholder="20" /></label>
        <label className="gh-label">Highest price per unit (GHS)<input className="gh-input" inputMode="decimal" value={f.maxPrice} onChange={set('maxPrice')} placeholder="350.00" /></label>
        <label className="gh-label">Harvest from<input className="gh-input" type="date" value={f.harvestFrom} onChange={set('harvestFrom')} /></label>
        <label className="gh-label">Harvest to<input className="gh-input" type="date" value={f.harvestTo} onChange={set('harvestTo')} /></label>
      </form>
      <p className="gh-hint" role="status">{results.length} listing{results.length === 1 ? '' : 's'} found. FarmLink does not guarantee a sale or a buyer, and takes no payments.</p>
      {results.length === 0 ? <EmptyState title="No produce matches" description="Try fewer filters or a wider harvest window." /> : <ul style={{ listStyle: 'none', padding: 0 }}>{results.map((l) => <ListingCard key={l.id} l={l} ctx={ctx} />)}</ul>}
    </>
  );
}

/* ---------------------------------- listing ---------------------------------- */

function ListingPage({ ctx }: { ctx: Ctx }) {
  const { snap, now } = ctx;
  const { id = '' } = useParams();
  const l = snap.listings.find((x) => x.id === id);
  const me = snap.currentUser;
  if (!l) return <EmptyState title="Listing not found" description="It may have been sold or removed." />;
  const farmer = snap.farmers.find((f) => f.id === l.farmerId);
  const cmp = compareToMarket(l, snap.prices, snap.sources, now);
  const saved = snap.saved.some((s) => s.listingId === l.id);
  const open = l.status === 'active' && farmer?.verificationStatus !== 'suspended';
  const mine = snap.enquiries.filter((e) => e.listingId === l.id && e.buyerUid === me?.uid);

  const ask = (e: FormEvent<HTMLFormElement>) => {
    const f = fd(e);
    void ctx.run(() => farmService.sendEnquiry(l.id, val(f, 'message'), Number(val(f, 'qty'))), 'Enquiry sent. The farmer will reply here.');
  };

  return (
    <>
      <PageHeader title={`${cropName(snap, l.cropId)} · ${l.quantity} ${l.unit}`} description={`${l.location}, ${l.region}`} actions={<Pill label={isStale(l, now) ? 'Not updated recently' : l.status} tone={isStale(l, now) ? 'warning' : STATUS_TONE[l.status]} />} />
      <section className="gh-card">
        <p style={{ fontSize: '1.4rem', fontWeight: 800, margin: 0 }}>{money(l.askingPesewasPerUnit, l.unit)}</p>
        <p className="gh-hint">Harvest {formatAccraDate(l.harvestDate)} · listing updated {daysSince(l.updatedAt, now)} day(s) ago</p>
        {l.note && <p>{l.note}</p>}
        <h3 style={{ marginBottom: 0 }}>Compared with recorded market prices</h3>
        {cmp.summary ? (
          <>
            <p style={{ margin: '0.25rem 0' }}><strong>{cmp.label}</strong></p>
            <p className="gh-hint" style={{ margin: 0 }}>
              Median {money(cmp.summary.medianPesewas, l.unit)} from {cmp.summary.count} records. Newest {formatAccraDate(cmp.summary.newestOn)}
              {cmp.summary.outdated ? ' (outdated)' : ''}. Sources: {cmp.summary.sourceNames.join(', ')}.
            </p>
          </>
        ) : <p className="gh-hint">No recent market prices for this crop and unit, so there is nothing to compare with.</p>}
      </section>

      {farmer && (
        <section className="gh-card">
          <h2>Farmer</h2>
          <p><Link to={`/farmer/${farmer.id}`} style={{ fontWeight: 800 }}>{farmer.farmName}</Link> <Pill label={farmerBadge(farmer.verificationStatus).label} tone={farmerBadge(farmer.verificationStatus).tone} /></p>
          <p className="gh-hint">{farmer.district}, {farmer.region}</p>
        </section>
      )}

      {me?.role === 'buyer' && (
        <>
          <button className="gh-btn gh-btn-secondary" disabled={ctx.busy} onClick={() => void ctx.run(() => farmService.toggleSaved(l.id), saved ? 'Removed from saved.' : 'Saved.')}>{saved ? 'Remove from saved' : 'Save this listing'}</button>
          {open ? (
            <form className="gh-card" onSubmit={ask} style={{ marginTop: '0.75rem' }}>
              <h2>Send an enquiry</h2>
              <label className="gh-label">How many {l.unit}s do you want?<input className="gh-input" name="qty" inputMode="numeric" required defaultValue={Math.min(l.quantity, 10)} /></label>
              <label className="gh-label">Message to the farmer<textarea className="gh-textarea" name="message" rows={3} required minLength={5} maxLength={500} placeholder="Delivery, timing, payment on collection..." /></label>
              <p className="gh-hint">Your phone number is not shared unless you type it. FarmLink takes no payments and does not guarantee a sale.</p>
              <button className="gh-btn gh-btn-primary gh-btn-block" disabled={ctx.busy}>Send enquiry</button>
            </form>
          ) : <p className="gh-alert gh-alert-info" style={{ marginTop: '0.75rem' }}>This listing is not open for enquiries.</p>}
          {mine.map((e) => (
            <div key={e.id} className="gh-card">
              <Pill label={e.status} tone={e.status === 'replied' ? 'success' : 'neutral'} /> <span className="gh-hint">{formatAccraDate(e.createdAt)}</span>
              <p>{e.message}</p>
              {e.reply && <p><strong>Farmer:</strong> {e.reply}</p>}
            </div>
          ))}
        </>
      )}
      {!me && <p className="gh-hint">Sign in as a buyer to save this listing or send an enquiry.</p>}
    </>
  );
}

/* ---------------------------------- farmer ---------------------------------- */

function FarmerPage({ ctx }: { ctx: Ctx }) {
  const { snap, now } = ctx;
  const { id = '' } = useParams();
  const f = snap.farmers.find((x) => x.id === id);
  if (!f) return <EmptyState title="Farmer not found" description="This profile may have been removed." />;
  const b = farmerBadge(f.verificationStatus);
  const ls = searchListings(snap.listings, {}, new Map([[f.id, f]]), now).filter((l) => l.farmerId === f.id);
  return (
    <>
      <PageHeader title={f.farmName} description={`${f.district}, ${f.region}`} actions={<Pill label={b.label} tone={b.tone} />} />
      <section className="gh-card">
        <p>{f.bio}</p>
        <p className="gh-hint">Grows: {f.cropIds.map((c) => cropName(snap, c)).join(', ')}</p>
        <p className="gh-hint">Contact goes through enquiries on each listing, so no phone number is shown here.</p>
      </section>
      <h2 style={{ fontSize: '1.05rem' }}>Active listings</h2>
      {ls.length === 0 ? <p className="gh-hint">Nothing listed right now.</p> : <ul style={{ listStyle: 'none', padding: 0 }}>{ls.map((l) => <ListingCard key={l.id} l={l} ctx={ctx} />)}</ul>}
    </>
  );
}

/* ---------------------------------- prices ---------------------------------- */

function TrendLine({ ctx, cropId, unit }: { ctx: Ctx; cropId: string; unit: Unit }) {
  const [t, setT] = useState<TrendSummary | null>(null);
  useEffect(() => {
    let live = true;
    void marketTrendService.summarise(ctx.snap.prices, { cropId, unit }).then((r) => live && setT(r));
    return () => {
      live = false;
    };
  }, [ctx.snap.prices, cropId, unit]);
  return <p className="gh-hint" style={{ margin: '0.25rem 0 0' }}>{t?.text ?? ''}</p>;
}

function PricesPage({ ctx }: { ctx: Ctx }) {
  const { snap, now } = ctx;
  const rows = snap.crops.flatMap((c) => UNITS.map((u) => ({ c, u, s: summarisePrices(snap.prices, snap.sources, { cropId: c.id, unit: u }, now) })).filter((r) => r.s));
  return (
    <>
      <PageHeader title="Market prices" description="Every price shows where it came from and when it was seen. Prices are never estimated." />
      {rows.length === 0 && <EmptyState title="No recent prices" description="Prices appear here once staff record them from a source." />}
      {rows.map(({ c, u, s }) => (
        <section key={`${c.id}-${u}`} className="gh-card">
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <strong>{c.name} per {u}</strong>
            {s!.outdated && <Pill label="Outdated" tone="warning" />}
          </div>
          <p style={{ fontSize: '1.3rem', fontWeight: 800, margin: '0.25rem 0' }}>{formatGHS(s!.medianPesewas)} <span className="gh-hint">median</span></p>
          <p className="gh-hint" style={{ margin: 0 }}>Range {formatGHS(s!.minPesewas)} to {formatGHS(s!.maxPesewas)} · {s!.count} records · newest {formatAccraDate(s!.newestOn)}</p>
          <p className="gh-hint" style={{ margin: 0 }}>Sources: {s!.sourceNames.join(', ')}</p>
          <TrendLine ctx={ctx} cropId={c.id} unit={u} />
        </section>
      ))}
      <h2 style={{ fontSize: '1.05rem' }}>Latest records</h2>
      {snap.prices.slice().sort((a, b) => b.observedOn.localeCompare(a.observedOn)).slice(0, 8).map((p) => (
        <p key={p.id} className="gh-hint" style={{ margin: '0.25rem 0' }}>{formatAccraDate(p.observedOn)} · {cropName(snap, p.cropId)} · {p.market}, {p.region} · {money(p.pricePesewas, p.unit)} · {sourceName(snap, p.sourceId)}</p>
      ))}
    </>
  );
}

/* ----------------------------------- sell ----------------------------------- */

function SellPage({ ctx }: { ctx: Ctx }) {
  const { snap, now } = ctx;
  const me = snap.currentUser;
  if (me?.role !== 'farmer') return <EmptyState title="Farmers only" description="Sign in as a farmer to list produce." />;
  const f = snap.farmers.find((x) => x.id === me.uid);
  const mine = snap.listings.filter((l) => l.farmerId === me.uid);
  const enq = snap.enquiries.filter((e) => e.farmerId === me.uid);

  const saveProfile = (e: FormEvent<HTMLFormElement>) => {
    const d = fd(e);
    void ctx.run(() => farmService.saveFarmerProfile({ farmName: val(d, 'farmName'), region: val(d, 'region'), district: val(d, 'district'), cropIds: d.getAll('cropIds').map(String), bio: val(d, 'bio') }), 'Farm profile saved.');
  };
  const create = (e: FormEvent<HTMLFormElement>) => {
    const d = fd(e);
    void ctx.run(
      async () =>
        farmService.createListing({
          cropId: val(d, 'cropId'), quantity: Number(val(d, 'quantity')), unit: val(d, 'unit') as Unit, harvestDate: val(d, 'harvestDate'),
          region: val(d, 'region'), location: val(d, 'location'), askingPesewasPerUnit: parseGHSToPesewas(val(d, 'price')), note: val(d, 'note'), publish: val(d, 'publish') === 'yes'
        }),
      'Listing saved.'
    );
  };
  const edit = (l: Listing) => (e: FormEvent<HTMLFormElement>) => {
    const d = fd(e);
    void ctx.run(async () => farmService.updateListing(l.id, { quantity: Number(val(d, 'quantity')), askingPesewasPerUnit: parseGHSToPesewas(val(d, 'price')), harvestDate: val(d, 'harvestDate'), note: val(d, 'note') }), 'Listing updated.');
  };
  const reply = (id: string) => (e: FormEvent<HTMLFormElement>) => {
    const d = fd(e);
    void ctx.run(() => farmService.replyToEnquiry(id, val(d, 'reply')), 'Reply sent.');
  };
  const record = (e: FormEvent<HTMLFormElement>) => {
    const d = fd(e);
    void ctx.run(async () => farmService.addFarmRecord({ recordType: val(d, 'type') as RecordType, cropId: val(d, 'cropId'), date: val(d, 'date'), amountPesewas: d.get('amount') ? parseGHSToPesewas(val(d, 'amount')) : 0, note: val(d, 'note') }), 'Record saved.');
  };
  const move = (l: Listing, to: ListingStatus, label: string, secondary = false) => (
    <button key={to} className={`gh-btn ${secondary ? 'gh-btn-secondary' : 'gh-btn-primary'}`} disabled={ctx.busy} onClick={() => void ctx.run(() => farmService.setListingStatus(l.id, to), `Marked ${to}.`)}>{label}</button>
  );
  const badge = f ? farmerBadge(f.verificationStatus) : null;

  return (
    <>
      <PageHeader title="Sell produce" description="Your farm profile, listings, enquiries and private farm records." actions={badge && <Pill label={badge.label} tone={badge.tone} />} />
      <form className="gh-card" onSubmit={saveProfile} key={f?.updatedAt ?? 'new'}>
        <h2>{f ? 'Farm profile' : 'Set up your farm'}</h2>
        <label className="gh-label">Farm name<input className="gh-input" name="farmName" defaultValue={f?.farmName} required minLength={2} maxLength={120} /></label>
        <label className="gh-label">Region<select className="gh-select" name="region" defaultValue={f?.region ?? REGIONS[0]}>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select></label>
        <label className="gh-label">District or town<input className="gh-input" name="district" defaultValue={f?.district} required minLength={2} maxLength={80} /></label>
        <fieldset style={{ border: 0, padding: 0 }}><legend className="gh-label">Crops you grow</legend>
          {snap.crops.filter((c) => c.active).map((c) => <label key={c.id} style={{ display: 'inline-flex', gap: '0.35rem', marginRight: '1rem', minHeight: 44, alignItems: 'center' }}><input type="checkbox" name="cropIds" value={c.id} defaultChecked={f?.cropIds.includes(c.id)} /> {c.name}</label>)}
        </fieldset>
        <label className="gh-label">About your farm<textarea className="gh-textarea" name="bio" rows={3} defaultValue={f?.bio} maxLength={600} /></label>
        <button className="gh-btn gh-btn-primary" disabled={ctx.busy}>Save profile</button>
        {f?.verificationStatus === 'unverified' && <button type="button" className="gh-btn gh-btn-secondary" style={{ marginLeft: '0.5rem' }} disabled={ctx.busy} onClick={() => void ctx.run(() => farmService.requestVerification(), 'Verification requested. Staff will contact you.')}>Ask for verification</button>}
      </form>

      {f && (
        <>
          <form className="gh-card" onSubmit={create}>
            <h2>New listing</h2>
            <label className="gh-label">Crop<select className="gh-select" name="cropId">{f.cropIds.map((c) => <option key={c} value={c}>{cropName(snap, c)}</option>)}</select></label>
            <div className="gh-grid-2">
              <label className="gh-label">Quantity<input className="gh-input" name="quantity" inputMode="numeric" required /></label>
              <label className="gh-label">Unit<select className="gh-select" name="unit">{UNITS.map((u) => <option key={u}>{u}</option>)}</select></label>
              <label className="gh-label">Asking price per unit (GHS)<input className="gh-input" name="price" inputMode="decimal" required placeholder="350.00" /></label>
              <label className="gh-label">Harvest date<input className="gh-input" name="harvestDate" type="date" required /></label>
              <label className="gh-label">Region<select className="gh-select" name="region" defaultValue={f.region}>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select></label>
              <label className="gh-label">Pick-up place<input className="gh-input" name="location" required minLength={2} maxLength={120} defaultValue={f.district} /></label>
            </div>
            <label className="gh-label">Note<input className="gh-input" name="note" maxLength={300} /></label>
            <label className="gh-label">Publish now?<select className="gh-select" name="publish"><option value="yes">Yes, show it to buyers</option><option value="no">No, save as a draft</option></select></label>
            <button className="gh-btn gh-btn-primary gh-btn-block" disabled={ctx.busy}>Save listing</button>
          </form>

          <h2 style={{ fontSize: '1.05rem' }}>My listings ({mine.length})</h2>
          {mine.map((l) => (
            <section key={l.id} className="gh-card">
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><strong>{cropName(snap, l.cropId)} · {l.quantity} {l.unit}</strong><Pill label={isStale(l, now) ? 'Stale: update it' : l.status} tone={isStale(l, now) ? 'warning' : STATUS_TONE[l.status]} /></div>
              <p className="gh-hint">{money(l.askingPesewasPerUnit, l.unit)} · {enquiryCountFor(snap.enquiries, l.id)} enquiries</p>
              {(l.status === 'draft' || l.status === 'active' || l.status === 'reserved' || l.status === 'expired') && (
                <form onSubmit={edit(l)} key={l.updatedAt}>
                  <div className="gh-grid-2">
                    <label className="gh-label">Quantity<input className="gh-input" name="quantity" inputMode="numeric" defaultValue={l.quantity} required /></label>
                    <label className="gh-label">Price (GHS)<input className="gh-input" name="price" inputMode="decimal" defaultValue={(l.askingPesewasPerUnit / 100).toFixed(2)} required /></label>
                    <label className="gh-label">Harvest date<input className="gh-input" name="harvestDate" type="date" defaultValue={l.harvestDate} required /></label>
                    <label className="gh-label">Note<input className="gh-input" name="note" defaultValue={l.note} maxLength={300} /></label>
                  </div>
                  <button className="gh-btn gh-btn-secondary" disabled={ctx.busy}>Save changes (refreshes the listing)</button>
                </form>
              )}
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                {l.status === 'draft' && move(l, 'active', 'Publish')}
                {l.status === 'active' && [move(l, 'reserved', 'Reserve', true), move(l, 'sold', 'Mark sold'), move(l, 'draft', 'Unpublish', true)]}
                {l.status === 'reserved' && [move(l, 'active', 'Reopen', true), move(l, 'sold', 'Mark sold')]}
                {l.status === 'expired' && move(l, 'active', 'Relist')}
                {l.status === 'hidden' && <span className="gh-hint">Hidden by FarmLink staff. Contact support to ask why.</span>}
              </div>
            </section>
          ))}

          <h2 style={{ fontSize: '1.05rem' }}>Enquiries ({enq.length})</h2>
          {enq.length === 0 && <p className="gh-hint">No enquiries yet.</p>}
          {enq.map((e) => {
            const l = snap.listings.find((x) => x.id === e.listingId);
            return (
              <section key={e.id} className="gh-card">
                <strong>{l ? cropName(snap, l.cropId) : 'Listing'} · wants {e.quantityWanted}</strong> <Pill label={e.status} tone={e.status === 'replied' ? 'success' : 'neutral'} />
                <p>{e.message}</p>
                {e.reply && <p><strong>You:</strong> {e.reply}</p>}
                {e.status === 'open' && (
                  <form onSubmit={reply(e.id)}>
                    <label className="gh-label">Your reply<input className="gh-input" name="reply" required maxLength={500} /></label>
                    <button className="gh-btn gh-btn-primary" disabled={ctx.busy}>Send reply</button>
                  </form>
                )}
                {e.status !== 'closed' && <button className="gh-btn gh-btn-secondary" style={{ marginTop: '0.5rem' }} disabled={ctx.busy} onClick={() => void ctx.run(() => farmService.closeEnquiry(e.id), 'Enquiry closed.')}>Close</button>}
              </section>
            );
          })}

          <form className="gh-card" onSubmit={record}>
            <h2>Farm records (private)</h2>
            <p className="gh-hint">Only you can see these. Staff cannot.</p>
            <div className="gh-grid-2">
              <label className="gh-label">Type<select className="gh-select" name="type"><option value="planting">Planting</option><option value="input_cost">Input cost</option><option value="harvest">Harvest</option><option value="sale">Sale</option></select></label>
              <label className="gh-label">Crop<select className="gh-select" name="cropId">{f.cropIds.map((c) => <option key={c} value={c}>{cropName(snap, c)}</option>)}</select></label>
              <label className="gh-label">Date<input className="gh-input" name="date" type="date" required /></label>
              <label className="gh-label">Amount in GHS (optional)<input className="gh-input" name="amount" inputMode="decimal" /></label>
            </div>
            <label className="gh-label">Note<input className="gh-input" name="note" maxLength={300} /></label>
            <button className="gh-btn gh-btn-secondary" disabled={ctx.busy}>Save record</button>
          </form>
          {snap.records.map((r) => <p key={r.id} className="gh-hint" style={{ margin: '0.25rem 0' }}>{formatAccraDate(r.date)} · {r.recordType.replace('_', ' ')} · {cropName(snap, r.cropId)}{r.amountPesewas ? ` · ${formatGHS(r.amountPesewas)}` : ''} · {r.note}</p>)}
        </>
      )}
    </>
  );
}

/* -------------------------------- enquiries -------------------------------- */

function EnquiriesPage({ ctx }: { ctx: Ctx }) {
  const { snap } = ctx;
  const me = snap.currentUser;
  if (me?.role !== 'buyer') return <EmptyState title="Buyers only" description="Sign in as a buyer to see your enquiries and saved listings." />;
  const mine = snap.enquiries.filter((e) => e.buyerUid === me.uid);
  const saved = snap.saved.map((s) => snap.listings.find((l) => l.id === s.listingId)).filter((l): l is Listing => !!l);
  return (
    <>
      <PageHeader title="My enquiries and saved listings" />
      <h2 style={{ fontSize: '1.05rem' }}>Enquiries</h2>
      {mine.length === 0 && <p className="gh-hint">You have not sent any enquiries.</p>}
      {mine.map((e) => {
        const l = snap.listings.find((x) => x.id === e.listingId);
        return (
          <section key={e.id} className="gh-card">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><Link to={`/listing/${e.listingId}`} style={{ fontWeight: 800 }}>{l ? cropName(snap, l.cropId) : 'Listing'} from {farmerName(snap, e.farmerId)}</Link><Pill label={e.status} tone={e.status === 'replied' ? 'success' : 'neutral'} /></div>
            <p>{e.message}</p>
            {e.reply && <p><strong>Farmer:</strong> {e.reply}</p>}
            {e.status !== 'closed' && <button className="gh-btn gh-btn-secondary" disabled={ctx.busy} onClick={() => void ctx.run(() => farmService.closeEnquiry(e.id), 'Enquiry closed.')}>Close enquiry</button>}
          </section>
        );
      })}
      <h2 style={{ fontSize: '1.05rem' }}>Saved listings</h2>
      {saved.length === 0 ? <p className="gh-hint">Nothing saved yet.</p> : <ul style={{ listStyle: 'none', padding: 0 }}>{saved.map((l) => <ListingCard key={l.id} l={l} ctx={ctx} />)}</ul>}
    </>
  );
}

/* ----------------------------------- admin ----------------------------------- */

function AdminPage({ ctx }: { ctx: Ctx }) {
  const { snap, now } = ctx;
  const me = snap.currentUser;
  const [reason, setReason] = useState('Checked by staff');
  if (me?.role !== 'moderator' && me?.role !== 'administrator') return <EmptyState title="Staff only" description="This area is for moderators and administrators." />;
  const isAdmin = me.role === 'administrator';
  const go = (fn: () => Promise<unknown>, ok: string) => void ctx.run(fn, ok);
  const btn = (label: string, fn: () => Promise<unknown>, ok: string, secondary = false) => (
    <button className={`gh-btn ${secondary ? 'gh-btn-secondary' : 'gh-btn-primary'}`} disabled={ctx.busy || !reason.trim()} onClick={() => go(fn, ok)}>{label}</button>
  );
  const stale = staleListings(snap.listings, now);
  const addPrice = (e: FormEvent<HTMLFormElement>) => {
    const d = fd(e);
    void ctx.run(async () => farmService.addMarketPrice({ cropId: val(d, 'cropId'), region: val(d, 'region'), market: val(d, 'market'), unit: val(d, 'unit') as Unit, pricePesewas: parseGHSToPesewas(val(d, 'price')), sourceId: val(d, 'sourceId'), observedOn: val(d, 'observedOn') }), 'Market price recorded.');
  };

  return (
    <>
      <PageHeader title="Admin and moderation" description="Every action below is written to the audit log with your reason." />
      <label className="gh-label">Reason recorded with your next action<input className="gh-input" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} /></label>

      <h2 style={{ fontSize: '1.05rem' }}>Farmer verification</h2>
      {snap.farmers.map((f) => (
        <div key={f.id} className="gh-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span><strong>{f.farmName}</strong> <Pill label={farmerBadge(f.verificationStatus).label} tone={farmerBadge(f.verificationStatus).tone} /></span>
          <span style={{ display: 'flex', gap: '0.5rem' }}>
            {f.verificationStatus !== 'verified' && btn('Verify', () => farmService.decideFarmer(f.id, 'verified', reason), 'Farmer verified.')}
            {f.verificationStatus === 'verified' && btn('Remove badge', () => farmService.decideFarmer(f.id, 'unverified', reason), 'Badge removed.', true)}
          </span>
        </div>
      ))}

      <h2 style={{ fontSize: '1.05rem' }}>Listing moderation</h2>
      <div style={{ marginBottom: '0.5rem' }}>{btn(`Expire ${stale.length} stale listing${stale.length === 1 ? '' : 's'}`, () => farmService.expireStaleListings(reason), 'Stale listings expired.', true)}</div>
      {snap.listings.filter((l) => l.status !== 'draft').map((l) => (
        <div key={l.id} className="gh-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span>{cropName(snap, l.cropId)} · {farmerName(snap, l.farmerId)} <Pill label={l.status} tone={STATUS_TONE[l.status]} /></span>
          {l.status === 'hidden' ? btn('Restore', () => farmService.moderateListing(l.id, 'active', reason), 'Listing restored.', true) : l.status !== 'sold' && btn('Hide', () => farmService.moderateListing(l.id, 'hidden', reason), 'Listing hidden.', true)}
        </div>
      ))}

      <form className="gh-card" onSubmit={addPrice}>
        <h2>Record a market price</h2>
        <div className="gh-grid-2">
          <label className="gh-label">Crop<select className="gh-select" name="cropId">{snap.crops.filter((c) => c.active).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label className="gh-label">Unit<select className="gh-select" name="unit">{UNITS.map((u) => <option key={u}>{u}</option>)}</select></label>
          <label className="gh-label">Region<select className="gh-select" name="region">{REGIONS.map((r) => <option key={r}>{r}</option>)}</select></label>
          <label className="gh-label">Market<input className="gh-input" name="market" required minLength={2} placeholder="Techiman" /></label>
          <label className="gh-label">Price (GHS)<input className="gh-input" name="price" inputMode="decimal" required /></label>
          <label className="gh-label">Date seen<input className="gh-input" name="observedOn" type="date" required /></label>
        </div>
        <label className="gh-label">Source<select className="gh-select" name="sourceId">{snap.sources.filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <button className="gh-btn gh-btn-primary" disabled={ctx.busy}>Record price</button>
      </form>

      {isAdmin && (
        <>
          <h2 style={{ fontSize: '1.05rem' }}>Crop catalogue</h2>
          <form className="gh-card" onSubmit={(e) => { const d = fd(e); void ctx.run(() => farmService.addCrop(val(d, 'name'), val(d, 'unit') as Unit), 'Crop added.'); }}>
            <div className="gh-grid-2">
              <label className="gh-label">New crop<input className="gh-input" name="name" required minLength={2} maxLength={60} /></label>
              <label className="gh-label">Usual unit<select className="gh-select" name="unit">{UNITS.map((u) => <option key={u}>{u}</option>)}</select></label>
            </div>
            <button className="gh-btn gh-btn-secondary" disabled={ctx.busy}>Add crop</button>
          </form>
          {snap.crops.map((c) => <div key={c.id} className="gh-card" style={{ display: 'flex', justifyContent: 'space-between' }}><span>{c.name} {!c.active && <Pill label="Hidden" tone="warning" />}</span><button className="gh-btn gh-btn-secondary" disabled={ctx.busy} onClick={() => go(() => farmService.setCropActive(c.id, !c.active), 'Crop updated.')}>{c.active ? 'Hide' : 'Show'}</button></div>)}

          <h2 style={{ fontSize: '1.05rem' }}>Price sources</h2>
          <form className="gh-card" onSubmit={(e) => { const d = fd(e); void ctx.run(() => farmService.addPriceSource(val(d, 'name'), val(d, 'kind') as PriceSourceKind), 'Source added.'); }}>
            <div className="gh-grid-2">
              <label className="gh-label">Source name<input className="gh-input" name="name" required minLength={2} maxLength={100} /></label>
              <label className="gh-label">Kind<select className="gh-select" name="kind"><option value="survey">Survey</option><option value="ministry">Ministry</option><option value="market_association">Market association</option><option value="community">Community</option></select></label>
            </div>
            <button className="gh-btn gh-btn-secondary" disabled={ctx.busy}>Add source</button>
          </form>
          {snap.sources.map((s) => <div key={s.id} className="gh-card" style={{ display: 'flex', justifyContent: 'space-between' }}><span>{s.name} <span className="gh-hint">({s.kind.replace('_', ' ')})</span> {!s.active && <Pill label="Retired" tone="warning" />}</span><button className="gh-btn gh-btn-secondary" disabled={ctx.busy} onClick={() => go(() => farmService.setSourceActive(s.id, !s.active), 'Source updated.')}>{s.active ? 'Retire' : 'Restore'}</button></div>)}

          <h2 style={{ fontSize: '1.05rem' }}>Accounts</h2>
          {snap.users.filter((u) => u.uid !== me.uid && u.role !== 'administrator').map((u) => (
            <div key={u.uid} className="gh-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
              <span>{u.displayName} <span className="gh-hint">({u.role})</span> {u.status === 'suspended' && <Pill label="Suspended" tone="danger" />}</span>
              {btn(u.status === 'active' ? 'Suspend' : 'Reactivate', () => farmService.setUserStatus(u.uid, u.status === 'active' ? 'suspended' : 'active', reason), 'Account updated.', true)}
            </div>
          ))}
        </>
      )}

      <h2 style={{ fontSize: '1.05rem' }}>Audit log</h2>
      {snap.actions.slice(0, 10).map((a) => <p key={a.id} className="gh-hint" style={{ margin: '0.25rem 0' }}>{formatAccraDate(a.createdAt)} · {a.actionType} · {a.targetCollection}/{a.targetId} · {a.reason}</p>)}
    </>
  );
}

/* ----------------------------------- shell ----------------------------------- */

const ROLE_LABEL: Record<FarmRole, string> = { farmer: 'Farmer', buyer: 'Buyer', moderator: 'Moderator', administrator: 'Administrator' };

function Workspace() {
  const [snap, setSnap] = useState<FarmSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const reload = useCallback(async () => setSnap(await farmService.loadSnapshot()), []);
  useEffect(() => {
    void reload();
  }, [reload]);

  const run = useCallback(
    async (fn: () => Promise<unknown>, ok: string) => {
      if (busy) return false;
      setBusy(true);
      setFeedback(null);
      try {
        await fn();
        await reload();
        setFeedback({ type: 'success', text: ok });
        return true;
      } catch (err) {
        setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Something went wrong. Please try again.' });
        return false;
      } finally {
        setBusy(false);
      }
    },
    [busy, reload]
  );

  if (!snap) return <LoadingState message="Loading FarmLink Ghana..." />;
  const me = snap.currentUser;
  const ctx: Ctx = { snap, now: new Date(), busy, run };
  const staff = me?.role === 'moderator' || me?.role === 'administrator';

  const nav: NavItem[] = [
    { to: '/', label: 'Market', icon: <Store size={18} />, primaryMobile: true },
    { to: '/prices', label: 'Prices', icon: <LineChart size={18} />, primaryMobile: true },
    ...(me?.role === 'farmer' ? [{ to: '/sell', label: 'Sell', icon: <Sprout size={18} />, primaryMobile: true }] : []),
    ...(me?.role === 'buyer' ? [{ to: '/enquiries', label: 'Enquiries', icon: <ShoppingBasket size={18} />, primaryMobile: true }] : []),
    ...(staff ? [{ to: '/admin', label: 'Admin', icon: <ShieldCheck size={18} />, adminOnly: true, primaryMobile: true }] : [])
  ];

  const headerActions: ReactNode =
    snap.dataMode === 'local-demo' ? (
      <label className="gh-hint">Demo role{' '}
        <select className="gh-select" aria-label="Demo role" value={me?.role ?? 'buyer'} onChange={async (e) => { farmService.switchDemoRole(e.target.value as FarmRole); await reload(); }}>
          {(Object.keys(ROLE_LABEL) as FarmRole[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </select>
      </label>
    ) : me ? <button className="gh-btn gh-btn-secondary" onClick={() => void farmService.signOut().then(reload)}>Sign out</button> : null;

  return (
    <AppShell
      appName="FarmLink Ghana"
      appShortMark="FL"
      subtitle="Farm produce, direct from farmers"
      roleLabel={me ? ROLE_LABEL[me.role] : 'Guest'}
      dataModeLabel={snap.dataMode === 'firebase' ? 'Live data' : 'Demo data on this device'}
      bannerNotice="FarmLink takes no payments, holds no money and cannot guarantee a sale or a buyer. Agree price and payment directly."
      navItems={nav}
      isAdmin={staff}
      headerActions={headerActions}
    >
      {feedback && <div className={`gh-alert ${feedback.type === 'success' ? 'gh-alert-success' : 'gh-alert-error'}`} role={feedback.type === 'error' ? 'alert' : 'status'}>{feedback.text}</div>}
      {snap.dataMode === 'firebase' && !me && <AuthPanel ctx={ctx} />}
      <Routes>
        <Route path="/" element={<MarketPage ctx={ctx} />} />
        <Route path="/listing/:id" element={<ListingPage ctx={ctx} />} />
        <Route path="/farmer/:id" element={<FarmerPage ctx={ctx} />} />
        <Route path="/prices" element={<PricesPage ctx={ctx} />} />
        <Route path="/sell" element={<SellPage ctx={ctx} />} />
        <Route path="/enquiries" element={<EnquiriesPage ctx={ctx} />} />
        <Route path="/admin" element={<AdminPage ctx={ctx} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  return (
    <Router>
      <Workspace />
    </Router>
  );
}

