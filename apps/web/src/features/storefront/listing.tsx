import Image from 'next/image';
import { Breadcrumbs, CategoryTabs, FactRow, JsonLd, NumberedSteps, PageIntro, ProductGrid, PromoBanners, SectionHeading, TextLink } from '@/features/storefront/components';
import { TemplateCard } from '@/features/storefront/template-card';
import { OrientationFilter, type Orientation } from '@/features/storefront/orientation-filter';
import { EmptyState } from '@/components/ui/misc';
import { TrackEvent } from '@/components/analytics';
import { pageMetadata } from '@/lib/seo';
import { SITE_URL, serverApi } from '@/lib/server-api';
import { formatINR, skipOptimise } from '@/lib/utils';
import type { Banner, Category, Paginated, ProductSummary, SiteSettings, TemplateSummary } from '@/types/api';

/** Category banner image (Admin → Catalogue → Categories → Image), shown under the listing intro. */
export function CategoryImage({ url, alt }: { url: string; alt: string }) {
  return (
    <div className="relative mb-8 aspect-[16/7] overflow-hidden rounded-[14px] bg-secondary md:mb-10 md:aspect-[16/5]">
      <Image src={url} alt={alt} fill priority sizes="100vw" className="object-cover" unoptimized={skipOptimise(url)} />
    </div>
  );
}

/** Listing-placement banners (Admin → Content → Banners → placement "Product listing"). */
export function ListingBanners({ banners }: { banners?: Banner[] }) {
  return banners && banners.length ? (
    <div className="pt-8">
      <PromoBanners banners={banners} />
    </div>
  ) : null;
}

/** Collection tabs come from the dashboard (Catalogue → Collections): active collections in their sort order. */
export function collectionTabs(categories: Category[] | null) {
  const shortName = (name: string) => name.replace(/\s*desk calendars?$/i, '').replace(/\s*collection$/i, '') || name;
  return [
    { key: 'all', label: 'All', href: '/products' },
    ...(categories ?? []).filter((c) => c.slug !== 'desk-calendars').map((c) => ({ key: c.slug, label: shortName(c.name), href: `/collections/${c.slug}` })),
  ];
}

export const MADE_TO_ORDER_STEPS = [
  { title: 'Choose Your Style', body: 'Discover a design that feels like you.' },
  { title: 'Add Your Memories', body: 'Upload your favourite photographs and personalize every detail.' },
  { title: 'Preview Every Page', body: 'See your creation before placing your order.' },
  { title: 'Made Just for You', body: 'We print and deliver your personalized creation to your doorstep.' },
];

/** Facts shared by listing intros: lowest price and the production window across the products shown. */
export function listingFacts(products: ProductSummary[]) {
  const prices = products.map((p) => Number(p.price_from)).filter((n) => Number.isFinite(n) && n > 0);
  const minDays = Math.min(...products.map((p) => p.production_days_min));
  const maxDays = Math.max(...products.map((p) => p.production_days_max));
  const facts = [{ label: 'Designs', value: String(products.length) }];
  if (prices.length) facts.push({ label: 'From', value: formatINR(String(Math.min(...prices))) });
  if (products.length && Number.isFinite(minDays)) facts.push({ label: 'Working days to print', value: `${minDays}–${maxDays} days` });
  return facts;
}

export async function CategoryListing({ slug, fallbackTitle, basePath, orientation }: { slug: string; fallbackTitle: string; basePath?: string; orientation?: Orientation }) {
  const oq = orientation ? `&orientation=${orientation}` : '';
  const [category, products, site, categories] = await Promise.all([
    serverApi<Category>(`/catalog/categories/${slug}/`),
    serverApi<Paginated<ProductSummary>>(`/catalog/products/?category=${slug}${oq}`),
    serverApi<SiteSettings>('/site/', 300),
    serverApi<Category[]>('/catalog/categories/'),
  ]);
  const items = products?.results ?? [];
  // Templates compatible with the lead product of this collection.
  const templates = items[0] ? ((await serverApi<TemplateSummary[]>(`/templates/?product=${items[0].slug}${oq}`)) ?? []) : [];
  const title = category?.name ?? fallbackTitle;
  return (
    <div className="container pb-16 pt-6 md:pb-24 md:pt-8">
      <Breadcrumbs items={[{ href: '/', label: 'Home' }, { href: '/products', label: 'Desk calendars' }, { label: title }]} />
      <PageIntro eyebrow={category?.tagline || 'Collection'} title={title} description={category?.description} aside={items.length ? <FactRow facts={listingFacts(items)} /> : null} />
      {category?.image_url && <CategoryImage url={category.image_url} alt={title} />}
      <CategoryTabs items={collectionTabs(categories)} active={slug} />
      <TrackEvent
        event="view_item_list"
        params={{
          item_list_id: slug,
          item_list_name: title,
          items: items.map((p, index) => ({ item_id: p.slug, item_name: p.name, item_category: p.category_name, price: Number(p.price_from ?? 0), index })),
        }}
      />

      <OrientationFilter basePath={basePath ?? `/collections/${slug}`} active={orientation} />
      <ListingBanners banners={site?.listing_banners} />
      <div className="pt-10 md:pt-14">
        {items.length ? (
          <ProductGrid products={items} priorityCount={2} columns={items.length <= 2 ? 2 : 3} orientation={orientation} />
        ) : (
          <EmptyState title="No calendars here yet" body="New designs are on their way. Browse all desk calendars meanwhile." />
        )}
      </div>

      {templates.length > 0 && (
        <section className="mt-20 md:mt-28" aria-labelledby="listing-templates">
          <SectionHeading eyebrow="Starting points" title="Begin with a design" subtitle="Every design is fully editable: photos, layouts, fonts, colours and dates." action={<TextLink href="/templates">All designs</TextLink>} />
          <ul className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
            {templates.slice(0, 4).map((t) => (
              <li key={t.id}>
                <TemplateCard template={t} href={`/templates/${t.slug}?product=${items[0]!.slug}`} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-20 md:mt-28" aria-label="How your calendar is made">
        <p className="eyebrow mb-6">Made to order</p>
        <NumberedSteps steps={MADE_TO_ORDER_STEPS} />
      </section>

      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
            { '@type': 'ListItem', position: 2, name: 'Desk calendars', item: `${SITE_URL}/products` },
            { '@type': 'ListItem', position: 3, name: title, item: `${SITE_URL}/collections/${slug}` },
          ],
        }}
      />
    </div>
  );
}

export async function categoryMetadata(slug: string, fallback: string) {
  const category = await serverApi<Category>(`/catalog/categories/${slug}/`);
  const name = category?.name || fallback;
  return pageMetadata({
    title: category?.seo_title || `${name}: Personalised 2027 Calendars`,
    description:
      category?.seo_description ||
      category?.description ||
      `${name} from Everfold: personalised 2027 desk calendars with your photographs and dates, previewed page by page and delivered across India.`,
    path: slug === 'desk-calendars' ? '/desk-calendars' : `/collections/${slug}`,
    ogEyebrow: 'Everfold collection',
    image: category?.image_url ? { url: category.image_url, alt: name } : undefined,
  });
}
