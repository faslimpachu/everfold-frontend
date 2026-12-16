import { COMMERCE_ENABLED, COMMERCE_PAGES } from '@/lib/features';
import type { FooterColumn, NavLink, SiteSettings } from '@/types/api';

/** Fallbacks when nothing is configured in Settings → Navigation (mirrors apps/api/apps/cms/content_defaults.py). */
export const DEFAULT_NAVIGATION: NavLink[] = [
  { label: 'Home', href: '/' },
  { label: 'Collections', href: '/products' },
  { label: 'Templates', href: '/templates' },
  { label: 'How It Works', href: '/how-it-works' },
  { label: 'About Us', href: '/about' },
  { label: 'Contact', href: '/contact' },
];

export const DEFAULT_FOOTER_COLUMNS: FooterColumn[] = [
  {
    title: 'Shop',
    links: [
      { label: 'All desk calendars', href: '/products' },
      { label: 'Family', href: '/collections/family-desk-calendars' },
      { label: 'Couples', href: '/collections/couple-desk-calendars' },
      { label: 'Corporate', href: '/collections/corporate-desk-calendars' },
      { label: 'Premium gifts', href: '/collections/premium-gift-desk-calendars' },
      { label: 'Designs', href: '/templates' },
    ],
  },
  {
    title: 'Help',
    links: [
      { label: 'How it works', href: '/how-it-works' },
      { label: 'FAQs', href: '/faqs' },
      ...(COMMERCE_ENABLED ? [{ label: 'Track your order', href: '/track' }] : []),
      { label: 'Contact us', href: '/contact' },
      { label: 'About us', href: '/about' },
    ],
  },
  {
    title: 'Policies',
    links: [
      { label: 'Privacy policy', href: '/privacy-policy' },
      { label: 'Terms and conditions', href: '/terms' },
      { label: 'Shipping policy', href: '/shipping-policy' },
      { label: 'Cancellation & refunds', href: '/refund-policy' },
      { label: 'Cookie policy', href: '/cookie-policy' },
      { label: 'Grievance redressal', href: '/grievance-redressal' },
    ],
  },
];

const SAFE = /^(\/[A-Za-z0-9\-._~/?#=&%+]*|https:\/\/\S+|mailto:\S+|tel:\+?[0-9 ()-]+)$/;
const BLOCKED = ['/admin', '/api', '/studio', '/design-studio', '/_next'];

/** Same rules as the API validator: a bad admin entry is dropped instead of breaking the header. */
export function isSafeHref(href: unknown): href is string {
  if (typeof href !== 'string' || !SAFE.test(href)) return false;
  return !BLOCKED.some((b) => href === b || href.startsWith(`${b}/`) || href.startsWith(`${b}?`));
}

const clean = (links: NavLink[] | undefined): NavLink[] =>
  (links ?? [])
    .filter((l) => l && l.enabled !== false && typeof l.label === 'string' && l.label.trim() && isSafeHref(l.href))
    // While ordering is off, menu entries pointing at cart/account/tracking pages are hidden, not dead links.
    .filter((l) => COMMERCE_ENABLED || !COMMERCE_PAGES.test(l.href.split(/[?#]/)[0] ?? ''))
    .map((l) => ({ ...l, children: clean(l.children) }));

export function headerNavigation(site: SiteSettings | null): NavLink[] {
  const items = clean(site?.navigation);
  return items.length ? items : DEFAULT_NAVIGATION;
}

/**
 * Free calendar resources and gift guides. Added to the footer unless an admin column already links to them,
 * so the pages always have crawlable internal links without overriding what is configured in Settings.
 */
export const RESOURCE_COLUMN: FooterColumn = {
  title: 'Resources',
  links: [
    { label: '2027 calendar', href: '/calendar-2027' },
    { label: 'India holidays 2027', href: '/calendar-2027/india-holidays' },
    { label: 'Kerala holidays 2027', href: '/calendar-2027/kerala-holidays' },
    { label: '2027 കലണ്ടർ (മലയാളം)', href: '/ml/calendar-2027' },
    { label: 'Gift guides', href: '/gifts' },
  ],
};

export function footerColumns(site: SiteSettings | null): FooterColumn[] {
  const cols = (site?.footer_columns ?? []).map((c) => ({ title: c.title, links: clean(c.links) })).filter((c) => c.title && c.links.length);
  const base = cols.length ? cols : DEFAULT_FOOTER_COLUMNS;
  const linked = new Set(base.flatMap((c) => c.links.map((l) => l.href)));
  const missing = RESOURCE_COLUMN.links.filter((l) => !linked.has(l.href));
  return missing.length ? [...base, { title: RESOURCE_COLUMN.title, links: missing }] : base;
}

export function headerCta(site: SiteSettings | null): { label: string; href: string } {
  const href = site?.header_cta_href && isSafeHref(site.header_cta_href) ? site.header_cta_href : '/create';
  return { label: site?.header_cta_label?.trim() || 'Create Your Calendar', href };
}

/** Active state: exact for "/", prefix match for sections (e.g. /products/classic → Collections). */
export function isActive(pathname: string, href: string): boolean {
  const path = href.split(/[?#]/)[0] || '/';
  // When Vercel regenerates the cached home page, the server sees its path as "/index" while the browser sees "/".
  // Treating both as home keeps the server HTML and the client render the same (otherwise React hydration error #418).
  if (pathname === '/index') pathname = '/';
  if (path === '/') return pathname === '/';
  return pathname === path || pathname.startsWith(`${path}/`);
}

/** Links that open another site get target=_blank. */
export const isExternal = (href: string) => /^https?:\/\//.test(href);

/**
 * Links into the editor (/create, /studio) are not prefetched from the viewport: prefetching loads and runs the
 * editor's large code on every storefront page that shows a "Create" button. The editor loads on click instead.
 */
export const prefetchFor = (href: string | null | undefined): false | undefined => (href && /^\/(create|studio)(\/|\?|$)/.test(href) ? false : undefined);
