import type { StatusTone } from '../ui/motion';

const FULL_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function maskAccountNumber(accountNumber?: string | null): string {
  const clean = String(accountNumber || '').trim();
  if (!clean) return '-';
  if (clean.length <= 4) return clean;
  return `${'*'.repeat(Math.min(8, clean.length - 4))}${clean.slice(-4)}`;
}

export function formatBusinessDate(raw?: string | null): string {
  if (!raw) return '-';
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return String(raw);
  return dt.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatLongEstablishmentDate(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!m) return isoDate;
  const year = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  const day = Number(m[3]);
  const monthName = FULL_MONTHS[monthIdx];
  if (!monthName || day < 1 || day > 31) return isoDate;
  return `${String(day).padStart(2, '0')} ${monthName} ${year}`;
}

export function parseEstablishmentDateToIso(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const dt = new Date(trimmed);
  if (Number.isNaN(dt.getTime())) return null;
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function approvalStatusTone(status?: string | null): StatusTone {
  const normalized = String(status || '').trim().toLowerCase();
  if (normalized === 'approved') return 'success';
  if (normalized === 'rejected' || normalized === 'suspended') return 'danger';
  if (normalized === 'pending') return 'warning';
  return 'neutral';
}
