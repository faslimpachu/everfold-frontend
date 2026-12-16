import type { Metadata } from 'next';
import { EmptyState } from '@/components/ui/misc';
import { Breadcrumbs, CategoryTabs, FactRow, JsonLd, NumberedSteps, PageIntro, ProductGrid } from '@/features/storefront/components';
import { CategoryImage, collectionTabs, ListingBanners, MADE_TO_ORDER_STEPS, listingFacts } from '@/features/storefront/listing';
import { OrientationFilter, parseOrientation } from '@/features/storefront/orientation-filter';
import { TrackEvent } from '@/components/analytics';
import { breadcrumbJsonLd, itemListJsonLd, pageMetadata } from '@/lib/seo';
import { serverApi } from '@/lib/server-api';
import type { Category, Paginated, ProductSummary, SiteSettings } from '@/types/api';


export async function generateMetadata({ searchParams }: { searchParams: Promise<{ gift?: string; category?: string }> }): Promise<Metadata> {
  const sp = await searchParams;
  // ?category=x duplicates /collections/x; gift and orientation filters are views of /products.
  const canonical = sp.category ? `/collections/${sp.category}` : '/products';
  return pageMetadata({
    title: sp.gift === '1' ? 'Personalised Desk Calendar Gifts' : 'Personalised Desk Calendars 2027',
    description: 'Personalised 2027 desk calendars for families, couples, your own desk and your company: your photographs and dates, designed online, previewed page by page and delivered across India.',
    path: canonical,
    ogEyebrow: 'The 2027 collection',
  });
}

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ gift?: string; category?: string; orientation?: string }> }) {
  const sp = await searchParams;
  const orientation = parseOrientation(sp.orientation);
  const params = new URLSearchParams();
  if (orientation) params.set('orientation', orientation);
  if (sp.gift === '1') params.set('gift', '1');
  if (sp.category) params.set('category', sp.category);
  const [products, categories, site] = await Promise.all([
    serverApi<Paginated<ProductSummary>>(`/catalog/products/?${params.toString()}`),
    serverApi<Category[]>('/catalog/categories/'),
    serverApi<SiteSettings>('/site/', 300),
  ]);
  const items = products?.results ?? [];
  const category = sp.category ? categories?.find((c) => c.slug === sp.category) : undefined;
  const active = sp.gift === '1' ? 'gift' : (sp.category ?? 'all');
  const title = sp.gift === '1' ? 'Gift picks' : (category?.name ?? 'Desk calendars');
  const description =
    sp.gift === '1'
      ? 'Calendars that make a thoughtful present: personal, useful all year, and printed to order.'
      : (category?.description ?? 'Personalised desk calendars for families, couples, your own desk and your company, previewed month by month and printed to order in India.');
  return (
    <div className="container pb-16 pt-6 md:pb-24 md:pt-8">
      <Breadcrumbs items={[{ href: '/', label: 'Home' }, { label: 'Desk calendars' }]} />
      <PageIntro eyebrow="The 2027 collection" title={title} description={description} aside={items.length ? <FactRow facts={listingFacts(items)} /> : null} />
      {category?.image_url && <CategoryImage url={category.image_url} alt={category.name} />}
      <CategoryTabs items={collectionTabs(categories)} active={active} />
      <TrackEvent
        event="view_item_list"
        params={{
          item_list_id: active,
          item_list_name: title,
          items: items.map((p, index) => ({ item_id: p.slug, item_name: p.name, item_category: p.category_name, price: Number(p.price_from ?? 0), index })),
        }}
      />

      <OrientationFilter basePath="/products" params={{ gift: sp.gift, category: sp.category }} active={orientation} />
      <ListingBanners banners={site?.listing_banners} />
      <div className="pt-10 md:pt-14">
        {items.length ? (
          <ProductGrid products={items} priorityCount={3} columns={items.length <= 2 ? 2 : 3} orientation={orientation} />
        ) : (
          <EmptyState title="No calendars found" body="Try another collection." />
        )}
      </div>
      <section className="mt-20 md:mt-28" aria-label="How your calendar is made">
        <p className="eyebrow mb-6">Made to order</p>
        <NumberedSteps steps={MADE_TO_ORDER_STEPS} />
      </section>
      <JsonLd data={breadcrumbJsonLd([{ name: 'Home', path: '/' }, { name: 'Desk calendars', path: '/products' }])} />
      {items.length > 0 && <JsonLd data={itemListJsonLd(title, items.map((p) => ({ name: p.name, path: `/products/${p.slug}`, image: p.image?.url })))} />}
    </div>
  );
}
