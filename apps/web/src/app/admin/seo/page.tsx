'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge, Card, Skeleton } from '@/components/ui/misc';
import { PageHeader } from '@/features/admin/shell';
import { KEYWORD_MAP } from '@/features/seo-content/keyword-map';
import { api } from '@/lib/api';
import { excerpt } from '@/lib/text';
import { GA4_ID } from '@/lib/analytics';
import type { Category, Paginated, ProductDetail, ProductSummary, SiteSettings } from '@/types/api';

/* ------------------------------------------------------------------------------------------------
 * SEO Centre. Everything shown is measured from the live site and catalogue in this browser:
 * no Search Console or Analytics numbers are displayed until those APIs are connected.
 * ---------------------------------------------------------------------------------------------- */

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/$/, '');
const INDEXABLE = process.env.NEXT_PUBLIC_ENVIRONMENT === 'production';
const BRAND_SUFFIX = ' | Everfold';
const TITLE_MAX = 60;
const DESC_MIN = 70;
const DESC_MAX = 160;

type Level = 'error' | 'warning' | 'ok';
interface MetaRow {
  kind: string;
  name: string;
  path: string;
  editHref: string;
  title: string;
  titleIsFallback: boolean;
  description: string;
  descriptionIsFallback?: boolean;
  images?: { url: string; alt: string }[];
}

function metaIssues(r: MetaRow, dupes: Set<string>): { level: Level; text: string }[] {
  const out: { level: Level; text: string }[] = [];
  const full = r.title + BRAND_SUFFIX;
  if (r.titleIsFallback) out.push({ level: 'warning', text: 'No SEO title set: a generated title is used' });
  if (r.descriptionIsFallback && r.description) out.push({ level: 'warning', text: 'No SEO description: the opening text is used' });
  if (full.length > TITLE_MAX) out.push({ level: 'warning', text: `Title ${full.length} characters with brand (may be cut in results after ~${TITLE_MAX})` });
  if (dupes.has(r.title.trim().toLowerCase())) out.push({ level: 'error', text: 'Duplicate title' });
  if (!r.description) out.push({ level: 'error', text: 'No meta description' });
  else if (r.description.length < DESC_MIN) out.push({ level: 'warning', text: `Description short (${r.description.length})` });
  else if (r.description.length > DESC_MAX) out.push({ level: 'warning', text: `Description long (${r.description.length}; cut after ~${DESC_MAX})` });
  const noAlt = (r.images ?? []).filter((i) => !i.alt?.trim()).length;
  if (noAlt) out.push({ level: 'error', text: `${noAlt} image${noAlt > 1 ? 's' : ''} without alt text` });
  return out;
}

