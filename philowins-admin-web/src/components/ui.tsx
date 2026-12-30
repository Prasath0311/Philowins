import { useEffect, useState, type ReactNode } from 'react';
import { api, type AdminModuleKey, type AdminSellerRow } from '../api';
import philowinsBagLogo from '../assets/philowins-bag-logo.png';

export const inr = (n: number | null | undefined, digits = 0) =>
  n === null || n === undefined
    ? '—'
    : new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: digits,
      }).format(n || 0);

export const fmtDate = (d: string | null | undefined) => {
  if (!d) return '—';
  const parsed = Date.parse(d);
  if (Number.isFinite(parsed) && /^\d{4}-\d{2}-\d{2}/.test(String(d))) {
    return new Date(parsed).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  }
  return String(d);
};

export function BrandLogo({ compact = false, showSub = true }: { compact?: boolean; showSub?: boolean }) {
  return (
    <div className="brand-lockup" aria-label="Philowins">
      <img
        src={philowinsBagLogo}
        alt="Philowins Logo"
        className={`brand-bag${compact ? ' compact' : ''}`}
      />
      <div className="brand-text-col">
        <div className={`brand-word${compact ? ' compact' : ''}`}>Philowins</div>
        {!compact && showSub && <div className="brand-sub">Admin Central</div>}
      </div>
    </div>
  );
}

export function SellerAvatar({
  src,
  name,
  size = 38,
  onClick,
}: {
  src?: string | null;
  name?: string | null;
  size?: number;
  onClick?: () => void;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const initials = (name || 'S').trim().slice(0, 2).toUpperCase() || 'S';
  const showImage = Boolean(src && !failed);
  const fontSize = Math.max(11, Math.round(size * 0.35));

  return (
    <span
      className={`seller-avatar${onClick ? ' clickable' : ''}`}
      style={{ width: size, height: size, fontSize }}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      title={onClick ? 'View seller profile photo' : undefined}
    >
      {showImage ? (
        <img
          src={src || undefined}
          alt={`${name || 'Seller'} photo`}
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        initials
      )}
    </span>
  );
}

export function NavIcon({ name }: { name: AdminModuleKey }) {
  const paths: Record<AdminModuleKey, string> = {
    dashboard: 'M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z',
    sellers: 'M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3Zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3Zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5C15 14.17 10.33 13 8 13Zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5Z',
    products: 'M20 7h-4V5c0-1.1-.9-2-2-2h-4c-1.1 0-2 .9-2 2v2H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V9c0-1.1-.9-2-2-2Zm-10-2h4v2h-4V5Zm10 14H4V9h16v10Z',
    categories: 'M12 2 2 7l10 5 10-5-10-5Zm0 7.7L5.2 6.3 12 3.1l6.8 3.2L12 9.7ZM2 12l10 5 10-5v2.2l-10 5-10-5V12Zm0 5l10 5 10-5v2.2l-10 5-10-5V17Z',
    orders: 'M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2Zm10 0c-1.1 0-1.99.9-1.99 2S15.9 22 17 22s2-.9 2-2-.9-2-2-2ZM7.17 14.75l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49A1 1 0 0 0 20 4H5.21l-.94-2H1v2h2l3.6 7.59-1.35 2.44C4.52 15.37 5.48 17 7 17h12v-2H7.42a.25.25 0 0 1-.25-.25Z',
    customers: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4Zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4Z',
    payments: 'M20 4H4c-1.11 0-1.99.89-1.99 2L2 18c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V6c0-1.11-.89-2-2-2Zm0 14H4v-6h16v6Zm0-10H4V6h16v2Z',
    earnings: 'M11.8 10.9c-2.27-.59-3-1.2-3-2.15 0-1.09 1.01-1.85 2.7-1.85 1.78 0 2.44.85 2.5 2.1h2.21c-.07-1.72-1.12-3.3-3.21-3.81V3h-3v2.16c-1.94.42-3.5 1.68-3.5 3.61 0 2.31 1.91 3.46 4.7 4.13 2.5.6 3 1.48 3 2.41 0 .69-.49 1.79-2.7 1.79-2.06 0-2.87-.92-2.98-2.1h-2.2c.12 2.19 1.76 3.42 3.68 3.83V21h3v-2.15c1.95-.37 3.5-1.5 3.5-3.55 0-2.84-2.43-3.81-4.7-4.4Z',
    settlements: 'M12 2 3 7v2h18V7l-9-5ZM5 11v7H3v2h18v-2h-2v-7h-3v7h-2v-7h-4v7H8v-7H5Z',
    returns: 'M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8Z',
    promotions: 'M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4c-1.1 0-2 .9-2 2v7c0 .55.22 1.05.59 1.42l9 9c.36.36.86.58 1.41.58.55 0 1.05-.22 1.41-.59l7-7c.37-.36.59-.86.59-1.41 0-.55-.23-1.06-.59-1.42ZM5.5 7A1.5 1.5 0 1 1 7 5.5 1.5 1.5 0 0 1 5.5 7Z',
    reports: 'M5 9.2h3V19H5V9.2ZM10.6 5h2.8v14h-2.8V5Zm5.6 8H19v6h-2.8v-6Z',
    users: 'M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4Zm0 10.99h7c-.53 4.12-3.28 7.79-7 8.94V12H5V6.3l7-3.11v8.8Z',
    notifications: 'M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2Zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2Z',
    settings: 'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84a.48.48 0 0 0-.48.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.74 8.87a.48.48 0 0 0 .12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.47.47 0 0 0-.12-.61l-2.01-1.58ZM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6Z',
    activity_logs: 'M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6Zm2 16H8v-2h8v2Zm0-4H8v-2h8v2Zm-3-5V3.5L18.5 9H13Z',
  };
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d={paths[name]} />
    </svg>
  );
}

