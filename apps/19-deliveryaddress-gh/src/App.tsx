import {
  AppShell,
  ConfirmDialog,
  EmptyState,
  LoadingState,
  NavItem,
  PageHeader,
  StatCard,
  formatAccraDateTime
} from '@ghana-apps/core';
import {
  Building2,
  Camera,
  ClipboardList,
  Compass,
  Link2,
  MapPin,
  MessageSquareText,
  Navigation,
  PlusCircle,
  Settings,
  Share2,
  ShieldCheck
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { BrowserRouter, HashRouter, Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { isShareTokenActive } from './domain/shareAddressEngine';
import { AddressSnapshot, addressService } from './services/addressService';
import { AddressRole, SavedAddressRecord, ShareFieldSelection, SharedAddressSnapshot } from './types';

const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter;

function DeliveryWorkspace() {
  const navigate = useNavigate();
  const [role, setRole] = useState<AddressRole>('individual_user');
  const [snap, setSnap] = useState<AddressSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [selectedAddressId, setSelectedAddressId] = useState('addr-east-legon');

  // Add/edit form
  const [label, setLabel] = useState('');
  const [gps, setGps] = useState('GA-192-4401');
  const [area, setArea] = useState('Spintex Road');
  const [city, setCity] = useState('Accra');
  const [region, setRegion] = useState('Greater Accra');
  const [latStr, setLatStr] = useState('5.6350');
  const [lngStr, setLngStr] = useState('-0.1020');
  const [landmark, setLandmark] = useState('');
  const [building, setBuilding] = useState('');
  const [photoLink, setPhotoLink] = useState('');
  const [instructions, setInstructions] = useState('');

  // Share form
  const [expiryHours, setExpiryHours] = useState('24');
  const [shareFields, setShareFields] = useState<ShareFieldSelection>({
    shareGps: true,
    shareCoordinates: false,
    shareLandmark: true,
    shareBuilding: true,
    sharePhotoLink: false,
    shareInstructions: true
  });
  const [pendingRevokeToken, setPendingRevokeToken] = useState<string | null>(null);

  const reload = useCallback(async (r?: AddressRole) => {
    setLoading(true);
    try {
      const data = await addressService.loadSnapshot(r);
      setSnap(data);
      if (data.addresses[0] && !data.addresses.some((a) => a.id === selectedAddressId)) {
        setSelectedAddressId(data.addresses[0].id);
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Unable to load addresses.' });
    } finally {
      setLoading(false);
    }
  }, [selectedAddressId]);

  useEffect(() => {
    void reload(role);
  }, [reload, role]);

  if (loading || !snap) return <LoadingState message="Loading saved Ghana addresses…" />;

  const activeAddress: SavedAddressRecord | undefined =
    snap.addresses.find((a) => a.id === selectedAddressId) ?? snap.addresses[0];
  const isAdmin = snap.currentUser.role === 'administrator';

  const navItems: NavItem[] = [
    { to: '/', label: 'My Addresses', shortLabel: 'Addresses', icon: <MapPin size={18} />, primaryMobile: true },
    { to: '/add', label: 'Add Address', shortLabel: 'Add', icon: <PlusCircle size={18} />, primaryMobile: true },
    { to: '/share', label: 'Share Address', shortLabel: 'Share', icon: <Share2 size={18} />, primaryMobile: true },
    { to: '/links', label: 'Active Share Links', shortLabel: 'Links', icon: <Link2 size={18} />, primaryMobile: true },
    { to: `/address/${activeAddress?.id ?? 'addr-east-legon'}`, label: 'Address Details', icon: <ClipboardList size={18} /> },
    { to: '/gps', label: 'GhanaPost GPS', icon: <Compass size={18} /> },
    { to: '/coordinates', label: 'Coordinates', icon: <Navigation size={18} /> },
    { to: '/landmark', label: 'Landmark Notes', icon: <MapPin size={18} /> },
    { to: '/building', label: 'Building Description', icon: <Building2 size={18} /> },
    { to: '/photo', label: 'Entrance Photo Link', icon: <Camera size={18} /> },
    { to: '/instructions', label: 'Delivery Instructions', icon: <MessageSquareText size={18} /> },
    { to: '/settings', label: 'Settings & Privacy', icon: <Settings size={18} /> }
  ];

  async function handleAddAddress(e: FormEvent) {
    e.preventDefault();
    if (!snap || busy) return;
    const lat = Number.parseFloat(latStr);
    const lng = Number.parseFloat(lngStr);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      setFeedback({ type: 'error', text: 'Coordinates must be valid numbers.' });
      return;
    }
    setBusy(true);
    try {
      const saved = await addressService.saveAddress({
        ownerUid: snap.currentUser.uid,
        label,
        ghanaPostGps: gps,
        area,
        city,
        region,
        lat,
        lng,
        landmark,
        buildingDescription: building,
        entrancePhotoLink: photoLink || undefined,
        deliveryInstructions: instructions
      });
      setSelectedAddressId(saved.id);
      setLabel('');
      setLandmark('');
      setBuilding('');
      setPhotoLink('');
      setInstructions('');
      await reload();
      setFeedback({ type: 'success', text: `Saved address "${saved.label}" (${saved.ghanaPostGps}).` });
      navigate('/');
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateShare(e: FormEvent) {
    e.preventDefault();
    if (!snap || !activeAddress || busy) return;
    setBusy(true);
    try {
      const hrs = Number.parseInt(expiryHours, 10) || 24;
      const meta = await addressService.createShareLink({
        ownerUid: snap.currentUser.uid,
        address: activeAddress,
        selection: shareFields,
        expiryHours: hrs
      });
      await reload();
      setFeedback({
        type: 'success',
        text: `Created isolated share link token ${meta.token.slice(0, 12)}… expires in ${hrs}h.`
      });
      navigate('/links');
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Could not create link.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell
      appName="DeliveryAddress GH"
      appShortMark="DA"
      subtitle="GhanaPost GPS, Clear Landmarks & Single-Address Temporary Share Links"
      roleLabel={snap.currentUser.displayName}
      dataModeLabel={snap.dataMode === 'firebase' ? 'Firebase Spark' : 'Local Demo Data'}
      bannerNotice="Privacy guarantee: Each public courier link reads ONE isolated snapshot document and never exposes your other saved addresses."
      navItems={navItems}
      isAdmin={isAdmin}
      headerActions={
        <select
          aria-label="Switch demo role"
          className="gh-input"
          style={{ minHeight: '44px', width: 'auto', padding: '0.3rem 0.5rem' }}
          value={role}
          onChange={(e) => {
            setFeedback(null);
            setRole(e.target.value as AddressRole);
          }}
        >
          <option value="individual_user">Individual User (Akua)</option>
          <option value="business_user">Business Dispatch (Kofi)</option>
          <option value="administrator">Administrator (Support)</option>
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
            isAdmin ? (
              <div className="gh-alert gh-alert-warning">
                Administrators handle abuse &amp; revoked tokens only and never browse private saved addresses unnecessarily.
              </div>
            ) : (
              <section>
                <PageHeader title="My Saved Addresses" description="Organise home, work and family delivery drop-off points in Ghana." />
                <div className="gh-grid gh-grid-2" style={{ marginBottom: '1rem' }}>
                  <StatCard label="Saved Addresses" value={String(snap.addresses.length)} />
                  <StatCard label="Active Share Links" value={String(snap.shareTokens.filter((t) => !t.revoked).length)} tone="positive" />
                </div>
                {snap.addresses.map((addr) => (
                  <article key={addr.id} className="gh-card" style={{ marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                      <strong>{addr.label}</strong>
                      <span className="gh-badge gh-badge-blue">{addr.ghanaPostGps}</span>
                    </div>
                    <p style={{ margin: '0.35rem 0' }}>{addr.area}, {addr.city} — {addr.landmark}</p>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <Link className="gh-btn gh-btn-secondary" to={`/address/${addr.id}`}>Details</Link>
                      <button type="button" className="gh-btn gh-btn-primary" onClick={() => { setSelectedAddressId(addr.id); navigate('/share'); }}>
                        Share Temporary Link
                      </button>
                    </div>
                  </article>
                ))}
              </section>
            )
          }
        />

        <Route
          path="/add"
          element={
            <section>
              <PageHeader title="Add Delivery Address" description="Include GhanaPost GPS, landmark, building colour/gate, and rider instructions." />
              <form className="gh-card" onSubmit={(e) => void handleAddAddress(e)}>
                <div className="gh-grid gh-grid-2">
                  <input aria-label="Address label" className="gh-input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Label e.g. Mum's House Osu" required />
                  <input aria-label="GhanaPost GPS" className="gh-input" value={gps} onChange={(e) => setGps(e.target.value)} placeholder="GA-183-8164" required />
                  <input aria-label="Area" className="gh-input" value={area} onChange={(e) => setArea(e.target.value)} placeholder="Neighbourhood / Area" required />
                  <input aria-label="City" className="gh-input" value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" required />
                  <input aria-label="Region" className="gh-input" value={region} onChange={(e) => setRegion(e.target.value)} placeholder="Region" required />
                  <input aria-label="https entrance photo URL" className="gh-input" value={photoLink} onChange={(e) => setPhotoLink(e.target.value)} placeholder="Optional https:// gate photo URL" />
                  <input aria-label="Latitude" className="gh-input" value={latStr} onChange={(e) => setLatStr(e.target.value)} placeholder="Latitude" required />
                  <input aria-label="Longitude" className="gh-input" value={lngStr} onChange={(e) => setLngStr(e.target.value)} placeholder="Longitude" required />
                </div>
                <textarea aria-label="Landmark" rows={2} className="gh-input" style={{ marginTop: '0.6rem' }} value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder="Clear landmark directions (e.g. Second left after Melcom...)" required />
                <textarea aria-label="Building description" rows={2} className="gh-input" style={{ marginTop: '0.6rem' }} value={building} onChange={(e) => setBuilding(e.target.value)} placeholder="Wall colour, gate, floor..." required />
                <textarea aria-label="Delivery instructions" rows={2} className="gh-input" style={{ marginTop: '0.6rem' }} value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="Call/bell/reception instructions for courier..." required />
                <button type="submit" className="gh-btn gh-btn-primary" style={{ marginTop: '0.75rem' }} disabled={busy}>Save Address</button>
              </form>
            </section>
          }
        />

        <Route path="/address/:id" element={<AddressDetailView addresses={snap.addresses} />} />
        <Route path="/gps" element={<FieldFocusScreen title="GhanaPost GPS Codes" addresses={snap.addresses} field="ghanaPostGps" />} />
        <Route path="/coordinates" element={<FieldFocusScreen title="Map Coordinates" addresses={snap.addresses} field="coords" />} />
        <Route path="/landmark" element={<FieldFocusScreen title="Nearest Landmarks" addresses={snap.addresses} field="landmark" />} />
        <Route path="/building" element={<FieldFocusScreen title="Building Descriptions" addresses={snap.addresses} field="buildingDescription" />} />
        <Route path="/photo" element={<FieldFocusScreen title="Entrance Photo Links (https://)" addresses={snap.addresses} field="entrancePhotoLink" />} />
        <Route path="/instructions" element={<FieldFocusScreen title="Courier Delivery Instructions" addresses={snap.addresses} field="deliveryInstructions" />} />

        <Route
          path="/share"
          element={
            !activeAddress ? (
              <EmptyState title="No saved address selected" description="Save an address first before generating a share link." />
            ) : (
              <section>
                <PageHeader title="Share Address Temporarily" description="Generates an unguessable random token reading ONLY one isolated snapshot doc." />
                <form className="gh-card" onSubmit={(e) => void handleCreateShare(e)}>
                  <label className="gh-label" htmlFor="sh-addr">Address to Share</label>
                  <select id="sh-addr" className="gh-input" value={activeAddress.id} onChange={(e) => setSelectedAddressId(e.target.value)}>
                    {snap.addresses.map((a) => <option key={a.id} value={a.id}>{a.label} ({a.ghanaPostGps})</option>)}
                  </select>
                  <label className="gh-label" htmlFor="sh-exp" style={{ marginTop: '0.6rem' }}>Link Expiry (Hours)</label>
                  <select id="sh-exp" className="gh-input" value={expiryHours} onChange={(e) => setExpiryHours(e.target.value)}>
                    <option value="2">2 hours (Express Okada / Courier)</option>
                    <option value="24">24 hours (Same-day / Next-day)</option>
                    <option value="72">72 hours (Weekend parcel)</option>
                  </select>
                  <p className="gh-label" style={{ marginTop: '0.75rem' }}>Select ONLY fields courier may see:</p>
                  <div style={{ display: 'grid', gap: '0.4rem' }}>
                    {(
                      [
                        ['shareGps', 'GhanaPost GPS code'],
                        ['shareCoordinates', 'Exact lat/lng coordinates'],
                        ['shareLandmark', 'Landmark directions'],
                        ['shareBuilding', 'Building & gate description'],
                        ['sharePhotoLink', 'Entrance https:// photo link'],
                        ['shareInstructions', 'Delivery drop-off instructions']
                      ] as Array<[keyof ShareFieldSelection, string]>
                    ).map(([key, labelText]) => (
                      <label key={key} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minHeight: '44px' }}>
                        <input
                          type="checkbox"
                          checked={shareFields[key]}
                          onChange={(e) => setShareFields((prev) => ({ ...prev, [key]: e.target.checked }))}
                        />
                        {labelText}
                      </label>
                    ))}
                  </div>
                  <button type="submit" className="gh-btn gh-btn-primary" style={{ marginTop: '0.75rem' }} disabled={busy}>
                    Generate Unguessable Temporary Share Link
                  </button>
                </form>
              </section>
            )
          }
        />

        <Route
          path="/links"
          element={
            <section>
              <PageHeader title="Active & Revoked Share Links" description="Every temporary link can be opened cleanly as a courier view or revoked immediately." />
              {snap.shareTokens.map((tok) => {
                const active = isShareTokenActive(tok, Date.now());
                return (
                  <div key={tok.token} className="gh-card" style={{ marginBottom: '0.6rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                      <strong>{tok.addressLabel}</strong>
                      <span className={`gh-badge ${active ? 'gh-badge-green' : 'gh-badge-red'}`}>
                        {tok.revoked ? 'REVOKED' : active ? 'ACTIVE' : 'EXPIRED'}
                      </span>
                    </div>
                    <p className="gh-hint">Token: <code>{tok.token.slice(0, 14)}…</code> • Expires: {formatAccraDateTime(tok.expiresAt)}</p>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <Link className="gh-btn gh-btn-secondary" to={`/s/${tok.token}`}>Open Isolated Public Share Page</Link>
                      {!tok.revoked && (
                        <button type="button" className="gh-btn gh-btn-danger" onClick={() => setPendingRevokeToken(tok.token)}>
                          Revoke Access
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </section>
          }
        />

        <Route path="/s/:token" element={<PublicCourierSharePage />} />

        <Route
          path="/settings"
          element={
            <section>
              <PageHeader title="Settings, Privacy & Abuse Controls" description="Single-snapshot courier isolation & Ghana Act 843 compliance." />
              <div className="gh-card">
                <p><ShieldCheck size={16} /> <strong>No AI in MVP:</strong> Address fields &amp; share tokens are strictly user-controlled and deterministic.</p>
                <p><strong>Default Share Expiry:</strong> {snap.settings.defaultExpiryHours} hours.</p>
              </div>
            </section>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <ConfirmDialog
        open={pendingRevokeToken !== null}
        title="Revoke Temporary Share Link?"
        message="Any courier holding this link will immediately lose access to the shared snapshot."
        danger
        confirmLabel="Revoke Now"
        onCancel={() => setPendingRevokeToken(null)}
        onConfirm={async () => {
          if (!pendingRevokeToken) return;
          await addressService.revokeShareLink(pendingRevokeToken);
          setPendingRevokeToken(null);
          await reload();
        }}
      />
    </AppShell>
  );
}

function AddressDetailView({ addresses }: { addresses: SavedAddressRecord[] }) {
  const { id } = useParams();
  const addr = addresses.find((a) => a.id === id) ?? addresses[0];
  if (!addr) return <EmptyState title="Address unavailable" description="No saved addresses visible." />;
  return (
    <section>
      <PageHeader title={addr.label} description={`${addr.ghanaPostGps} • ${addr.area}, ${addr.city}`} />
      <div className="gh-card">
        <p><strong>Landmark:</strong> {addr.landmark}</p>
        <p><strong>Building:</strong> {addr.buildingDescription}</p>
        <p><strong>Instructions:</strong> {addr.deliveryInstructions}</p>
        <p><strong>Coordinates:</strong> {addr.lat}, {addr.lng}</p>
        {addr.entrancePhotoLink && <p><strong>Entrance photo:</strong> <code>{addr.entrancePhotoLink}</code></p>}
      </div>
    </section>
  );
}

function FieldFocusScreen({
  title,
  addresses,
  field
}: {
  title: string;
  addresses: SavedAddressRecord[];
  field: keyof SavedAddressRecord | 'coords';
}) {
  return (
    <section>
      <PageHeader title={title} description="Dedicated mobile field view for quick courier copy." />
      {addresses.length === 0 ? (
        <EmptyState title="No private addresses shown" description="Switch to Individual or Business User role to view saved addresses." />
      ) : (
        addresses.map((a) => (
          <div key={a.id} className="gh-card" style={{ marginBottom: '0.6rem' }}>
            <strong>{a.label}</strong>
            <p style={{ marginBottom: 0 }}>
              {field === 'coords' ? `${a.lat}, ${a.lng}` : String(a[field] ?? 'Not provided')}
            </p>
          </div>
        ))
      )}
    </section>
  );
}

function PublicCourierSharePage() {
  const { token } = useParams();
  const [snap, setSnap] = useState<SharedAddressSnapshot | null | undefined>(undefined);

  useEffect(() => {
    if (!token) return;
    void addressService.fetchPublicSharedSnapshot(token).then(setSnap);
  }, [token]);

  if (snap === undefined) return <LoadingState message="Loading single shared address snapshot…" />;
  if (!snap || !isShareTokenActive(snap, Date.now())) {
    return (
      <EmptyState
        title="Share Link Expired or Revoked"
        description="This temporary delivery address snapshot is no longer active."
      />
    );
  }
  return (
    <section>
      <PageHeader title={`Courier Drop-Off: ${snap.label}`} description={`Isolated Snapshot Only — Expires ${formatAccraDateTime(snap.expiresAt)}`} />
      <div className="gh-card">
        <p><strong>Area / City:</strong> {snap.area}, {snap.city}</p>
        {snap.ghanaPostGps && <p><strong>GhanaPost GPS:</strong> <code>{snap.ghanaPostGps}</code></p>}
        {snap.lat !== undefined && snap.lng !== undefined && <p><strong>Coordinates:</strong> {snap.lat}, {snap.lng}</p>}
        {snap.landmark && <p><strong>Landmark:</strong> {snap.landmark}</p>}
        {snap.buildingDescription && <p><strong>Building Description:</strong> {snap.buildingDescription}</p>}
        {snap.deliveryInstructions && <p><strong>Instructions:</strong> {snap.deliveryInstructions}</p>}
        {snap.entrancePhotoLink && <p><strong>Entrance Photo:</strong> <code>{snap.entrancePhotoLink}</code></p>}
      </div>
    </section>
  );
}

export default function App() {
  return (
    <Router>
      <DeliveryWorkspace />
    </Router>
  );
}
