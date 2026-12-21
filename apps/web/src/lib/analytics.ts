/**
 * Shop events for Google Analytics 4 and the Meta Pixel (Facebook and Instagram ads).
 *
 * Privacy rules (enforced here, not by callers):
 * - Nothing is sent unless a tool is configured AND the visitor chose "Allow" in the cookie banner
 *   (neither script is even downloaded before that; see components/analytics.tsx).
 * - No advanced matching: Meta never receives emails, phone numbers or names from this site.
 * - Only catalogue data is sent: product slug/name, variant, price, quantity, order number and totals.
 *   Never names, phone numbers, emails, addresses, OTPs, photos, design content or payment ids.
 * - `purchase` is sent once per order number per browser, so reloading the confirmation page cannot double-count.
 */
export const GA4_ID = process.env.NEXT_PUBLIC_GA4_ID || '';
/** Public id (it is in every page that loads the Pixel). Only the live shop reports to it, never previews or local builds. */
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || (process.env.NEXT_PUBLIC_ENVIRONMENT === 'production' ? '1709826704262030' : '');
export const TRACKING_ENABLED = Boolean(GA4_ID || META_PIXEL_ID);
/** v2: the banner now also asks about advertising (Meta), so an earlier "Allow" for analytics alone doesn't count. */
export const CONSENT_KEY = 'everfold:tracking-consent-v2';
export const CONSENT_EVENT = 'everfold:consent-reset';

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
    fbq?: (...args: unknown[]) => void;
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

/** Meta's standard events for the GA4 events this shop sends (others are not sent to Meta). */
const META_EVENTS: Record<string, string> = { view_item: 'ViewContent', add_to_cart: 'AddToCart', begin_checkout: 'InitiateCheckout', purchase: 'Purchase' };

function metaParams(params: Record<string, unknown>) {
  const items = Array.isArray(params.items) ? (params.items as AnalyticsItem[]) : [];
  return {
    content_type: 'product',
    content_ids: items.map((i) => i.item_id),
    contents: items.map((i) => ({ id: i.item_id, quantity: i.quantity ?? 1 })),
    num_items: items.reduce((n, i) => n + (i.quantity ?? 1), 0),
    currency: typeof params.currency === 'string' ? params.currency : 'INR',
    ...(typeof params.value === 'number' ? { value: params.value } : {}),
  };
}

/** Sends to whichever tool is loaded; a script still loading (first page after consent) is retried for a few seconds. */
export function track(event: string, params: Record<string, unknown> = {}): void {
  if (!TRACKING_ENABLED || typeof window === 'undefined' || !hasConsent()) return;
  const clean = scrub(params);
  const send = (ready: () => boolean, fire: () => void, attempt = 0) => {
    if (ready()) fire();
    else if (attempt < 10) window.setTimeout(() => send(ready, fire, attempt + 1), 500);
  };
  if (GA4_ID) send(() => Boolean(window.gtag), () => window.gtag?.('event', event, clean));
  const metaEvent = META_EVENTS[event];
  if (META_PIXEL_ID && metaEvent) {
    // The order number as event id lets Meta drop a repeat of the same purchase.
    const options = event === 'purchase' && typeof clean.transaction_id === 'string' ? { eventID: `purchase-${clean.transaction_id}` } : undefined;
    send(() => Boolean(window.fbq), () => (options ? window.fbq?.('track', metaEvent, metaParams(clean), options) : window.fbq?.('track', metaEvent, metaParams(clean))));
  }
}

/** Forgets the visitor's cookie choice and asks again (footer "Cookie settings"). */
export function resetConsent(): void {
  try {
    localStorage.removeItem(CONSENT_KEY);
  } catch {
    /* nothing stored */
  }
  window.dispatchEvent(new Event(CONSENT_EVENT));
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
  if (!TRACKING_ENABLED || !hasConsent()) return;
  track('purchase', { transaction_id: orderNumber, currency: 'INR', ...params });
  try {
    localStorage.setItem(key, '1');
  } catch {
    /* ignore */
  }
}
