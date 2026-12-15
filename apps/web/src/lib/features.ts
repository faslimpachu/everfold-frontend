/**
 * Launch switches, fixed at build time. Ordering (cart, checkout, customer accounts, tracking) and the guided tour
 * are postponed for the first public launch: production builds leave them off unless the variable says "true".
 * Development and tests keep them on unless the variable says "false".
 */
const production = process.env.NODE_ENV === 'production';

function flag(value: string | undefined, fallback: boolean): boolean {
  return value === undefined || value === '' ? fallback : value === 'true';
}

export const COMMERCE_ENABLED = flag(process.env.NEXT_PUBLIC_COMMERCE_ENABLED, !production);
export const TOUR_ENABLED = flag(process.env.NEXT_PUBLIC_TOUR_ENABLED, !production);

/** Storefront pages that only exist for ordering; redirected home while commerce is off. */
export const COMMERCE_PAGES = /^\/(cart|checkout|login|account|orders|track)(\/|$)/;
