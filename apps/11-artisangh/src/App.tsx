import {
  AppShell,
  ConfirmDialog,
  EmptyState,
  LoadingState,
  NavItem,
  PageHeader,
  StatCard,
  formatAccraDate,
  formatGHS,
  parseGHSToPesewas
} from '@ghana-apps/core';
import { Briefcase, Home, Search, ShieldCheck, Wrench } from 'lucide-react';
import { FormEvent, ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { BrowserRouter, HashRouter, Link, Navigate, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  canReview,
  classifyProblem,
  compareQuotes,
  searchProfessionals,
  summariseRating,
  verificationBadge
} from './domain/jobEngine';
import { ArtisanSnapshot, artisanService } from './services/artisanService';
import { problemClassifierService } from './services/problemClassifierService';
import { ArtisanRole, BookingStatus, Quote, VerificationIdType } from './types';

/* ------------------------------ small pieces ------------------------------ */

const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter;

type Tone = 'neutral' | 'success' | 'warning' | 'danger';
const TONE_CLASS: Record<Tone, string> = {
  neutral: 'gh-badge',
  success: 'gh-badge gh-badge-green',
  warning: 'gh-badge gh-badge-amber',
  danger: 'gh-badge gh-badge-red'
};
const Pill = ({ label, tone = 'neutral' }: { label: string; tone?: Tone }) => <span className={TONE_CLASS[tone]}>{label}</span>;

const BOOKING_LABEL: Record<BookingStatus, string> = {
  booked: 'Booked',
  in_progress: 'In progress',
  completed_by_pro: 'Done, waiting for your confirmation',
  confirmed: 'Completed and confirmed',
  cancelled: 'Cancelled'
};

const fd = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return new FormData(e.currentTarget);
};
const val = (f: FormData, k: string) => String(f.get(k) ?? '').trim();

interface Ctx {
  snap: ArtisanSnapshot;
  busy: boolean;
  run: (fn: () => Promise<void>, ok: string) => Promise<boolean>;
}

const nameOf = (snap: ArtisanSnapshot, id: string) =>
  snap.professionals.find((p) => p.id === id)?.businessName ?? snap.users.find((u) => u.uid === id)?.displayName ?? 'Unknown';
const catName = (snap: ArtisanSnapshot, id: string) => snap.categories.find((c) => c.id === id)?.name ?? id;
const ratingFor = (snap: ArtisanSnapshot) => (pid: string) => summariseRating(snap.reviews.filter((r) => r.professionalId === pid));

/* -------------------------------- sign in -------------------------------- */

