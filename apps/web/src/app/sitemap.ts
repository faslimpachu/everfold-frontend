import type { MetadataRoute } from 'next';
import { MONTH_SLUGS, RESOURCE_BASE } from '@/features/calendar-resource/data';
import { GIFT_GUIDES } from '@/features/seo-content/gift-guides';
import { absoluteUrl } from '@/lib/seo';
import { SITE_URL, serverApi } from '@/lib/server-api';
import type { Category, Paginated, ProductSummary, TemplateSummary } from '@/types/api';

export const revalidate = 3600;

type Entry = MetadataRoute.Sitemap[number];
type Dated = { updated_at?: string };

const date = (v?: string | null) => (v ? new Date(v) : undefined);

/**
 * Only indexable, canonical URLs that answer 200: no filters or query strings, no account/cart/checkout/create/
 * track/studio pages, only active collections, products and published templates and CMS pages.
 * lastModified comes from the database (updated_at) and is left out where no real change date exists,
 * rather than claiming every page changed at build time. Product images are listed for image search.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories, pages, templates] = await Promise.all([
    serverApi<Paginated<ProductSummary & Dated>>('/catalog/products/?page_size=100', 3600),
    serverApi<(Category & Dated)[]>('/catalog/categories/', 3600),
    serverApi<{ slug: string; updated_at?: string }[]>('/cms/pages/', 3600),
    serverApi<(TemplateSummary & Dated)[]>('/templates/', 3600),
  ]);

  const entry = (path: string, priority: number, changeFrequency: Entry['changeFrequency'] = 'weekly', lastModified?: Date, extra: Partial<Entry> = {}): Entry => ({
    url: `${SITE_URL}${path}`,
    ...(lastModified ? { lastModified } : {}),
    changeFrequency,
    priority,
    ...extra,
  });

  const productList = products?.results ?? [];
  const newest = (items: Dated[]) => items.map((i) => date(i.updated_at)).filter((d): d is Date => !!d).sort((a, b) => b.getTime() - a.getTime())[0];
  const catalogueChanged = newest([...productList, ...(categories ?? [])]);

  const cmsPages = new Map((Array.isArray(pages) ? pages : []).map((p) => [p.slug, date(p.updated_at)]));
  const cmsPath = (slug: string, priority: number, freq: Entry['changeFrequency'] = 'monthly') =>
    cmsPages.size === 0 || cmsPages.has(slug) ? [entry(`/${slug}`, priority, freq, cmsPages.get(slug))] : [];

  const ml = `/ml${RESOURCE_BASE}`;
  const calendarLanguages = { languages: { 'en-IN': absoluteUrl(RESOURCE_BASE), 'ml-IN': absoluteUrl(ml) } };

  return [
    entry('', 1, 'daily', catalogueChanged),
    entry('/products', 0.9, 'weekly', catalogueChanged),
    entry('/templates', 0.8, 'weekly', newest(templates ?? [])),
    ...(categories ?? []).filter((c) => c.slug !== 'desk-calendars').map((c) => entry(`/collections/${c.slug}`, 0.85, 'weekly', date(c.updated_at))),
    ...productList.map((p) =>
      entry(`/products/${p.slug}`, 0.8, 'weekly', date(p.updated_at), p.image?.url ? { images: [absoluteUrl(p.image.url)] } : {}),
    ),
    ...(templates ?? []).map((t) => entry(`/templates/${t.slug}`, 0.6, 'monthly', date(t.updated_at), t.preview_image_url ? { images: [absoluteUrl(t.preview_image_url)] } : {})),

    // Free 2027 calendar resources (English + Malayalam, reciprocal hreflang)
    entry(RESOURCE_BASE, 0.9, 'monthly', undefined, { alternates: calendarLanguages }),
    entry(ml, 0.7, 'monthly', undefined, { alternates: calendarLanguages }),
    entry(`${RESOURCE_BASE}/india-holidays`, 0.8, 'monthly'),
    entry(`${RESOURCE_BASE}/kerala-holidays`, 0.8, 'monthly'),
    ...MONTH_SLUGS.map((m) => entry(`${RESOURCE_BASE}/${m}`, 0.6, 'monthly')),

    // Gift guides
    entry('/gifts', 0.7, 'monthly'),
    ...GIFT_GUIDES.map((g) => entry(`/gifts/${g.slug}`, 0.7, 'monthly')),

    ...cmsPath('how-it-works', 0.6),
    ...cmsPath('about', 0.5),
    ...cmsPath('contact', 0.5),
    entry('/faqs', 0.5, 'monthly'),
    ...cmsPath('photo-guidelines', 0.4),
    ...cmsPath('shipping-policy', 0.3),
    ...cmsPath('refund-policy', 0.3),
    ...cmsPath('privacy-policy', 0.2),
    ...cmsPath('terms', 0.2),
    ...cmsPath('cookie-policy', 0.2),
    ...cmsPath('grievance-redressal', 0.2),
  ];
}
