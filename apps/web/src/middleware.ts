import { NextResponse, type NextRequest } from 'next/server';
import { COMMERCE_ENABLED, COMMERCE_PAGES } from '@/lib/features';

/** Paths that must keep Django's trailing slash or are static files. */
const PASS_THROUGH = /^\/(api|media|_next|fonts|brand|samples)(\/|$)/;

/**
 * One URL per page: storefront pages have no trailing slash (/products, not /products/).
 * `skipTrailingSlashRedirect` is on so Django's "/…/" API URLs survive the proxy, which means Next would
 * otherwise serve both forms.
 */
/** Requests the rewrites in next.config.mjs proxy to Django. */
const API_PROXY = /^\/(api\/v1|media)(\/|$)/;

/**
 * Tell Django who the visitor is. Behind Vercel the API sees Vercel's address, and X-Forwarded-For can be
 * written by the visitor, so the edge passes the client IP it observed together with a shared secret
 * (EDGE_PROXY_SECRET, server-side only). Visitor-supplied copies of these headers are always removed.
 */
function forwardToApi(req: NextRequest) {
  const headers = new Headers(req.headers);
  headers.delete('x-edge-client-ip');
  headers.delete('x-edge-proxy-secret');
  const secret = process.env.EDGE_PROXY_SECRET;
  // X-Forwarded-For is rewritten by the platform in front of this server (Vercel's edge, or Caddy, which
  // ignores the value a visitor sends), so its first entry is the TCP client. X-Real-IP is only a fallback:
  // Caddy would pass a visitor-supplied one through unchanged.
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip')?.trim();
  if (secret && ip) {
    headers.set('x-edge-client-ip', ip);
    headers.set('x-edge-proxy-secret', secret);
  }
  return NextResponse.next({ request: { headers } });
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.length > 1 && pathname.endsWith('/') && !PASS_THROUGH.test(pathname) && (req.method === 'GET' || req.method === 'HEAD')) {
    // A plain URL: NextURL.clone() would re-apply the incoming trailing slash.
    const target = new URL(`${pathname.replace(/\/+$/, '') || '/'}${req.nextUrl.search}`, req.url);
    return NextResponse.redirect(target, 308);
  }
  if (API_PROXY.test(pathname)) return forwardToApi(req);
  if (!COMMERCE_ENABLED && COMMERCE_PAGES.test(pathname)) {
    // Ordering is postponed: send visitors to the designs instead of a dead page (307, not cached).
    return NextResponse.redirect(new URL('/templates', req.url), 307);
  }
  return NextResponse.next();
}

export const config = {
  // Everything except Next internals and files with an extension (images, fonts, robots.txt, sitemap.xml …).
  matcher: ['/((?!_next/static|_next/image|.*\\.[a-zA-Z0-9]+$).*)'],
};
