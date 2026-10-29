import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';

export interface NavItem {
  to: string;
  label: string;
  shortLabel?: string;
  icon?: React.ReactNode;
  primaryMobile?: boolean;
  adminOnly?: boolean;
}

export interface AppShellProps {
  appName: string;
  appShortMark: string;
  subtitle: string;
  roleLabel: string;
  dataModeLabel: string;
  bannerNotice?: string;
  navItems: NavItem[];
  isAdmin?: boolean;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return online;
}

export function AppShell({
  appName,
  appShortMark,
  subtitle,
  roleLabel,
  dataModeLabel,
  bannerNotice,
  navItems,
  isAdmin = false,
  headerActions,
  children,
}: AppShellProps) {
  const online = useOnlineStatus();
  const [menuOpen, setMenuOpen] = useState(false);

  const visibleNav = navItems.filter((item) => !item.adminOnly || isAdmin);
  const mobileBottom = visibleNav.filter((item) => item.primaryMobile).slice(0, 4);

  return (
    <div className="gh-app-layout">
      <header className="gh-topbar">
        <div className="gh-brand">
          <span className="gh-brand-mark" aria-hidden="true">
            {appShortMark}
          </span>
          <div style={{ minWidth: 0 }}>
            <p className="gh-brand-title">{appName}</p>
            <p className="gh-brand-subtitle">{subtitle}</p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
          <span className="gh-badge gh-badge-green" title="Current user role">
            {roleLabel}
          </span>
          <span className="gh-badge gh-badge-blue" title="Backend connection mode">
            {dataModeLabel}
          </span>
          {headerActions}
          <button
            type="button"
            className="gh-btn gh-btn-secondary"
            aria-expanded={menuOpen}
            aria-label="Toggle all screens menu"
            onClick={() => setMenuOpen((prev) => !prev)}
            style={{ padding: '0.45rem 0.7rem' }}
          >
            {menuOpen ? 'Close' : 'All Screens'}
          </button>
        </div>
      </header>

      {!online && (
        <div className="gh-alert gh-alert-warning" role="status" style={{ margin: '0.5rem 0.9rem 0' }}>
          Offline mode active — viewing cached records. Pending changes sync when network returns.
        </div>
      )}

      {bannerNotice && (
        <div
          className="gh-alert gh-alert-info"
          role="note"
          style={{ margin: '0.5rem 0.9rem 0', fontSize: '0.82rem', padding: '0.55rem 0.85rem' }}
        >
          {bannerNotice}
        </div>
      )}

      {menuOpen && (
        <nav className="gh-drawer-nav" aria-label="All application screens">
          {visibleNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) => `gh-chip-link${isActive ? ' active' : ''}`}
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      )}

      <div className="gh-body-wrap">
        <aside className="gh-sidebar" aria-label="Desktop navigation">
          {visibleNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `gh-side-link${isActive ? ' active' : ''}`}
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </aside>

        <main className="gh-main" id="main-content">
          {children}
        </main>
      </div>

      <nav className="gh-bottom-nav" aria-label="Primary mobile navigation">
        {mobileBottom.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `gh-bottom-link${isActive ? ' active' : ''}`}
          >
            {item.icon}
            <span>{item.shortLabel ?? item.label}</span>
          </NavLink>
        ))}
        <button
          type="button"
          className={`gh-bottom-link${menuOpen ? ' active' : ''}`}
          onClick={() => setMenuOpen((prev) => !prev)}
          style={{ border: 'none', background: menuOpen ? 'var(--gh-primary-soft)' : 'transparent', cursor: 'pointer' }}
          aria-expanded={menuOpen}
        >
          <span style={{ fontWeight: 800, fontSize: '0.95rem' }}>☰</span>
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: '0.75rem',
        marginBottom: '1rem',
      }}
    >
      <div>
        <h1 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800 }}>{title}</h1>
        {description && (
          <p style={{ margin: '0.2rem 0 0', color: 'var(--gh-text-muted)', fontSize: '0.9rem' }}>
            {description}
          </p>
        )}
      </div>
      {actions && <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tone = 'default',
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: 'default' | 'positive' | 'danger' | 'warning';
}) {
  const colorMap: Record<string, string> = {
    default: 'var(--gh-text)',
    positive: 'var(--gh-primary)',
    danger: 'var(--gh-danger)',
    warning: 'var(--gh-warning)',
  };
  return (
    <div className="gh-card" style={{ marginBottom: 0 }}>
      <div className="gh-stat-label">{label}</div>
      <div className="gh-stat-value" style={{ color: colorMap[tone] }}>
        {value}
      </div>
      {hint && <div className="gh-hint" style={{ marginTop: '0.25rem' }}>{hint}</div>}
    </div>
  );
}

export function LoadingState({ message = 'Loading records...' }: { message?: string }) {
  return (
    <div className="gh-card" role="status" aria-live="polite" style={{ textAlign: 'center', padding: '2rem 1rem' }}>
      <p style={{ fontWeight: 700, margin: 0 }}>{message}</p>
      <p className="gh-hint" style={{ margin: '0.35rem 0 0' }}>Optimised for low-bandwidth Ghana networks</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="gh-card" style={{ textAlign: 'center', padding: '1.75rem 1rem' }}>
      <h2 style={{ fontSize: '1.05rem', margin: '0 0 0.35rem' }}>{title}</h2>
      <p className="gh-hint" style={{ margin: '0 0 1rem' }}>{description}</p>
      {action}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div className="gh-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="gh-confirm-title">
      <div className="gh-modal">
        <h2 id="gh-confirm-title" style={{ margin: '0 0 0.5rem', fontSize: '1.15rem' }}>
          {title}
        </h2>
        <p style={{ margin: '0 0 1.25rem', color: 'var(--gh-text-muted)', fontSize: '0.93rem' }}>
          {message}
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
          <button type="button" className="gh-btn gh-btn-secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className={`gh-btn ${danger ? 'gh-btn-danger' : 'gh-btn-primary'}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
