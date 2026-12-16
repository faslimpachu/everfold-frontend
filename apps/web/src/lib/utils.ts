import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0, minimumFractionDigits: 0 });
// Paise always shown as two digits (₹1,617.30, never ₹1,617.3); whole rupees stay clean (₹599).
const inrPaise = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 2 });

export function formatINR(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '-';
  const n = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(n)) return '-';
  return Math.round(n * 100) % 100 === 0 ? inr.format(Math.round(n)) : inrPaise.format(n);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '-';
  return new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function formatDay(value: string | null | undefined): string {
  if (!value) return '-';
  return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function hexToChannels(hex: string | undefined | null): string | null {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) return null;
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

export function randomKey(length = 32): string {
  const bytes = new Uint8Array(length / 2);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** next/image can't optimise vector or animated uploads; everything else goes through the AVIF/WebP optimiser. */
export const skipOptimise = (url: string) => /\.(svg|gif)(\?|$)/i.test(url);

/**
 * A template's summary fields only. `/templates/<slug>/` also returns the whole design document, which client
 * cards never need (they fetch it on demand) and which would otherwise be serialised into every page's payload.
 */
export function templateSummary<T extends { id: number; name: string; slug: string; format_code: string }>(t: T) {
  const { document: _document, version: _version, ...rest } = t as T & { document?: unknown; version?: unknown };
  return rest as Omit<T, 'document' | 'version'>;
}