function GooglePreview({ title, path, description }: { title: string; path: string; description: string }) {
  const host = SITE_URL.replace(/^https?:\/\//, '') || 'your-domain';
  const t = (title + BRAND_SUFFIX).length > TITLE_MAX ? `${(title + BRAND_SUFFIX).slice(0, TITLE_MAX - 1)}…` : title + BRAND_SUFFIX;
  const d = description.length > DESC_MAX ? `${description.slice(0, DESC_MAX - 1)}…` : description;
  return (
    <div className="max-w-[600px] rounded-xl border border-border bg-white p-4 font-[arial,sans-serif]">
      <p className="text-[12px] text-[#202124]">
        {host}
        <span className="text-[#4d5156]">{path.replace(/\//g, ' › ').replace(/^ › /, ' › ')}</span>
      </p>
      <p className="mt-1 text-[19px] leading-snug text-[#1a0dab]">{t}</p>
      <p className="mt-1 text-[13.5px] leading-snug text-[#4d5156]">{d || <em>No description: Google will pick text from the page.</em>}</p>
    </div>
  );
}

function SocialPreview({ title, description, path, image }: { title: string; description: string; path: string; image?: string }) {
  const img = image || `/og?title=${encodeURIComponent(title.slice(0, 90))}`;
  return (
    <div className="w-full max-w-[420px] overflow-hidden rounded-xl border border-border bg-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={img} alt="" className="aspect-[1200/630] w-full object-cover" />
      <div className="p-3">
        <p className="text-[12px] uppercase text-muted-foreground">{SITE_URL.replace(/^https?:\/\//, '') || 'your-domain'}</p>
        <p className="mt-0.5 line-clamp-1 font-medium">{title}</p>
        <p className="line-clamp-2 text-[13px] text-muted-foreground">{description}</p>
        <p className="sr-only">{path}</p>
      </div>
    </div>
  );
}

/* ---------------------------------------------- crawl ---------------------------------------------- */

interface CrawlResult {
  path: string;
  status: number;
  title: string;
  canonical: string | null;
  robots: string;
  h1: number;
  jsonLd: { ok: number; invalid: number; types: string[] };
  imagesNoAlt: number;
  hreflang: number;
  links: string[];
}

async function crawlPage(path: string): Promise<CrawlResult> {
  const res = await fetch(path, { redirect: 'manual', headers: { Accept: 'text/html' } });
  // With redirect: 'manual' a browser hides redirects as an opaque response with status 0.
  const base: CrawlResult = { path, status: res.type === 'opaqueredirect' ? 301 : res.status || 0, title: '', canonical: null, robots: res.headers.get('x-robots-tag') || '', h1: 0, jsonLd: { ok: 0, invalid: 0, types: [] }, imagesNoAlt: 0, hreflang: 0, links: [] };
  if (!res.ok) return base;
  const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
  const types: string[] = [];
  let ok = 0;
  let invalid = 0;
  doc.querySelectorAll('script[type="application/ld+json"]').forEach((s) => {
    try {
      const data = JSON.parse(s.textContent || '');
      ok++;
      const t = data['@type'];
      types.push(...(Array.isArray(t) ? t : [t]).filter(Boolean));
    } catch {
      invalid++;
    }
  });
  const links = Array.from(doc.querySelectorAll('a[href]'))
    .map((a) => a.getAttribute('href') || '')
    .filter((h) => h.startsWith('/') && !h.startsWith('//'))
    .map((h) => h.split('#')[0]!.split('?')[0]!)
    .filter(Boolean);
  return {
    ...base,
    title: doc.title,
    canonical: doc.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null,
    robots: [base.robots, doc.querySelector('meta[name="robots"]')?.getAttribute('content') || ''].filter(Boolean).join(', '),
    h1: doc.querySelectorAll('h1').length,
    jsonLd: { ok, invalid, types },
    imagesNoAlt: Array.from(doc.querySelectorAll('img')).filter((i) => !i.hasAttribute('alt')).length,
    hreflang: doc.querySelectorAll('link[rel="alternate"][hreflang]').length,
    links: Array.from(new Set(links)),
  };
}

async function pool<T, R>(items: T[], size: number, fn: (t: T) => Promise<R>, onDone: (n: number) => void): Promise<R[]> {
  const out: R[] = [];
  let i = 0;
  let done = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx]!);
        onDone(++done);
      }
    }),
  );
  return out;
}

const pathOf = (loc: string) => {
  try {
    const u = new URL(loc);
    return u.pathname + u.search;
  } catch {
    return loc;
  }
};

