/** @type {import('next').NextConfig} */
const API = process.env.API_INTERNAL_URL || 'http://127.0.0.1:8000';
const isDev = process.env.NODE_ENV !== 'production';
// Vercel preview deployments are never "production", whatever NEXT_PUBLIC_ENVIRONMENT says, so they
// can't be indexed by search engines or mistaken for the live shop.
if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production') process.env.NEXT_PUBLIC_ENVIRONMENT = 'preview';
const indexable = process.env.NEXT_PUBLIC_ENVIRONMENT === 'production';

// Canonical URLs, sitemaps, hreflang and structured data are all built from NEXT_PUBLIC_SITE_URL. A production
// build without the real https domain would publish localhost/preview URLs to search engines, so refuse it.
if (indexable) {
  const site = process.env.NEXT_PUBLIC_SITE_URL || '';
  if (!/^https:\/\//.test(site) || /localhost|127\.0\.0\.1|\.vercel\.app/.test(site)) {
    throw new Error(`NEXT_PUBLIC_SITE_URL must be the public https domain for a production build (got "${site}").`);
  }
}

// Google Analytics 4 / Tag Manager are only allowed by the CSP when an id is configured.
const analytics = Boolean(process.env.NEXT_PUBLIC_GA4_ID);
const GA_SCRIPT = analytics ? ' https://www.googletagmanager.com' : '';
const GA_CONNECT = analytics ? ' https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com' : '';

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${isDev ? "'unsafe-eval'" : ''} https://checkout.razorpay.com${GA_SCRIPT}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com${GA_CONNECT}`,
  'frame-src https://api.razorpay.com https://checkout.razorpay.com',
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

const nextConfig = {
  reactStrictMode: true,
  // Inline the (possibly overridden) environment name into the client bundle.
  env: { NEXT_PUBLIC_ENVIRONMENT: process.env.NEXT_PUBLIC_ENVIRONMENT || '' },
  distDir: process.env.NEXT_DIST_DIR || '.next',
  poweredByHeader: false,
  // Dynamic pages stream <title>/<meta>/<link rel=canonical> after the shell for ordinary browsers. Crawlers listed
  // here get them blocking, inside <head>, in the raw HTML (Google only honours rel=canonical in <head>).
  // Next's defaults are kept; Googlebot, Bing and AI search crawlers are added.
  htmlLimitedBots:
    /Googlebot|Google-InspectionTool|Storebot-Google|GoogleOther|[\w-]+-Google|Google-[\w-]+|Chrome-Lighthouse|bingbot|BingPreview|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|TelegramBot|Pinterest|SkypeUriPreview|Yeti|googleweblight|GPTBot|OAI-SearchBot|ChatGPT-User|PerplexityBot|ClaudeBot|Claude-SearchBot|CCBot/i,
  output: process.env.NEXT_OUTPUT === 'standalone' ? 'standalone' : undefined,
  transpilePackages: ['@cal/design-core'],
  // Requests proxied to the API (rewrites below) are cut at 10 MB by default; design imports allow up to 60 MB.
  experimental: { middlewareClientMaxBodySize: '64mb' },
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [390, 640, 828, 1080, 1280, 1600, 1920],
    imageSizes: [96, 160, 256, 384],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    // Public media from a CDN/bucket (PUBLIC_MEDIA_URL on the API) — set NEXT_PUBLIC_MEDIA_HOST to its host name.
    remotePatterns: process.env.NEXT_PUBLIC_MEDIA_HOST ? [{ protocol: 'https', hostname: process.env.NEXT_PUBLIC_MEDIA_HOST }] : [],
  },
  // Konva's Node entry requires the optional native "canvas" package; the editor only runs in the browser.
  webpack: (config) => {
    config.externals = [...(Array.isArray(config.externals) ? config.externals : []), { canvas: 'commonjs canvas' }];
    return config;
  },
  // Django URLs end with "/": don't let Next strip it (would loop with Django's APPEND_SLASH).
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      { source: '/api/v1/:path*/', destination: `${API}/api/v1/:path*/` },
      { source: '/api/v1/:path*', destination: `${API}/api/v1/:path*` },
      { source: '/media/:path*', destination: `${API}/media/:path*` },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          ...(indexable ? [] : [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }]),
        ],
      },
      {
        // Private and transactional pages: never indexed (robots.txt leaves them crawlable so this is seen).
        source: '/(studio|design-studio|account|checkout|cart|admin|login|staff|track|orders|create)/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
      { source: '/api/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
      { source: '/feeds/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
      { source: '/og', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
      { source: '/fonts/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
    ];
  },
};

export default nextConfig;
