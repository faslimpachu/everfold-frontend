import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/server-api';

/**
 * Production: crawl everything except the JSON API. Private pages (account, cart, checkout, login, tracking,
 * studios, admin) are NOT blocked here on purpose: they send `X-Robots-Tag: noindex` (next.config.mjs) and
 * page-level robots metadata, and a crawler can only obey a noindex it is allowed to fetch. Access to private
 * data is enforced by authentication and unguessable ids, never by robots.txt.
 * Every other environment (staging, preview, local) disallows all crawling and also sends noindex headers.
 */
export default function robots(): MetadataRoute.Robots {
  const isProd = process.env.NEXT_PUBLIC_ENVIRONMENT === 'production';
  return {
    // Off production, Meta's link checker may still read the site: WhatsApp Business and Facebook reject a
    // business profile whose website it cannot fetch ("the website you entered seems broken").
    rules: isProd
      ? [{ userAgent: '*', allow: '/', disallow: ['/api/'] }]
      : [
          { userAgent: ['facebookexternalhit', 'meta-externalagent', 'Facebot'], allow: '/', disallow: ['/api/'] },
          { userAgent: '*', disallow: '/' },
        ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    ...(isProd ? { host: SITE_URL } : {}),
  };
}