function crawlIssues(r: CrawlResult, inSitemap: boolean): { level: Level; text: string }[] {
  const out: { level: Level; text: string }[] = [];
  if (r.status !== 200) out.push({ level: 'error', text: r.status >= 300 && r.status < 400 ? 'Redirects: sitemap should list the final URL' : `HTTP ${r.status || 'failed'}` });
  if (r.status === 200) {
    const canonPath = r.canonical ? pathOf(r.canonical) : null;
    if (!r.canonical) out.push({ level: 'error', text: 'No canonical' });
    else if (canonPath !== r.path) out.push({ level: inSitemap ? 'error' : 'warning', text: `Canonical points to ${canonPath}` });
    if (SITE_URL && r.canonical && !r.canonical.startsWith(SITE_URL)) out.push({ level: 'error', text: 'Canonical uses another host' });
    if (inSitemap && /noindex/i.test(r.robots) && INDEXABLE) out.push({ level: 'error', text: 'Noindex page listed in sitemap' });
    if (r.h1 !== 1) out.push({ level: 'warning', text: `${r.h1} h1 headings` });
    if (r.jsonLd.invalid) out.push({ level: 'error', text: `${r.jsonLd.invalid} invalid JSON-LD block(s)` });
    if (r.imagesNoAlt) out.push({ level: 'warning', text: `${r.imagesNoAlt} <img> without alt` });
    if (!r.title) out.push({ level: 'error', text: 'No <title>' });
  }
  return out;
}

function IssueList({ issues }: { issues: { level: Level; text: string }[] }) {
  if (!issues.length) return <Badge variant="success">OK</Badge>;
  return (
    <div className="flex flex-wrap gap-1">
      {issues.map((i) => (
        <Badge key={i.text} variant={i.level === 'error' ? 'destructive' : 'warning'} className="normal-case">
          {i.text}
        </Badge>
      ))}
    </div>
  );
}

/* ---------------------------------------------- page ---------------------------------------------- */

export default function SeoCentre() {
  const [tab, setTab] = useState<'overview' | 'metadata' | 'crawl' | 'keywords'>('overview');
  return (
    <div className="space-y-5">
      <PageHeader title="SEO Centre" description="Metadata, indexability and search integrations, checked against the live site. No simulated figures." />
      <div className="flex flex-wrap gap-2" role="tablist">
        {(
          [
            ['overview', 'Overview'],
            ['metadata', 'Metadata audit'],
            ['crawl', 'Site crawl'],
            ['keywords', 'Keyword map'],
          ] as const
        ).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`min-h-9 rounded-full px-4 text-sm ${tab === k ? 'bg-foreground text-white' : 'bg-secondary hover:bg-muted'}`}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'overview' && <Overview />}
      {tab === 'metadata' && <MetadataAudit />}
      {tab === 'crawl' && <Crawl />}
      {tab === 'keywords' && <Keywords />}
    </div>
  );
}

function StatusRow({ label, ok, value, help, offLabel = 'Not set' }: { label: string; ok: boolean | null; value: string; help?: React.ReactNode; offLabel?: string }) {
  return (
    <div className="grid gap-1 border-b border-border py-3 last:border-0 md:grid-cols-[170px_minmax(0,1fr)] md:gap-4">
      <span className="text-sm text-muted-foreground">{label}</span>
      <div className="min-w-0 text-sm">
        <span className="inline-flex flex-wrap items-center gap-2 break-words">
          {ok === null ? <Badge>{offLabel}</Badge> : ok ? <Badge variant="success">OK</Badge> : <Badge variant="warning">Action</Badge>}
          {value}
        </span>
        {help && <div className="mt-1 text-[13px] text-muted-foreground">{help}</div>}
      </div>
    </div>
  );
}