function AuthPanel({ ctx }: { ctx: Ctx }) {
  const [signUp, setSignUp] = useState(false);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    const f = fd(e);
    void ctx.run(
      () =>
        signUp
          ? artisanService.signUp(val(f, 'email'), val(f, 'password'), val(f, 'name'), val(f, 'role') as 'customer' | 'professional', val(f, 'city'))
          : artisanService.signIn(val(f, 'email'), val(f, 'password')),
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
            <label className="gh-label">City<input className="gh-input" name="city" required maxLength={120} /></label>
            <label className="gh-label">I am a
              <select className="gh-select" name="role"><option value="customer">Customer looking for help</option><option value="professional">Professional offering services</option></select>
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

/* ---------------------------------- home ---------------------------------- */

function HomePage({ ctx }: { ctx: Ctx }) {
  const { snap } = ctx;
  const [text, setText] = useState('');
  const [result, setResult] = useState<ReturnType<typeof classifyProblem> | null>(null);
  const navigate = useNavigate();
  const verified = snap.professionals.filter((p) => p.verificationStatus === 'verified').length;
  const done = snap.bookings.filter((b) => b.status === 'confirmed').length;

  const suggest = async () => setResult(await problemClassifierService.classify(text));

  return (
    <>
      <PageHeader title="Find a trusted professional" description="Electricians, plumbers, carpenters, mechanics, masons, cleaners and tailors across Ghana." />
      <div className="gh-grid-stats">
        <StatCard label="Verified professionals" value={String(verified)} />
        <StatCard label="Jobs completed" value={String(done)} />
        <StatCard label="Verified reviews" value={String(snap.reviews.filter((r) => r.status === 'visible').length)} />
      </div>

      <section className="gh-card" aria-labelledby="describe">
        <h2 id="describe">What needs fixing?</h2>
        <label className="gh-label" htmlFor="problem">Describe it in a few words</label>
        <textarea id="problem" className="gh-textarea" rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Example: my kitchen tap drips all night" />
        <button className="gh-btn gh-btn-primary" onClick={suggest} style={{ marginTop: '0.5rem' }}>Suggest a category</button>
        {result && (
          <div className={`gh-alert ${result.safetyCritical ? 'gh-alert-error' : 'gh-alert-info'}`} role="status" style={{ marginTop: '0.75rem' }}>
            <p style={{ margin: 0 }}>{result.message}</p>
            {result.categoryId && (
              <button className="gh-btn gh-btn-secondary" style={{ marginTop: '0.5rem' }} onClick={() => navigate(`/find?cat=${result.categoryId}`)}>
                Find a {catName(snap, result.categoryId)}
              </button>
            )}
          </div>
        )}
        <p className="gh-hint">This only suggests a category. It does not diagnose problems, and it never replaces a qualified professional.</p>
      </section>

      <h2 style={{ fontSize: '1.05rem' }}>Service categories</h2>
      <div className="gh-grid-2">
        {snap.categories.filter((c) => c.active).map((c) => (
          <Link key={c.id} to={`/find?cat=${c.id}`} className="gh-card" style={{ textDecoration: 'none', color: 'inherit', fontWeight: 700 }}>
            {c.name}
            <div className="gh-hint">{snap.professionals.filter((p) => p.categoryIds.includes(c.id) && p.verificationStatus !== 'suspended').length} listed</div>
          </Link>
        ))}
      </div>
    </>
  );
}

/* ----------------------------------- find ----------------------------------- */

function FindPage({ ctx }: { ctx: Ctx }) {
  const { snap } = ctx;
  const [params, setParams] = useSearchParams();
  const cat = params.get('cat') ?? '';
  const [area, setArea] = useState('');
  const [text, setText] = useState('');
  const results = useMemo(
    () => searchProfessionals(snap.professionals, { categoryId: cat || undefined, area, text }, ratingFor(snap)),
    [snap, cat, area, text]
  );
  const areas = useMemo(() => Array.from(new Set(snap.professionals.flatMap((p) => p.areas))).sort(), [snap.professionals]);

  return (
    <>
      <PageHeader title="Find a professional" description="Verified professionals are listed first. Everyone shows a clear verification status." />
      <div className="gh-card gh-grid-2">
        <label className="gh-label">Category
          <select className="gh-select" value={cat} onChange={(e) => setParams(e.target.value ? { cat: e.target.value } : {})}>
            <option value="">All categories</option>
            {snap.categories.filter((c) => c.active).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="gh-label">Area
          <select className="gh-select" value={area} onChange={(e) => setArea(e.target.value)}>
            <option value="">Anywhere</option>
            {areas.map((a) => <option key={a}>{a}</option>)}
          </select>
        </label>
        <label className="gh-label" style={{ gridColumn: '1 / -1' }}>Name or keyword
          <input className="gh-input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Example: wardrobe" />
        </label>
      </div>
      {results.length === 0 ? (
        <EmptyState title="No professionals match" description="Try a different area or category." />
      ) : (
        <ul className="gh-row-list" style={{ listStyle: 'none', padding: 0 }}>
          {results.map((p) => {
            const badge = verificationBadge(p.verificationStatus);
            return (
              <li key={p.id} className="gh-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <Link to={`/pro/${p.id}`} style={{ fontWeight: 800 }}>{p.businessName}</Link>
                  <Pill label={badge.label} tone={badge.tone} />
                </div>
                <p className="gh-hint" style={{ margin: '0.25rem 0' }}>{p.categoryIds.map((c) => catName(snap, c)).join(', ')} · {p.areas.join(', ')}</p>
                <p style={{ margin: 0 }}>{ratingFor(snap)(p.id).label}</p>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

/* --------------------------------- profile --------------------------------- */

function ProfilePage({ ctx }: { ctx: Ctx }) {
  const { snap } = ctx;
  const { id = '' } = useParams();
  const p = snap.professionals.find((x) => x.id === id);
  const me = snap.currentUser;
  if (!p) return <EmptyState title="Professional not found" description="This profile may have been removed." />;
  const badge = verificationBadge(p.verificationStatus);
  const reviews = snap.reviews.filter((r) => r.professionalId === p.id && r.status === 'visible');
  const suspended = p.verificationStatus === 'suspended';

  const askQuote = (e: FormEvent<HTMLFormElement>) => {
    const f = fd(e);
    void ctx.run(
      () => artisanService.requestQuote({ professionalId: p.id, categoryId: val(f, 'categoryId'), problem: val(f, 'problem'), area: val(f, 'area') }),
      'Quote requested. You will see the price under My jobs.'
    );
  };
  const complain = (e: FormEvent<HTMLFormElement>) => {
    const f = fd(e);
    void ctx.run(() => artisanService.fileComplaint('professional', p.id, val(f, 'reason')), 'Complaint sent to our moderators.');
  };

  return (
    <>
      <PageHeader title={p.businessName} description={`${p.categoryIds.map((c) => catName(snap, c)).join(', ')} · ${p.areas.join(', ')}`} actions={<Pill label={badge.label} tone={badge.tone} />} />
      <section className="gh-card">
        <p>{p.bio}</p>
        <p className="gh-hint">{badge.description}</p>
        <p>Phone: <a href={`tel:${p.phone.replace(/\s/g, '')}`}>{p.phone}</a></p>
        <p><strong>{ratingFor(snap)(p.id).label}</strong></p>
      </section>

      {me?.role === 'customer' && !suspended && (
        <form className="gh-card" onSubmit={askQuote}>
          <h2>Request a quote</h2>
          <label className="gh-label">Service
            <select className="gh-select" name="categoryId">{p.categoryIds.map((c) => <option key={c} value={c}>{catName(snap, c)}</option>)}</select>
          </label>
          <label className="gh-label">Area
            <select className="gh-select" name="area">{p.areas.map((a) => <option key={a}>{a}</option>)}</select>
          </label>
          <label className="gh-label">What needs doing?<textarea className="gh-textarea" name="problem" rows={3} required minLength={5} maxLength={1000} /></label>
          <button className="gh-btn gh-btn-primary gh-btn-block" disabled={ctx.busy}>Ask for a price</button>
        </form>
      )}
      {!me && <p className="gh-hint">Sign in as a customer to request a quote.</p>}

      <h2 style={{ fontSize: '1.05rem' }}>Verified reviews</h2>
      {reviews.length === 0 ? <p className="gh-hint">No reviews yet. Reviews appear only after a customer confirms a completed job.</p> : reviews.map((r) => (
        <div key={r.id} className="gh-card">
          <strong>{'★'.repeat(r.stars)}{'☆'.repeat(5 - r.stars)}</strong> <span className="gh-hint">{formatAccraDate(r.createdAt)} · verified job</span>
          <p style={{ margin: '0.25rem 0 0' }}>{r.text || 'No comment.'}</p>
        </div>
      ))}

      {me && me.uid !== p.id && (
        <form className="gh-card" onSubmit={complain}>
          <h2>Report a problem</h2>
          <label className="gh-label">What happened?<textarea className="gh-textarea" name="reason" rows={2} required minLength={5} maxLength={1000} /></label>
          <button className="gh-btn gh-btn-secondary" disabled={ctx.busy}>Send complaint</button>
        </form>
      )}
    </>
  );
}

/* ----------------------------------- jobs ----------------------------------- */

function QuoteCard({ q, ctx }: { q: Quote; ctx: Ctx }) {
  const { snap } = ctx;
  return (
    <div className="gh-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
        <Link to={`/pro/${q.professionalId}`} style={{ fontWeight: 800 }}>{nameOf(snap, q.professionalId)}</Link>
        <Pill label={q.status} tone={q.status === 'accepted' ? 'success' : q.status === 'declined' ? 'danger' : 'neutral'} />
      </div>
      {q.amountPesewas ? <p style={{ margin: '0.25rem 0', fontSize: '1.2rem', fontWeight: 800 }}>{formatGHS(q.amountPesewas)}</p> : <p className="gh-hint">Waiting for a price.</p>}
      {q.note && <p className="gh-hint">{q.note}</p>}
      {q.status === 'quoted' && (
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="gh-btn gh-btn-primary" disabled={ctx.busy} onClick={() => void ctx.run(() => artisanService.decideQuote(q.id, 'accepted'), 'Quote accepted and job booked.')}>Accept and book</button>
          <button className="gh-btn gh-btn-secondary" disabled={ctx.busy} onClick={() => void ctx.run(() => artisanService.decideQuote(q.id, 'declined'), 'Quote declined.')}>Decline</button>
        </div>
      )}
    </div>
  );
}

function JobsPage({ ctx }: { ctx: Ctx }) {
  const { snap } = ctx;
  const me = snap.currentUser;
  const [confirmId, setConfirmId] = useState<string | null>(null);
  if (me?.role !== 'customer') return <EmptyState title="Customers only" description="Sign in as a customer to see your quotes and jobs." />;
  const mine = snap.quotes.filter((q) => q.customerUid === me.uid);
  const groups = new Map<string, Quote[]>();
  mine.forEach((q) => groups.set(`${q.problem}|${q.area}`, [...(groups.get(`${q.problem}|${q.area}`) ?? []), q]));
  const bookings = snap.bookings.filter((b) => b.customerUid === me.uid);

  const review = (bookingId: string) => (e: FormEvent<HTMLFormElement>) => {
    const f = fd(e);
    void ctx.run(() => artisanService.submitReview(bookingId, Number(val(f, 'stars')), val(f, 'text')), 'Thank you. Your verified review is posted.');
  };

  return (
    <>
      <PageHeader title="My quotes and jobs" description="Compare prices, book, then confirm when the work is done." />
      <h2 style={{ fontSize: '1.05rem' }}>Quotes</h2>
      {groups.size === 0 && <EmptyState title="No quotes yet" description="Find a professional and ask for a price." />}
      {Array.from(groups.entries()).map(([key, qs]) => {
        const rows = compareQuotes(qs);
        return (
          <section key={key} className="gh-card" aria-label={`Quotes for ${qs[0].problem}`}>
            <h3 style={{ margin: 0 }}>{qs[0].problem}</h3>
            <p className="gh-hint">{catName(snap, qs[0].categoryId)} · {qs[0].area}</p>
            {rows.length >= 2 && (
              <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '0.75rem' }}>
                <caption className="gh-hint" style={{ textAlign: 'left' }}>Quote comparison (lowest first)</caption>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.quote.id} style={{ borderTop: '1px solid var(--gh-border)' }}>
                      <td style={{ padding: '0.4rem 0' }}>{nameOf(snap, r.quote.professionalId)}</td>
                      <td><strong>{formatGHS(r.amountPesewas)}</strong></td>
                      <td>{r.isLowest ? <Pill label="Lowest" tone="success" /> : `+${r.extraPercent}%`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {qs.map((q) => <QuoteCard key={q.id} q={q} ctx={ctx} />)}
          </section>
        );
      })}

      <h2 style={{ fontSize: '1.05rem' }}>Jobs</h2>
      {bookings.length === 0 && <p className="gh-hint">Accepted quotes become jobs here.</p>}
      {bookings.map((b) => (
        <section key={b.id} className="gh-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
            <strong>{nameOf(snap, b.professionalId)}</strong>
            <Pill label={BOOKING_LABEL[b.status]} tone={b.status === 'confirmed' ? 'success' : b.status === 'cancelled' ? 'danger' : 'warning'} />
          </div>
          <p style={{ margin: '0.25rem 0' }}>Agreed price: <strong>{formatGHS(b.agreedPesewas)}</strong></p>
          {b.status === 'booked' && <button className="gh-btn gh-btn-secondary" disabled={ctx.busy} onClick={() => void ctx.run(() => artisanService.advanceBooking(b.id, 'cancelled'), 'Job cancelled.')}>Cancel job</button>}
          {b.status === 'completed_by_pro' && <button className="gh-btn gh-btn-primary" disabled={ctx.busy} onClick={() => setConfirmId(b.id)}>Confirm the job is done</button>}
          {canReview(b, me.uid, snap.reviews) && (
            <form onSubmit={review(b.id)} style={{ marginTop: '0.75rem' }}>
              <h3 style={{ margin: 0 }}>Leave a verified review</h3>
              <label className="gh-label">Stars
                <select className="gh-select" name="stars" defaultValue="5">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n}</option>)}</select>
              </label>
              <label className="gh-label">Comment<input className="gh-input" name="text" maxLength={500} /></label>
              <button className="gh-btn gh-btn-primary" disabled={ctx.busy}>Post review</button>
            </form>
          )}
        </section>
      ))}
      <ConfirmDialog
        open={confirmId !== null}
        title="Confirm the job is complete?"
        message="Only confirm when the work is finished and you are satisfied. This lets you leave a verified review."
        confirmLabel="Yes, it is complete"
        busy={ctx.busy}
        onCancel={() => setConfirmId(null)}
        onConfirm={() => {
          const id = confirmId;
          setConfirmId(null);
          if (id) void ctx.run(() => artisanService.advanceBooking(id, 'confirmed'), 'Job confirmed.');
        }}
      />
    </>
  );
}

/* -------------------------------- dashboard -------------------------------- */

function DashboardPage({ ctx }: { ctx: Ctx }) {
  const { snap } = ctx;
  const me = snap.currentUser;
  if (me?.role !== 'professional') return <EmptyState title="Professionals only" description="Sign in as a professional to manage your profile and jobs." />;
  const p = snap.professionals.find((x) => x.id === me.uid);
  const rec = snap.verifications.find((v) => v.id === me.uid);
  const requests = snap.quotes.filter((q) => q.professionalId === me.uid && q.status === 'requested');
  const jobs = snap.bookings.filter((b) => b.professionalId === me.uid);

  const saveProfile = (e: FormEvent<HTMLFormElement>) => {
    const f = fd(e);
    const categoryIds = f.getAll('categoryIds').map(String);
    void ctx.run(
      () => artisanService.saveProfile({ businessName: val(f, 'businessName'), bio: val(f, 'bio'), categoryIds, areas: val(f, 'areas').split(',').map((a) => a.trim()).filter(Boolean), phone: val(f, 'phone') }),
      'Profile saved.'
    );
  };
  const sendDocs = (e: FormEvent<HTMLFormElement>) => {
    const f = fd(e);
    void ctx.run(() => artisanService.submitVerification(val(f, 'idType') as VerificationIdType, val(f, 'note')), 'Documents sent for verification.');
  };
  const price = (quoteId: string) => (e: FormEvent<HTMLFormElement>) => {
    const f = fd(e);
    void ctx.run(async () => artisanService.respondToQuote(quoteId, parseGHSToPesewas(val(f, 'amount')), val(f, 'note')), 'Quote sent.');
  };
  const badge = p ? verificationBadge(p.verificationStatus) : null;

  return (
    <>
      <PageHeader title="Professional dashboard" description="Your profile, verification, requests and jobs." actions={badge && <Pill label={badge.label} tone={badge.tone} />} />
      <form className="gh-card" onSubmit={saveProfile} key={p?.updatedAt ?? 'new'}>
        <h2>{p ? 'Business profile' : 'Set up your business profile'}</h2>
        <label className="gh-label">Business name<input className="gh-input" name="businessName" defaultValue={p?.businessName} required minLength={2} maxLength={120} /></label>
        <label className="gh-label">About your work<textarea className="gh-textarea" name="bio" rows={3} defaultValue={p?.bio} maxLength={600} /></label>
        <fieldset style={{ border: 0, padding: 0 }}>
          <legend className="gh-label">Services you offer</legend>
          {snap.categories.filter((c) => c.active).map((c) => (
            <label key={c.id} style={{ display: 'inline-flex', gap: '0.35rem', marginRight: '1rem', minHeight: 44, alignItems: 'center' }}>
              <input type="checkbox" name="categoryIds" value={c.id} defaultChecked={p?.categoryIds.includes(c.id)} /> {c.name}
            </label>
          ))}
        </fieldset>
        <label className="gh-label">Areas you work in (comma separated)<input className="gh-input" name="areas" defaultValue={p?.areas.join(', ')} required placeholder="Madina, Adenta" /></label>
        <label className="gh-label">Phone<input className="gh-input" name="phone" type="tel" defaultValue={p?.phone} required minLength={7} maxLength={24} /></label>
        <button className="gh-btn gh-btn-primary" disabled={ctx.busy}>Save profile</button>
      </form>

      {p && (
        <section className="gh-card">
          <h2>Verification</h2>
          <p>{badge?.description}</p>
          {rec ? <p className="gh-hint">Documents sent {formatAccraDate(rec.createdAt)}. Status: {rec.status}.</p> : (
            <form onSubmit={sendDocs}>
              <label className="gh-label">ID type
                <select className="gh-select" name="idType"><option value="ghana_card">Ghana Card</option><option value="drivers_licence">Driver’s licence</option><option value="business_registration">Business registration</option></select>
              </label>
              <label className="gh-label">Note for the verification desk<input className="gh-input" name="note" required minLength={3} maxLength={300} /></label>
              <p className="gh-hint">Do not type your ID number here. Staff will contact you for documents.</p>
              <button className="gh-btn gh-btn-secondary" disabled={ctx.busy}>Submit for verification</button>
            </form>
          )}
        </section>
      )}

      <h2 style={{ fontSize: '1.05rem' }}>Requests waiting for your price ({requests.length})</h2>
      {requests.length === 0 && <p className="gh-hint">No new requests.</p>}
      {requests.map((q) => (
        <form key={q.id} className="gh-card" onSubmit={price(q.id)}>
          <strong>{q.problem}</strong>
          <p className="gh-hint">{catName(snap, q.categoryId)} · {q.area} · from {nameOf(snap, q.customerUid)}</p>
          <label className="gh-label">Your price (GHS)<input className="gh-input" name="amount" inputMode="decimal" required placeholder="150.00" /></label>
          <label className="gh-label">Note (what is included)<input className="gh-input" name="note" maxLength={300} /></label>
          <button className="gh-btn gh-btn-primary" disabled={ctx.busy}>Send quote</button>
        </form>
      ))}

      <h2 style={{ fontSize: '1.05rem' }}>Jobs</h2>
      {jobs.length === 0 && <p className="gh-hint">Accepted quotes appear here.</p>}
      {jobs.map((b) => (
        <section key={b.id} className="gh-card">
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><strong>{nameOf(snap, b.customerUid)}</strong><Pill label={BOOKING_LABEL[b.status]} tone="warning" /></div>
          <p style={{ margin: '0.25rem 0' }}>Agreed: <strong>{formatGHS(b.agreedPesewas)}</strong></p>
          {b.status === 'booked' && (
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button className="gh-btn gh-btn-primary" disabled={ctx.busy} onClick={() => void ctx.run(() => artisanService.advanceBooking(b.id, 'in_progress'), 'Job started.')}>Start job</button>
              <button className="gh-btn gh-btn-secondary" disabled={ctx.busy} onClick={() => void ctx.run(() => artisanService.advanceBooking(b.id, 'cancelled'), 'Job cancelled.')}>Cancel</button>
            </div>
          )}
          {b.status === 'in_progress' && <button className="gh-btn gh-btn-primary" disabled={ctx.busy} onClick={() => void ctx.run(() => artisanService.advanceBooking(b.id, 'completed_by_pro'), 'Marked as done. The customer must confirm.')}>Mark as done</button>}
        </section>
      ))}
    </>
  );
}

/* ----------------------------------- admin ----------------------------------- */

function AdminPage({ ctx }: { ctx: Ctx }) {
  const { snap } = ctx;
  const me = snap.currentUser;
  const [reason, setReason] = useState('Checked by staff');
  if (me?.role !== 'moderator' && me?.role !== 'administrator') return <EmptyState title="Staff only" description="This area is for moderators and administrators." />;
  const isAdmin = me.role === 'administrator';
  const pendingV = snap.verifications.filter((v) => v.status === 'pending');
  const openC = snap.complaints.filter((c) => c.status === 'open');
  const go = (fn: () => Promise<void>, ok: string) => void ctx.run(fn, ok);
  const btn = (label: string, fn: () => Promise<void>, ok: string, secondary = false) => (
    <button className={`gh-btn ${secondary ? 'gh-btn-secondary' : 'gh-btn-primary'}`} disabled={ctx.busy || !reason.trim()} onClick={() => go(fn, ok)}>{label}</button>
  );

  return (
    <>
      <PageHeader title="Admin and moderation" description="Every action below is written to the audit log." />
      <label className="gh-label">Reason recorded with your next action
        <input className="gh-input" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
      </label>

      <h2 style={{ fontSize: '1.05rem' }}>Verification queue ({pendingV.length})</h2>
      {pendingV.length === 0 && <p className="gh-hint">Nothing waiting.</p>}
      {pendingV.map((v) => (
        <div key={v.id} className="gh-card">
          <strong>{nameOf(snap, v.professionalId)}</strong>
          <p className="gh-hint">{v.idType.replace('_', ' ')} · {v.referenceNote}</p>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {btn('Approve', () => artisanService.decideVerification(v.id, 'approved', reason), 'Professional verified.')}
            {btn('Reject', () => artisanService.decideVerification(v.id, 'rejected', reason), 'Verification rejected.', true)}
          </div>
        </div>
      ))}

      <h2 style={{ fontSize: '1.05rem' }}>Complaints ({openC.length})</h2>
      {openC.length === 0 && <p className="gh-hint">No open complaints.</p>}
      {openC.map((c) => (
        <div key={c.id} className="gh-card">
          <strong>{c.targetType}: {nameOf(snap, c.targetId)}</strong>
          <p>{c.reason}</p>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {btn('Resolve', () => artisanService.resolveComplaint(c.id, 'resolved', reason), 'Complaint resolved.')}
            {btn('Dismiss', () => artisanService.resolveComplaint(c.id, 'dismissed', reason), 'Complaint dismissed.', true)}
          </div>
        </div>
      ))}

      <h2 style={{ fontSize: '1.05rem' }}>Review moderation</h2>
      {snap.reviews.length === 0 && <p className="gh-hint">No reviews.</p>}
      {snap.reviews.map((r) => (
        <div key={r.id} className="gh-card">
          <strong>{'★'.repeat(r.stars)}</strong> for {nameOf(snap, r.professionalId)} <Pill label={r.status} tone={r.status === 'visible' ? 'success' : 'danger'} />
          <p>{r.text || 'No comment.'}</p>
          {btn(r.status === 'visible' ? 'Hide' : 'Show again', () => artisanService.setReviewStatus(r.id, r.status === 'visible' ? 'hidden' : 'visible', reason), 'Review updated.', true)}
        </div>
      ))}

      {isAdmin && (
        <>
          <h2 style={{ fontSize: '1.05rem' }}>Service categories</h2>
          {snap.categories.map((c) => (
            <div key={c.id} className="gh-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>{c.name} {c.active ? '' : <Pill label="Hidden" tone="warning" />}</span>
              <button className="gh-btn gh-btn-secondary" disabled={ctx.busy} onClick={() => go(() => artisanService.setCategoryActive(c.id, !c.active), 'Category updated.')}>{c.active ? 'Hide' : 'Show'}</button>
            </div>
          ))}
          <h2 style={{ fontSize: '1.05rem' }}>Accounts</h2>
          {snap.users.filter((u) => u.uid !== me.uid && u.role !== 'administrator').map((u) => (
            <div key={u.uid} className="gh-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
              <span>{u.displayName} <span className="gh-hint">({u.role})</span> {u.status === 'suspended' && <Pill label="Suspended" tone="danger" />}</span>
              {btn(u.status === 'active' ? 'Suspend' : 'Reactivate', () => artisanService.setUserStatus(u.uid, u.status === 'active' ? 'suspended' : 'active', reason), 'Account updated.', true)}
            </div>
          ))}
        </>
      )}

      <h2 style={{ fontSize: '1.05rem' }}>Audit log</h2>
      {snap.actions.slice(0, 10).map((a) => (
        <p key={a.id} className="gh-hint" style={{ margin: '0.25rem 0' }}>{formatAccraDate(a.createdAt)} · {a.actionType} · {a.targetCollection}/{a.targetId} · {a.reason}</p>
      ))}
    </>
  );
}

/* ----------------------------------- shell ----------------------------------- */

const ROLE_LABEL: Record<ArtisanRole, string> = { customer: 'Customer', professional: 'Professional', moderator: 'Moderator', administrator: 'Administrator' };

function Workspace() {
  const [snap, setSnap] = useState<ArtisanSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const reload = useCallback(async () => setSnap(await artisanService.loadSnapshot()), []);
  useEffect(() => {
    void reload();
  }, [reload]);

  const run = useCallback(
    async (fn: () => Promise<void>, ok: string) => {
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

  if (!snap) return <LoadingState message="Loading ArtisanGH..." />;
  const me = snap.currentUser;
  const ctx: Ctx = { snap, busy, run };
  const staff = me?.role === 'moderator' || me?.role === 'administrator';

  const nav: NavItem[] = [
    { to: '/', label: 'Home', icon: <Home size={18} />, primaryMobile: true },
    { to: '/find', label: 'Find', icon: <Search size={18} />, primaryMobile: true },
    ...(me?.role === 'customer' ? [{ to: '/jobs', label: 'My jobs', icon: <Briefcase size={18} />, primaryMobile: true }] : []),
    ...(me?.role === 'professional' ? [{ to: '/dashboard', label: 'Dashboard', icon: <Wrench size={18} />, primaryMobile: true }] : []),
    ...(staff ? [{ to: '/admin', label: 'Admin', icon: <ShieldCheck size={18} />, adminOnly: true, primaryMobile: true }] : [])
  ];

  const headerActions: ReactNode =
    snap.dataMode === 'local-demo' ? (
      <label className="gh-hint">
        Demo role{' '}
        <select
          className="gh-select"
          aria-label="Demo role"
          value={me?.role ?? 'customer'}
          onChange={async (e) => {
            artisanService.switchDemoRole(e.target.value as ArtisanRole);
            await reload();
          }}
        >
          {(Object.keys(ROLE_LABEL) as ArtisanRole[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </select>
      </label>
    ) : me ? (
      <button className="gh-btn gh-btn-secondary" onClick={() => void artisanService.signOut().then(reload)}>Sign out</button>
    ) : null;

  return (
    <AppShell
      appName="ArtisanGH"
      appShortMark="AG"
      subtitle="Trusted professionals, clear prices"
      roleLabel={me ? ROLE_LABEL[me.role] : 'Guest'}
      dataModeLabel={snap.dataMode === 'firebase' ? 'Live data' : 'Demo data on this device'}
      bannerNotice="ArtisanGH does not take payments. Agree the price and how you will pay directly with the professional."
      navItems={nav}
      isAdmin={staff}
      headerActions={headerActions}
    >
      {feedback && <div className={`gh-alert ${feedback.type === 'success' ? 'gh-alert-success' : 'gh-alert-error'}`} role={feedback.type === 'error' ? 'alert' : 'status'}>{feedback.text}</div>}
      {snap.dataMode === 'firebase' && !me && <AuthPanel ctx={ctx} />}
      <Routes>
        <Route path="/" element={<HomePage ctx={ctx} />} />
        <Route path="/find" element={<FindPage ctx={ctx} />} />
        <Route path="/pro/:id" element={<ProfilePage ctx={ctx} />} />
        <Route path="/jobs" element={<JobsPage ctx={ctx} />} />
        <Route path="/dashboard" element={<DashboardPage ctx={ctx} />} />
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

export type { Quote };