export function KpiCard({
  label,
  value,
  sub,
  tone = 'default',
  pendingTag,
  onClick,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: 'default' | 'good' | 'warn' | 'bad' | 'info';
  pendingTag?: string;
  onClick?: () => void;
}) {
  return (
    <div
      className={`card kpi tone-${tone}${onClick ? ' clickable' : ''}`}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
    >
      <div className="kpi-top">
        <span className="kpi-label">{label}</span>
        {pendingTag && <span className="chip muted">{pendingTag}</span>}
      </div>
      <div className="kpi-value">{value}</div>
      {sub && <div className="muted small kpi-sub">{sub}</div>}
    </div>
  );
}

export function isCodMode(paymentMode?: string | null): boolean {
  const m = String(paymentMode || '').trim().toLowerCase();
  return (
    m === 'cash' ||
    m === 'cod' ||
    m === 'cash on delivery' ||
    m === 'cashondelivery' ||
    m === 'cash_on_delivery'
  );
}

export function formatPaymentMode(paymentMode?: string | null): string {
  const raw = String(paymentMode || '').trim();
  if (!raw) return '—';
  if (isCodMode(raw)) return 'COD';
  return raw;
}

export function formatPaymentStatusLabel(
  value?: string | null,
  paymentMode?: string | null
): string {
  const raw = String(value || '').trim();
  const upper = raw.toUpperCase();
  if (isCodMode(paymentMode)) {
    if (!raw || upper === 'PAID' || upper === 'CONFIRMED' || upper === 'SUCCESS' || upper === 'COMPLETED') {
      return 'COD';
    }
    if (upper === 'PENDING') return 'COD Pending';
  }
  return upper === 'NOT_SUBMITTED' ? 'Not Submitted' : raw || '—';
}

export function StatusBadge({
  value,
  paymentMode,
}: {
  value: string;
  paymentMode?: string | null;
}) {
  const display = formatPaymentStatusLabel(value, paymentMode);
  const upper = String(display || '').trim().toUpperCase();
  let cls = 'muted';
  if (['ACTIVE', 'APPROVED', 'PAID', 'YES', 'PACKED', 'UP', 'LIVE', 'COMPLETED'].includes(upper)) cls = 'good';
  else if (['PENDING', 'COD PENDING', 'NOT PACKED', 'PARTIALLY PACKED', 'PARTIAL', 'WARN', 'READ_ONLY'].includes(upper)) cls = 'warn';
  else if (['INACTIVE', 'NO', 'DELETED', 'DOWN', 'BLOCKED', 'FAILED', 'REJECTED', 'SUSPENDED'].includes(upper)) cls = 'bad';
  else if (['MULTI-SELLER', 'COD'].includes(upper)) cls = 'info';
  return <span className={`chip ${cls}`}>{display}</span>;
}

