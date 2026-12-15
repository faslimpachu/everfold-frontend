import { Check } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Breadcrumbs, JsonLd, ProductGrid, SectionHeading, TextLink } from '@/features/storefront/components';
import { GIFT_GUIDES, giftGuide } from '@/features/seo-content/gift-guides';
import { breadcrumbJsonLd, pageMetadata } from '@/lib/seo';
import { serverApi } from '@/lib/server-api';
import type { Paginated, ProductSummary } from '@/types/api';

export const revalidate = 600;
export const dynamicParams = false;

export function generateStaticParams() {
  return GIFT_GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const g = giftGuide((await params).slug);
  if (!g) return {};
  return pageMetadata({ title: g.title, description: g.description, path: `/gifts/${g.slug}`, ogEyebrow: g.eyebrow, type: 'article' });
}

export default async function GiftGuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const g = giftGuide((await params).slug);
  if (!g) notFound();
  const [products, shipping] = await Promise.all([
    serverApi<Paginated<ProductSummary>>('/catalog/products/?page_size=50'),
    serverApi<{ flat: string; days: [number, number] }>('/shipping/summary/', 3600),
  ]);
  const picked = g.products.map((slug) => products?.results.find((p) => p.slug === slug)).filter((p): p is ProductSummary => !!p);
  const prodMin = Math.min(...picked.map((p) => p.production_days_min));
  const prodMax = Math.max(...picked.map((p) => p.production_days_max));
  const timing = picked.length && shipping?.days ? { prodMin, prodMax, shipMin: shipping.days[0], shipMax: shipping.days[1] } : null;

  return (
    <article className="pb-16 md:pb-24">
      <div className="container pt-6 md:pt-8">
        <Breadcrumbs items={[{ href: '/', label: 'Home' }, { href: '/gifts', label: 'Gift guides' }, { label: g.eyebrow.replace('Gift guide · ', '') }]} />
        <header className="grid gap-8 pb-10 pt-8 md:grid-cols-[1.25fr_1fr] md:items-end md:gap-12 md:pb-14 md:pt-14">
          <div className="space-y-5">
            <p className="eyebrow">{g.eyebrow}</p>
            <h1 className="display-xl text-balance">{g.h1}</h1>
          </div>
          <p className="max-w-md text-[16px] leading-relaxed text-muted-foreground md:pb-2">{g.lead}</p>
        </header>
      </div>


      <div className="container grid gap-12 md:grid-cols-[1fr_2fr]">
        <aside className="h-fit rounded-[22px] bg-secondary p-6 md:p-8">
          <h2 className="text-[18px] font-medium tracking-[-0.02em]">{g.ideas.heading}</h2>
          <ul className="mt-5 space-y-3">
            {g.ideas.items.map((i) => (
              <li key={i} className="flex items-start gap-2.5 text-[14.5px]">
                <Check className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                {i}
              </li>
            ))}
          </ul>
        </aside>
        <div className="max-w-2xl space-y-12">
          {g.sections.map((s) => (
            <section key={s.heading}>
              <h2 className="display-lg text-balance">{s.heading}</h2>
              <p className="mt-5 text-[17px] leading-relaxed text-muted-foreground">{s.body}</p>
            </section>
          ))}
          {timing && (
            <section>
              <h2 className="display-lg text-balance">How long it takes</h2>
              <p className="mt-5 text-[17px] leading-relaxed text-muted-foreground">
                Each calendar is printed to order in {timing.prodMin}–{timing.prodMax} working days, then delivered across India in about {timing.shipMin}–{timing.shipMax} days. For a gift on a
                fixed date, finish your design at least {timing.prodMax + timing.shipMax} days before. See the{' '}
                <Link href="/shipping-policy" className="text-foreground underline underline-offset-4">
                  shipping policy
                </Link>{' '}
                for the details.
              </p>
            </section>
          )}
          <div className="flex flex-wrap gap-3">
            {g.related.map((r) => (
              <TextLink key={r.href} href={r.href}>
                {r.label}
              </TextLink>
            ))}
          </div>
        </div>
      </div>

      {picked.length > 0 && (
        <section className="container mt-20 md:mt-28" aria-label="Calendars for this gift">
          <SectionHeading eyebrow="Calendars for this gift" title="Choose a calendar to start" />
          <ProductGrid products={picked} priorityCount={0} columns={picked.length <= 2 ? 2 : 3} />
        </section>
      )}

      <section className="container mt-20 md:mt-28" aria-label="More gift guides">
        <SectionHeading eyebrow="More ideas" title="Other gift guides" />
        <ul className="grid gap-3 sm:grid-cols-3">
          {GIFT_GUIDES.filter((o) => o.slug !== g.slug).map((o) => (
            <li key={o.slug}>
              <Link href={`/gifts/${o.slug}`} className="block h-full rounded-[18px] bg-secondary p-5 transition-colors hover:bg-muted">
                <span className="block text-[13px] text-muted-foreground">{o.eyebrow}</span>
                <span className="mt-2 block font-medium">{o.h1}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <JsonLd data={breadcrumbJsonLd([{ name: 'Home', path: '/' }, { name: 'Gift guides', path: '/gifts' }, { name: g.title, path: `/gifts/${g.slug}` }])} />
    </article>
  );
}
