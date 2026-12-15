import { timingSafeEqual } from 'node:crypto';
import { COMMERCE_ENABLED } from '@/lib/features';
import { absoluteUrl } from '@/lib/seo';
import { SITE_URL, serverApi } from '@/lib/server-api';
import type { Paginated, ProductDetail, ProductSummary, SiteSettings } from '@/types/api';

/**
 * Google Merchant Center product feed (RSS 2.0 + g: namespace), rebuilt from the catalogue at most every 30 minutes.
 *
 * Off unless BOTH online ordering is enabled (NEXT_PUBLIC_COMMERCE_ENABLED) and MERCHANT_FEED_ENABLED=true, so
 * products are never submitted before checkout and the policies are live. When MERCHANT_FEED_TOKEN is set the
 * feed is only served with ?token=<value> (use the full URL as the scheduled fetch in Merchant Center).
 *
 * One item per active size variant, grouped by product (item_group_id). Personalised, made-to-order items have no
 * manufacturer GTIN/MPN, so identifier_exists is "no"; nothing is invented. Products without a photograph are
 * skipped because Merchant Center requires an image.
 */
export const runtime = 'nodejs';
// Evaluated per request (switches and token); catalogue fetches are still cached for 30 minutes by serverApi.
export const dynamic = 'force-dynamic';

const esc = (v: unknown) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

/** Plain text from Markdown, limited to Merchant Center's 5,000 characters. */
const plain = (md: string) =>
  md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#*_>`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 5000);

function tokenOk(given: string | null): boolean {
  const expected = process.env.MERCHANT_FEED_TOKEN;
  if (!expected) return true;
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(req: Request) {
  if (!COMMERCE_ENABLED || process.env.MERCHANT_FEED_ENABLED !== 'true' || !tokenOk(new URL(req.url).searchParams.get('token'))) {
    return new Response('Not found', { status: 404, headers: { 'X-Robots-Tag': 'noindex' } });
  }
  const [list, site, shipping] = await Promise.all([
    serverApi<Paginated<ProductSummary>>('/catalog/products/?page_size=100', 1800),
    serverApi<SiteSettings>('/site/', 1800),
    serverApi<{ flat: string; days: [number, number] }>('/shipping/summary/', 1800),
  ]);
  const details = (await Promise.all((list?.results ?? []).map((p) => serverApi<ProductDetail>(`/catalog/products/${p.slug}/`, 1800)))).filter((p): p is ProductDetail => !!p);
  const brand = site?.brand_name || 'Everfold';

  const items = details.flatMap((p) => {
    if (!p.images.length) return [];
    const [main, ...more] = p.images.map((i) => absoluteUrl(i.url));
    return p.variants.map((v) => {
      const price = Number(v.price);
      const compare = v.compare_at_price ? Number(v.compare_at_price) : 0;
      const onSale = compare > price;
      const size = v.format ? `${v.format.name} (${Number(v.format.width_mm)} x ${Number(v.format.height_mm)} mm)` : v.name;
      const fields: [string, unknown][] = [
        ['g:id', v.sku],
        ['g:item_group_id', p.slug],
        ['g:title', `${p.name} – ${v.name}`.slice(0, 150)],
        ['g:description', plain(p.description || p.overview || p.tagline)],
        ['g:link', `${SITE_URL}/products/${p.slug}?variant=${v.id}`],
        ['g:image_link', main],
        ...more.slice(0, 10).map((u): [string, unknown] => ['g:additional_image_link', u]),
        ['g:availability', p.availability === 'out_of_stock' ? 'out_of_stock' : 'in_stock'],
        ['g:price', `${(onSale ? compare : price).toFixed(2)} INR`],
        ...(onSale ? ([['g:sale_price', `${price.toFixed(2)} INR`]] as [string, unknown][]) : []),
        ['g:brand', brand],
        ['g:condition', 'new'],
        ['g:identifier_exists', 'no'],
        ['g:size', size],
        ['g:product_type', `Calendars > ${p.category_name}`],
        ['g:custom_label_0', p.category],
        ['g:is_bundle', 'no'],
      ];
      const ship =
        shipping?.flat != null
          ? `<g:shipping><g:country>IN</g:country><g:price>${Number(shipping.flat).toFixed(2)} INR</g:price>${
              shipping.days ? `<g:min_transit_time>${shipping.days[0]}</g:min_transit_time><g:max_transit_time>${shipping.days[1]}</g:max_transit_time>` : ''
            }</g:shipping>`
          : '';
      const handling = `<g:min_handling_time>${p.production_days_min}</g:min_handling_time><g:max_handling_time>${p.production_days_max}</g:max_handling_time>`;
      return `<item>${fields.map(([k, val]) => `<${k}>${esc(val)}</${k}>`).join('')}${ship}${handling}</item>`;
    });
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>${esc(brand)}</title><link>${esc(SITE_URL)}</link><description>${esc(brand)} product feed</description>
${items.join('\n')}
</channel></rss>`;
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=900', 'X-Robots-Tag': 'noindex' },
  });
}
