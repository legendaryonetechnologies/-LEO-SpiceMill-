import { clsx, type ClassValue } from 'clsx';
import { format, parseISO, isValid } from 'date-fns';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(amount: number, symbol = '₹'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(safe);
  return `${symbol}${formatted}`;
}

export function formatNumber(value: number, maxDecimals = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(safe);
}

export function formatDate(dateStr?: string, pattern: 'dd MMM yyyy' | 'yyyy-MM-dd' = 'dd MMM yyyy'): string {
  if (!dateStr) return '—';
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return dateStr;
  return format(parsed, pattern);
}

export function formatDateTime(dateStr?: string): string {
  if (!dateStr) return '—';
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return dateStr;
  return format(parsed, 'dd MMM yyyy, hh:mm a');
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function toKg(qty: number, unit: 'kg' | 'g'): number {
  return unit === 'g' ? round2(qty / 1000) : round2(qty);
}

export function packSizeToKg(value: number, unit: 'g' | 'kg'): number {
  return unit === 'g' ? value / 1000 : value;
}

export function todayIso(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

export function nextRefCode(prefix: string, existingRefs: string[]): string {
  const year = new Date().getFullYear();
  const base = `${prefix}-${year}-`;
  let max = 0;
  for (const ref of existingRefs) {
    if (ref.startsWith(base)) {
      const num = parseInt(ref.slice(base.length), 10);
      if (Number.isFinite(num) && num > max) max = num;
    }
  }
  return `${base}${String(max + 1).padStart(3, '0')}`;
}
