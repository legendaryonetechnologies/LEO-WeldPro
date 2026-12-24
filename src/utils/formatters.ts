import { format, isValid, parseISO } from 'date-fns';

export function formatINR(amount: number, showDecimals = false): string {
  const value = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 2,
  }).format(value);
}

export function formatNumber(value: number, maxDecimals = 2): string {
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: maxDecimals,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatDateDisplay(isoDate: string | undefined, pattern: string = 'dd MMM yyyy'): string {
  if (!isoDate) return '—';
  const parsed = isoDate.length === 10 ? parseISO(`${isoDate}T00:00:00`) : parseISO(isoDate);
  if (!isValid(parsed)) return isoDate;
  return format(parsed, pattern);
}

export function formatDateTimeDisplay(isoDate: string | undefined): string {
  if (!isoDate) return '—';
  const parsed = parseISO(isoDate);
  if (!isValid(parsed)) return isoDate;
  return format(parsed, 'dd MMM yyyy, hh:mm a');
}

export function toIsoDateOnly(date = new Date()): string {
  return format(date, 'yyyy-MM-dd');
}

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function daysUntil(isoDate: string): number {
  const target = parseISO(isoDate.length === 10 ? `${isoDate}T00:00:00` : isoDate);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  if (!isValid(target)) return 999;
  return Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function cn(...inputs: Array<string | false | null | undefined>): string {
  return inputs.filter(Boolean).join(' ');
}
