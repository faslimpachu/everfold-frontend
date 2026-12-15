/**
 * Google Analytics 4 e-commerce events.
 *
 * Privacy rules (enforced here, not by callers):
 * - Nothing is sent unless NEXT_PUBLIC_GA4_ID is set AND the visitor accepted analytics cookies
 *   (gtag is only loaded after consent; see components/analytics.tsx).
 * - Only catalogue data is sent: product slug/name, variant, price, quantity, order number and totals.
 *   Never names, phone numbers, emails, addresses, OTPs, photos, design content or payment ids.
 * - `purchase` is sent once per order number per browser, so reloading the confirmation page cannot double-count.
 */
export const GA4_ID = process.env.NEXT_PUBLIC_GA4_ID || '';
export const CONSENT_KEY = 'everfold:analytics-consent';

export interface AnalyticsItem {
  item_id: string;
  item_name: string;
  item_variant?: string;
  item_category?: string;
  price?: number;
  quantity?: number;
  index?: number;
}

type Gtag = (...args: unknown[]) => void;

declare global {
  interface Window {
    gtag?: Gtag;
    dataLayer?: unknown[];
  }
}

export function hasConsent(): boolean {
  try {
    return typeof window !== 'undefined' && localStorage.getItem(CONSENT_KEY) === 'granted';
  } catch {
    return false;
  }
}

const FORBIDDEN = /phone|email|mobile|otp|address|name_full|customer|razorpay_|payment_id|signature|token/i;

/** Drops any parameter whose key looks personal, as a last line of defence against a careless caller. */
function scrub(params: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(params).filter(([k]) => !FORBIDDEN.test(k)));
}

/** Sends an event; if gtag.js is still loading (first page after consent) it retries for a few seconds. */
export function track(event: string, params: Record<string, unknown> = {}, attempt = 0): void {
  if (!GA4_ID || typeof window === 'undefined' || !hasConsent()) return;
  if (!window.gtag) {
    if (attempt < 10) window.setTimeout(() => track(event, params, attempt + 1), 500);
    return;
  }
  window.gtag('event', event, scrub(params));
}

export const money = (v: string | number | null | undefined) => Math.round(Number(v ?? 0) * 100) / 100;

export function trackPurchaseOnce(orderNumber: string, params: { value: number; tax?: number; shipping?: number; coupon?: string; items: AnalyticsItem[] }): void {
  if (!orderNumber) return;
  const key = `everfold:ga-purchase:${orderNumber}`;
  try {
    if (localStorage.getItem(key)) return;
  } catch {
    return; // without storage we cannot guarantee a single event; skip rather than double-count
  }
  if (!GA4_ID || !hasConsent()) return;
  track('purchase', { transaction_id: orderNumber, currency: 'INR', ...params });
  try {
    localStorage.setItem(key, '1');
  } catch {
    /* ignore */
  }
}