export function RequirementNotice({
  title,
  body,
  tone = 'warn',
}: {
  title: string;
  body: string;
  tone?: 'warn' | 'info';
}) {
  return (
    <div className={`notice-box ${tone}`} role="note">
      <strong>{title}</strong>
      <div>{body}</div>
    </div>
  );
}

export function LoadingOrError({ loading, error }: { loading?: boolean; error?: string | null }) {
  return (
    <>
      {loading && <div className="loading-line">Loading marketplace data…</div>}
      {error && <div className="error">{error}</div>}
    </>
  );
}

export function TableFrame({
  children,
  pageIndex,
  pageSize,
  totalRecords,
  onPageChange,
  onPageSizeChange,
  loading,
}: {
  children: ReactNode;
  pageIndex: number;
  pageSize: number;
  totalRecords: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
  loading?: boolean;
}) {
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const start = totalRecords === 0 ? 0 : (pageIndex - 1) * pageSize + 1;
  const end = Math.min(totalRecords, pageIndex * pageSize);

  return (
    <div className="table-shell">
      <div className="table-scroll">{children}</div>
      <div className="table-pager-bar">
        <div className="pager-meta">
          <span>
            Showing <b>{start}</b>–<b>{end}</b> of <b>{totalRecords}</b> records
          </span>
          <label className="per-page-select">
            <span>Rows:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                onPageSizeChange(Number(e.target.value));
              }}
              aria-label="Rows per page"
            >
              {[10, 20, 50, 100].map((sz) => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="pager-btns">
          <button className="pager-nav-btn" disabled={loading || pageIndex <= 1} onClick={() => onPageChange(1)}>
            First
          </button>
          <button className="pager-nav-btn" disabled={loading || pageIndex <= 1} onClick={() => onPageChange(pageIndex - 1)}>
            ‹ Prev
          </button>
          <span className="pager-page">
            {pageIndex} of {totalPages}
          </span>
          <button className="pager-nav-btn pager-nav-primary" disabled={loading || pageIndex >= totalPages} onClick={() => onPageChange(pageIndex + 1)}>
            Next ›
          </button>
          <button className="pager-nav-btn" disabled={loading || pageIndex >= totalPages} onClick={() => onPageChange(totalPages)}>
            Last
          </button>
        </div>
      </div>
    </div>
  );
}

export function Drawer({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="drawer-back" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div>
            <h3>{title}</h3>
            {subtitle && <div className="muted small">{subtitle}</div>}
          </div>
          <button onClick={onClose} aria-label="Close panel">
            Close ✕
          </button>
        </div>
        <div className="drawer-body">{children}</div>
      </div>
    </div>
  );
}

let sellerOptionsPromise: Promise<AdminSellerRow[]> | null = null;
export function clearSellerOptionsCache(): void {
  sellerOptionsPromise = null;
}

function fetchSellerOptions(): Promise<AdminSellerRow[]> {
  if (!sellerOptionsPromise) {
    sellerOptionsPromise = api
      .sellerOptions()
      .then((res) => (res.items || []) as unknown as AdminSellerRow[])
      .catch((err) => {
        sellerOptionsPromise = null;
        throw err;
      });
  }
  return sellerOptionsPromise;
}

export function SellerSelect({
  value,
  onChange,
  label = 'Seller',
}: {
  value: string;
  onChange: (email: string) => void;
  label?: string;
}) {
  const [options, setOptions] = useState<AdminSellerRow[]>([]);

  useEffect(() => {
    let active = true;
    fetchSellerOptions()
      .then((items) => {
        if (active) setOptions(items);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const hasCurrent = !value || options.some((s) => s.email.toLowerCase() === value.toLowerCase());

  return (
    <label className="filter-field">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">All Sellers</option>
        {!hasCurrent && value && <option value={value}>{value}</option>}
        {options.map((s) => (
          <option key={s.email} value={s.email}>
            {s.userName ? `${s.userName} (${s.email})` : s.email}
          </option>
        ))}
      </select>
    </label>
  );
}