function Overview() {
  const site = useQuery({ queryKey: ['seo-site'], queryFn: () => api<SiteSettings>('/site/') });
  const probe = (path: string) => fetch(path, { method: 'GET' }).then(async (r) => ({ status: r.status, text: r.ok ? await r.text() : '' }));
  const sitemap = useQuery({ queryKey: ['seo-sitemap'], queryFn: () => probe('/sitemap.xml') });
  const robots = useQuery({ queryKey: ['seo-robots'], queryFn: () => probe('/robots.txt') });
  const feed = useQuery({ queryKey: ['seo-feed'], queryFn: () => fetch('/feeds/google-merchant.xml', { method: 'HEAD' }).then((r) => r.status) });
  const urlCount = (sitemap.data?.text.match(/<loc>/g) ?? []).length;
  const s = site.data;
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Card className="p-5">
        <h2 className="mb-2 font-semibold">Indexing</h2>
        <StatusRow label="Environment" ok={INDEXABLE} value={INDEXABLE ? 'Production: indexable' : 'Not production: noindex everywhere'} help={!INDEXABLE && 'Set NEXT_PUBLIC_ENVIRONMENT=production only on the live site.'} />
        <StatusRow label="Site URL" ok={/^https:\/\//.test(SITE_URL)} value={SITE_URL || '(not set)'} help="All canonicals, sitemaps and structured data use this address." />
        <StatusRow label="Sitemap" ok={sitemap.data ? sitemap.data.status === 200 : null} value={sitemap.data ? `${sitemap.data.status} · ${urlCount} URLs` : '…'} help={<a href="/sitemap.xml" target="_blank" rel="noreferrer" className="underline">Open sitemap.xml</a>} />
        <StatusRow label="robots.txt" ok={robots.data ? robots.data.status === 200 : null} value={robots.data ? String(robots.data.status) : '…'} />
        {robots.data?.text && <pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-secondary p-3 text-[12px]">{robots.data.text}</pre>}
      </Card>
      <Card className="p-5">
        <h2 className="mb-2 font-semibold">Search platforms</h2>
        <StatusRow
          label="Google Search Console"
          ok={s ? Boolean(s.google_site_verification) : null}
          value={s?.google_site_verification ? 'Verification tag set' : 'Not verified'}
          help={
            <>
              Add the HTML-tag token in <Link href="/admin/settings" className="underline">Settings</Link>, verify, then submit <code>/sitemap.xml</code>. Query and click data appear here only once a Search Console API connection is built (not yet).
            </>
          }
        />
        <StatusRow label="Google Analytics 4" ok={GA4_ID ? true : null} value={GA4_ID ? `Measurement ID ${GA4_ID}` : 'NEXT_PUBLIC_GA4_ID not set'} help="Loads only after a visitor allows analytics cookies." />
        <StatusRow
          label="Merchant Center feed"
          // Off is the correct state until ordering opens, so it is shown as neutral, not as an action.
          ok={feed.data === 200 ? true : null}
          offLabel="Off"
          value={feed.data === undefined ? '…' : feed.data === 200 ? 'Serving /feeds/google-merchant.xml' : 'Not served: needs ordering enabled and MERCHANT_FEED_ENABLED=true (or a token is set)'}
        />
        <StatusRow label="Bing Webmaster Tools" ok={process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION ? true : null} value={process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION ? 'Verification tag set' : 'NEXT_PUBLIC_BING_SITE_VERIFICATION not set'} help="Or import the site from Search Console inside Bing Webmaster Tools." />
      </Card>
      <Card className="p-5 xl:col-span-2">
        <h2 className="mb-2 font-semibold">Brand &amp; organisation data</h2>
        <p className="mb-3 text-sm text-muted-foreground">Used in Organization structured data. Only filled fields are published; nothing is invented.</p>
        {s ? (
          <div className="grid gap-x-8 sm:grid-cols-2">
            <StatusRow label="Default SEO title" ok={Boolean(s.seo_title)} value={s.seo_title || '(fallback)'} />
            <StatusRow label="Default description" ok={Boolean(s.seo_description) && s.seo_description.length <= DESC_MAX} value={s.seo_description ? `${s.seo_description.length} characters${s.seo_description.length > DESC_MAX ? ` (over ${DESC_MAX}; may be cut)` : ''}` : '(fallback)'} />
            <StatusRow label="Default share image" ok={Boolean(s.og_image_url)} value={s.og_image_url ? 'Uploaded' : 'Generated brand image is used'} />
            <StatusRow label="City / region" ok={Boolean(s.city && s.region)} value={[s.city, s.region].filter(Boolean).join(', ') || 'Not set'} />
            <StatusRow label="Support contact" ok={Boolean(s.support_email || s.support_phone)} value={[s.support_email, s.support_phone].filter(Boolean).join(' · ') || 'Not set'} />
            <StatusRow label="Social profiles" ok={Object.keys(s.social_links ?? {}).length > 0} value={`${Object.keys(s.social_links ?? {}).length} linked`} />
            <StatusRow label="Google Business Profile" ok={s.google_business_url ? true : null} value={s.google_business_url || 'Not linked'} />
          </div>
        ) : (
          <Skeleton className="h-32" />
        )}
      </Card>
    </div>
  );
}

function MetadataAudit() {
  const data = useQuery({
    queryKey: ['seo-meta'],
    queryFn: async () => {
      const [products, categories, site] = await Promise.all([
        api<Paginated<ProductSummary>>('/catalog/products/?page_size=100'),
        api<Category[]>('/catalog/categories/'),
        api<SiteSettings>('/site/'),
      ]);
      const details = await Promise.all(products.results.map((p) => api<ProductDetail>(`/catalog/products/${p.slug}/`)));
      const slugs = ['about', 'how-it-works', 'contact', 'photo-guidelines', 'shipping-policy', 'refund-policy', 'privacy-policy', 'terms', 'cookie-policy', 'grievance-redressal'];
      const pages = (await Promise.all(slugs.map((sl) => api<{ slug: string; title: string; body: string; seo_title: string; seo_description: string }>(`/cms/pages/${sl}/`).catch(() => null)))).filter(Boolean) as {
        slug: string;
        title: string;
        body: string;
        seo_title: string;
        seo_description: string;
      }[];
      const rows: MetaRow[] = [
        { kind: 'Site', name: 'Homepage', path: '/', editHref: '/admin/settings', title: site.seo_title || 'Personalised Photo Calendars Online', titleIsFallback: !site.seo_title, description: site.seo_description || '' },
        ...details.map((p) => ({
          kind: 'Product',
          name: p.name,
          path: `/products/${p.slug}`,
          editHref: '/admin/products',
          title: p.seo_title || p.name,
          titleIsFallback: !p.seo_title,
          description: p.seo_description || p.tagline || '',
          images: p.images.map((i) => ({ url: i.url, alt: i.alt_text })),
        })),
        ...categories.map((c) => ({
          kind: 'Collection',
          name: c.name,
          path: c.slug === 'desk-calendars' ? '/desk-calendars' : `/collections/${c.slug}`,
          editHref: '/admin/categories',
          // Same fallback as categoryMetadata() in features/storefront/listing.tsx
          title: c.seo_title || `${c.name}: Personalised 2027 Calendars`,
          titleIsFallback: !c.seo_title,
          description: c.seo_description || c.description || '',
        })),
        ...pages.map((p) => ({
          kind: 'Page',
          name: p.title,
          path: `/${p.slug}`,
          editHref: '/admin/pages',
          title: p.seo_title || p.title,
          titleIsFallback: !p.seo_title,
          description: p.seo_description || (p.body ? (excerpt(p.body) ?? '') : ''),
          descriptionIsFallback: !p.seo_description,
        })),
      ];
      return rows;
    },
  });
  const [open, setOpen] = useState<string | null>(null);
  const rows = useMemo(() => data.data ?? [], [data.data]);
  const dupes = useMemo(() => {
    const seen = new Map<string, number>();
    rows.forEach((r) => seen.set(r.title.trim().toLowerCase(), (seen.get(r.title.trim().toLowerCase()) ?? 0) + 1));
    return new Set([...seen].filter(([, n]) => n > 1).map(([t]) => t));
  }, [rows]);
  if (data.isLoading) return <Skeleton className="h-64" />;
  if (data.isError) return <Card className="p-5 text-sm text-destructive">Could not load the catalogue.</Card>;
  const withIssues = rows.map((r) => ({ r, issues: metaIssues(r, dupes) }));
  const errors = withIssues.filter((x) => x.issues.some((i) => i.level === 'error')).length;
  return (
    <Card className="p-5">
      <p className="mb-4 text-sm text-muted-foreground">
        {rows.length} pages checked · <span className="text-destructive">{errors} with errors</span>. Calendar resource and gift guide pages are written in code and reviewed with each release. Templates use generated titles; edit them per template.
      </p>
      <ul className="divide-y divide-border">
        {withIssues.map(({ r, issues }) => (
          <li key={r.path} className="py-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[12px] text-muted-foreground">
                  {r.kind} · {r.path}
                </p>
                <p className="font-medium">{r.name}</p>
              </div>
              <div className="flex items-center gap-2">
                <IssueList issues={issues} />
                <Button size="sm" variant="outline" onClick={() => setOpen(open === r.path ? null : r.path)}>
                  {open === r.path ? 'Hide' : 'Preview'}
                </Button>
                <Button size="sm" variant="ghost" asChild>
                  <Link href={r.editHref}>Edit</Link>
                </Button>
              </div>
            </div>
            {open === r.path && (
              <div className="mt-4 flex flex-wrap gap-6">
                <GooglePreview title={r.title} path={r.path} description={r.description} />
                <SocialPreview title={r.title} description={r.description} path={r.path} image={r.images?.[0]?.url} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Crawl() {
  const [state, setState] = useState<{ running: boolean; done: number; total: number; results: (CrawlResult & { inSitemap: boolean })[]; broken: { path: string; status: number; from: string }[]; redirected: { path: string; status: number; from: string }[] }>({
    running: false,
    done: 0,
    total: 0,
    results: [],
    broken: [],
    redirected: [],
  });
  const [onlyIssues, setOnlyIssues] = useState(true);

  const run = async () => {
    setState({ running: true, done: 0, total: 0, results: [], broken: [], redirected: [] });
    const xml = await fetch('/sitemap.xml').then((r) => r.text());
    const paths = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => pathOf(m[1]!)).slice(0, 500);
    setState((s) => ({ ...s, total: paths.length }));
    const results = await pool(paths, 4, crawlPage, (n) => setState((s) => ({ ...s, done: n })));
    // Broken internal links: every link found on crawled pages that was not itself crawled.
    const crawled = new Set(paths);
    const linkFrom = new Map<string, string>();
    results.forEach((r) => r.links.forEach((l) => !crawled.has(l) && !linkFrom.has(l) && !/^\/(api|media|_next|og|feeds)\b/.test(l) && linkFrom.set(l, r.path)));
    const extra = [...linkFrom.keys()].slice(0, 200);
    setState((s) => ({ ...s, total: paths.length + extra.length }));
    const checked = await pool(
      extra,
      4,
      async (p) => {
        const r = await fetch(p, { method: 'HEAD', redirect: 'manual' }).catch(() => null);
        return { path: p, status: !r ? 0 : r.type === 'opaqueredirect' ? 301 : r.status, from: linkFrom.get(p) || '' };
      },
      (n) => setState((s) => ({ ...s, done: paths.length + n })),
    );
    setState({
      running: false,
      done: paths.length + extra.length,
      total: paths.length + extra.length,
      results: results.map((r) => ({ ...r, inSitemap: true })),
      broken: checked.filter((c) => c.status >= 400 || c.status === 0),
      redirected: checked.filter((c) => c.status >= 300 && c.status < 400),
    });
  };

  const titles = new Map<string, number>();
  state.results.forEach((r) => r.title && titles.set(r.title, (titles.get(r.title) ?? 0) + 1));
  const rows = state.results.map((r) => {
    const issues = crawlIssues(r, r.inSitemap);
    if ((titles.get(r.title) ?? 0) > 1) issues.push({ level: 'error', text: 'Duplicate <title>' });
    return { r, issues };
  });
  const shown = onlyIssues ? rows.filter((x) => x.issues.length) : rows;

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Button onClick={run} disabled={state.running}>
          {state.running ? `Checking ${state.done}/${state.total}…` : 'Crawl the sitemap'}
        </Button>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={onlyIssues} onChange={(e) => setOnlyIssues(e.target.checked)} /> Only pages with issues
        </label>
        <p className="w-full text-[13px] text-muted-foreground">
          Fetches every sitemap URL from this browser and checks status code, canonical, robots, headings, JSON-LD syntax and image alt text, then follows internal links to find broken ones. For rich-result eligibility use Google’s Rich Results Test.
        </p>
      </div>
      {state.results.length > 0 && (
        <>
          <p className="mb-3 text-sm">
            {state.results.length} pages · {rows.filter((x) => x.issues.some((i) => i.level === 'error')).length} with errors · {state.broken.length} broken internal links · {state.redirected.length} internal links that redirect
          </p>
          {state.redirected.length > 0 && (
            <div className="mb-5 rounded-xl bg-warning/10 p-4 text-sm">
              <p className="mb-2 font-medium">Links that redirect (work, but better pointed at the final page)</p>
              <ul className="space-y-1">
                {state.redirected.map((b) => (
                  <li key={b.path}>
                    <code>{b.path}</code> <span className="text-muted-foreground">(linked from {b.from})</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {state.broken.length > 0 && (
            <div className="mb-5 rounded-xl bg-destructive/5 p-4 text-sm">
              <p className="mb-2 font-medium text-destructive">Broken internal links</p>
              <ul className="space-y-1">
                {state.broken.map((b) => (
                  <li key={b.path}>
                    <code>{b.path}</code> → {b.status || 'failed'} <span className="text-muted-foreground">(linked from {b.from})</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-[12px] text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3 font-normal">Path</th>
                  <th className="py-2 pr-3 font-normal">Status</th>
                  <th className="py-2 pr-3 font-normal">Structured data</th>
                  <th className="py-2 font-normal">Issues</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {shown.map(({ r, issues }) => (
                  <tr key={r.path} className="align-top">
                    <td className="py-2 pr-3">
                      <a href={r.path} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
                        {r.path}
                      </a>
                      <div className="max-w-[360px] truncate text-[12px] text-muted-foreground">{r.title}</div>
                    </td>
                    <td className="py-2 pr-3 tabular-nums">{r.status}</td>
                    <td className="py-2 pr-3 text-[12px] text-muted-foreground">{Array.from(new Set(r.jsonLd.types)).join(', ') || '—'}{r.hreflang ? ` · ${r.hreflang} hreflang` : ''}</td>
                    <td className="py-2">
                      <IssueList issues={issues} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
}

function Keywords() {
  return (
    <Card className="p-5">
      <p className="mb-4 text-sm text-muted-foreground">
        One page per keyword cluster, so pages do not compete with each other. No volumes are shown: none were measured. Check real queries in Search Console before changing priorities. Defined in <code>features/seo-content/keyword-map.ts</code>.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-[12px] text-muted-foreground">
            <tr>
              <th className="py-2 pr-3 font-normal">Cluster</th>
              <th className="py-2 pr-3 font-normal">Intent</th>
              <th className="py-2 pr-3 font-normal">Page</th>
              <th className="py-2 font-normal">Example queries</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {KEYWORD_MAP.map((k) => (
              <tr key={k.cluster} className="align-top">
                <td className="py-2 pr-3 font-medium">{k.cluster}</td>
                <td className="py-2 pr-3">{k.intent}</td>
                <td className="py-2 pr-3">
                  <code>{k.page}</code>
                </td>
                <td className="py-2 text-muted-foreground">
                  {k.keywords.join(', ')}
                  {k.note && <div className="mt-1 text-[12px]">{k.note}</div>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
