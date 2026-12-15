import 'server-only';

const API = process.env.API_INTERNAL_URL || 'http://127.0.0.1:8000';

/**
 * This server reaches Django over the internal network (plain HTTP). When the public site is HTTPS,
 * say so, otherwise Django's SECURE_SSL_REDIRECT answers 301 and pages render without data.
 * Django trusts this header via SECURE_PROXY_SSL_HEADER; the API must not be exposed publicly without a proxy.
 */
const INTERNAL_HEADERS: Record<string, string> = {
  Accept: 'application/json',
  ...((process.env.NEXT_PUBLIC_SITE_URL || '').startsWith('https://') ? { 'X-Forwarded-Proto': 'https' } : {}),
};

/** Cache tag on every public storefront fetch; the API revalidates it on content changes (see /api/revalidate). */
export const CONTENT_TAG = 'content';

/**
 * Server-side fetch for public, cacheable data (catalogue, CMS, templates, site settings).
 * Never forwards user cookies. Cached with a time-based fallback (`revalidate` seconds) and
 * invalidated immediately when the API reports a change (tag `content`).
 * Pass revalidate = 0 for per-request data (e.g. order tracking).
 */
export async function serverApi<T>(path: string, revalidate = 60): Promise<T | null> {
  try {
    const init: RequestInit = revalidate === 0 ? { cache: 'no-store' } : { next: { revalidate, tags: [CONTENT_TAG] } };
    const res = await fetch(`${API}/api/v1${path}`, { ...init, headers: INTERNAL_HEADERS });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`API ${path} → ${res.status}`);
    return (await res.json()) as T;
  } catch (err) {
    console.error('[serverApi]', path, err instanceof Error ? err.message : err);
    return null;
  }
}

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
