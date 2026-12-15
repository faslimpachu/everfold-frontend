import { Check, Plus } from 'lucide-react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import { Breadcrumbs, JsonLd, NumberedSteps, ProductGrid, SectionHeading, Stars, TextLink } from '@/features/storefront/components';
import { MADE_TO_ORDER_STEPS } from '@/features/storefront/listing';
import { ProductGallery, type GallerySlide } from '@/features/storefront/product-gallery';
import { ProductPurchasePanel } from '@/features/storefront/product-purchase';
import { TemplateCard } from '@/features/storefront/template-card';
import { TrackEvent } from '@/components/analytics';
import { COMMERCE_ENABLED } from '@/lib/features';
import { breadcrumbJsonLd, pageMetadata, productJsonLd } from '@/lib/seo';
import { serverApi } from '@/lib/server-api';
import type { Paginated, ProductDetail, ProductSummary, SiteSettings, TemplateSummary } from '@/types/api';

export const revalidate = 120;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = await serverApi<ProductDetail>(`/catalog/products/${slug}/`);
  if (!p) return { title: 'Calendar not found' };
  const image = p.images[0];
  return pageMetadata({
    title: p.seo_title || p.name,
    description: p.seo_description || p.tagline,
    path: `/products/${p.slug}`,
    ogEyebrow: 'Personalised desk calendar',
    image: image ? { url: image.url, alt: image.alt_text || p.name } : undefined,
  });
}

export default async function ProductPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ variant?: string; orientation?: string }> }) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const [product, templates, site, shipping] = await Promise.all([
    serverApi<ProductDetail>(`/catalog/products/${slug}/`),
    serverApi<TemplateSummary[]>(`/templates/?product=${slug}`),
    serverApi<SiteSettings>('/site/', 300),
    serverApi<{ flat: string; days: [number, number] }>('/shipping/summary/', 3600),
  ]);
  if (!product) notFound();
  // The chosen size/orientation lives in the URL, so images, price and compatible designs all follow it.
  const variant =
    product.variants.find((v) => String(v.id) === sp.variant) ??
    product.variants.find((v) => sp.orientation && v.orientation === sp.orientation) ??
    product.variants.find((v) => v.is_default) ??
    product.variants[0];
  const related =
    (await serverApi<Paginated<ProductSummary>>(`/catalog/products/?category=${product.category}`))?.results.filter((p) => p.id !== product.id).slice(0, 3) ?? [];
  const relatedAll = related.length ? related : ((await serverApi<Paginated<ProductSummary>>('/catalog/products/'))?.results.filter((p) => p.id !== product.id).slice(0, 3) ?? []);
  const compatible = (templates ?? []).filter((t) => t.format_code === variant?.format_code);

  // Gallery: admin photographs first, then the real template artwork on a desk stand.
  // Never show a design of the other orientation: use the same design in this format, else the first compatible one.
  const preview = product.preview_template;
  const hero = preview && preview.format_code === variant?.format_code ? preview : (compatible.find((t) => t.name === preview?.name) ?? compatible[0] ?? null);
  const others = compatible.filter((t) => t.slug !== hero?.slug).slice(0, 3);
  const slides: GallerySlide[] = [
    ...product.images.map((image): GallerySlide => ({ type: 'image', image })),
    ...(hero
      ? ([
          { type: 'design', template: hero, pageIndex: 1, label: `${hero.name} · January` },
          { type: 'design', template: hero, pageIndex: 0, label: `${hero.name} · Cover` },
          { type: 'design', template: hero, pageIndex: 7, label: `${hero.name} · July` },
        ] as GallerySlide[])
      : []),
    ...others.map((t): GallerySlide => ({ type: 'design', template: t, pageIndex: 1, label: t.name })),
  ];
  const previewHref = hero ? `/templates/${hero.slug}?product=${product.slug}${variant ? `&variant=${variant.id}` : ''}` : null;

  const sections = [
    (product.overview || product.description) && { id: 'overview', label: 'Overview' },
    product.features.length > 0 && { id: 'features', label: 'Features' },
    product.customization_options.length > 0 && { id: 'personalise', label: 'Personalise' },
    (product.specifications.length > 0 || product.size_material) && { id: 'specifications', label: 'Specifications' },
    { id: 'how-it-works', label: 'How it works' },
    { id: 'delivery', label: 'Delivery' },
    product.faqs.length > 0 && { id: 'faqs', label: 'FAQs' },
  ].filter(Boolean) as { id: string; label: string }[];

  return (
    <div className="pb-16 md:pb-24">
      <div className="container pt-6 md:pt-8">
        <Breadcrumbs items={[{ href: '/', label: 'Home' }, { href: '/products', label: 'Desk calendars' }, { label: product.name }]} />
        <div className="mt-5 grid gap-8 md:mt-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-14">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <ProductGallery slides={slides} name={product.name} />
          </div>
          <div className="space-y-7">
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {product.collections.map((c) => (
                  <Link key={c.slug} href={`/collections/${c.slug}`} className="eyebrow transition-colors hover:border-foreground/40">
                    {c.name}
                  </Link>
                ))}
              </div>
              <h1 className="display-lg text-balance">{product.name}</h1>
              <p className="max-w-md text-[17px] leading-relaxed text-muted-foreground">{product.tagline}</p>
              {product.rating.count > 0 && product.rating.average && (
                <a href="#reviews" className="inline-flex items-center gap-2 text-sm">
                  <Stars rating={product.rating.average} /> <span className="tabular-nums">{product.rating.average}</span>
                  <span className="text-muted-foreground">· {product.rating.count} reviews</span>
                </a>
              )}
            </div>

            <ProductPurchasePanel product={product} previewHref={previewHref} selectedVariantId={variant?.id} />

            {product.highlights.length > 0 && (
              <ul className="grid gap-2.5 border-t border-border pt-6 sm:grid-cols-2">
                {product.highlights.map((h) => (
                  <li key={h} className="flex items-start gap-2.5 text-[14.5px]">
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-highlight text-foreground" aria-hidden>
                      <Check className="size-3" strokeWidth={2.5} />
                    </span>
                    {h}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* In-page navigation */}
      <nav aria-label="On this page" className="container mt-16 md:mt-24">
        <ul className="no-scrollbar flex gap-2 overflow-x-auto border-y border-border py-3">
          {sections.map((s) => (
            <li key={s.id} className="shrink-0">
              <a href={`#${s.id}`} className="inline-flex min-h-10 items-center rounded-full px-4 text-[14px] text-foreground/70 transition-colors hover:bg-secondary hover:text-foreground">
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {(product.overview || product.description) && (
        <section id="overview" className="container mt-14 scroll-mt-28 md:mt-20" aria-labelledby="pdp-overview">
          <div className="grid gap-6 md:grid-cols-[1fr_2fr]">
            <p className="eyebrow h-fit">Product overview</p>
            <div>
              <h2 id="pdp-overview" className="display-lg max-w-2xl text-balance">
                {product.tagline || product.name}
              </h2>
              <div className="prose-cms prose-lead mt-6 max-w-2xl">
                <ReactMarkdown>{product.overview || product.description}</ReactMarkdown>
              </div>
            </div>
          </div>
        </section>
      )}

      {product.features.length > 0 && (
        <section id="features" className="container mt-20 scroll-mt-28 md:mt-28" aria-labelledby="pdp-features">
          <SectionHeading eyebrow="Features and benefits" title="Made to be looked at every day" />
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {product.features.map((f, i) => (
              <li key={f.title} className="rounded-[22px] bg-secondary p-6">
                <span className="text-[2rem] font-light tabular-nums leading-none text-foreground/35">{String(i + 1).padStart(2, '0')}</span>
                <h3 className="mt-6 text-[18px] font-medium tracking-[-0.02em]">{f.title}</h3>
                {f.body && <p className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">{f.body}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {product.customization_options.length > 0 && (
        <section id="personalise" className="container mt-20 scroll-mt-28 md:mt-28" aria-labelledby="pdp-personalise">
          <div className="panel grain bg-ember px-6 py-12 text-white md:px-12 md:py-16">
            <div className="grid gap-10 md:grid-cols-[1fr_1.4fr]">
              <div>
                <p className="glass-pill-dark">Customization options</p>
                <h2 id="pdp-personalise" className="display-lg mt-5 text-balance">
                  Everything you can make your own
                </h2>
                <p className="mt-4 max-w-sm text-white/70">Change any of it on any month, and preview all {product.page_count} pages before you order.</p>
              </div>
              <ul className="grid gap-2.5 sm:grid-cols-2">
                {product.customization_options.map((o) => (
                  <li key={o} className="flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3.5 text-[15px] ring-1 ring-inset ring-white/15 backdrop-blur-md">
                    <Check className="size-4 shrink-0 text-[#FF7145]" aria-hidden />
                    {o}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {(product.specifications.length > 0 || product.size_material) && (
        <section id="specifications" className="container mt-20 scroll-mt-28 md:mt-28" aria-labelledby="pdp-specs">
          <div className="grid gap-8 md:grid-cols-[1fr_2fr]">
            <div>
              <p className="eyebrow">Product specifications</p>
              <h2 id="pdp-specs" className="display-lg mt-5">
                Size &amp; material
              </h2>
              {product.size_material && <p className="mt-4 max-w-sm whitespace-pre-line text-muted-foreground">{product.size_material}</p>}
            </div>
            {product.specifications.length > 0 && (
              <dl className="divide-y divide-border border-y border-border">
                {product.specifications.map((s) => (
                  <div key={s.label} className="grid gap-1 py-4 sm:grid-cols-[220px_1fr] sm:gap-6">
                    <dt className="text-muted-foreground">{s.label}</dt>
                    <dd className="font-medium">{s.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </section>
      )}

      <section id="how-it-works" className="container mt-20 scroll-mt-28 md:mt-28" aria-labelledby="pdp-how">
        <div className="panel bg-secondary px-6 py-12 md:px-12 md:py-16">
          <p className="eyebrow">How personalization works</p>
          <h2 id="pdp-how" className="display-lg mb-10 mt-5 max-w-xl text-balance">
            From your photos to a printed calendar
          </h2>
          <NumberedSteps steps={MADE_TO_ORDER_STEPS} />
        </div>
      </section>

      <section id="delivery" className="container mt-20 scroll-mt-28 md:mt-28" aria-labelledby="pdp-delivery">
        <div className="grid gap-8 md:grid-cols-[1fr_2fr]">
          <p className="eyebrow h-fit">Production and delivery</p>
          <div className="max-w-2xl">
            <h2 id="pdp-delivery" className="display-lg text-balance">
              Printed to order in {product.production_days_min}–{product.production_days_max} working days
            </h2>
            {product.delivery_info && <p className="mt-5 whitespace-pre-line text-[16px] leading-relaxed text-muted-foreground">{product.delivery_info}</p>}
            <p className="mt-5 text-[15px] text-muted-foreground">
              Shipped with tracking once printed. See our{' '}
              <Link href="/shipping-policy" className="text-foreground underline underline-offset-4">
                shipping
              </Link>{' '}
              and{' '}
              <Link href="/refund-policy" className="text-foreground underline underline-offset-4">
                cancellation &amp; refund
              </Link>{' '}
              policies for the details.
            </p>
          </div>
        </div>
      </section>

      {product.faqs.length > 0 && (
        <section id="faqs" className="container mt-20 scroll-mt-28 md:mt-28" aria-labelledby="pdp-faqs">
          <div className="grid gap-8 md:grid-cols-[1fr_2fr]">
            <div>
              <p className="eyebrow">FAQs</p>
              <h2 id="pdp-faqs" className="display-lg mt-5">
                Good to know
              </h2>
            </div>
            <div className="border-t border-border">
              {product.faqs.map((f) => (
                <details key={f.question} className="group border-b border-border">
                  <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-medium [&::-webkit-details-marker]:hidden">
                    {f.question}
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary transition-all duration-300 group-open:rotate-45 group-open:bg-accent" aria-hidden>
                      <Plus className="size-4" />
                    </span>
                  </summary>
                  <p className="pb-5 pr-12 leading-relaxed text-muted-foreground">{f.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      {compatible.length > 0 && (
        <section id="templates" className="container mt-20 md:mt-28" aria-labelledby="pdp-templates">
          <SectionHeading eyebrow="Designs" title="Start from a design" subtitle="Every design opens with your size already chosen; change photos, layouts, fonts and colours on every page." action={<TextLink href="/templates">All designs</TextLink>} />
          <ul className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4">
            {compatible.slice(0, 8).map((t) => (
              <li key={t.id}>
                <TemplateCard template={t} href={`/templates/${t.slug}?product=${product.slug}&variant=${variant?.id}`} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {relatedAll.length > 0 && (
        <section className="container mt-20 md:mt-28" aria-label="Related products">
          <SectionHeading eyebrow="Related products" title="More desk calendars" action={<TextLink href="/products">All desk calendars</TextLink>} />
          <ProductGrid products={relatedAll} columns={3} />
        </section>
      )}

      <TrackEvent
        event="view_item"
        params={{
          currency: 'INR',
          value: Number(variant?.price ?? product.price_from ?? 0),
          items: [{ item_id: product.slug, item_name: product.name, item_category: product.category_name, item_variant: variant?.name, price: Number(variant?.price ?? product.price_from ?? 0) }],
        }}
      />
      <JsonLd
        data={productJsonLd(product, {
          brand: site?.brand_name || 'Everfold',
          purchasable: COMMERCE_ENABLED,
          shippingFlat: shipping?.flat ?? null,
          shippingDays: shipping?.days ?? null,
        })}
      />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Desk calendars', path: '/products' },
          { name: product.name, path: `/products/${product.slug}` },
        ])}
      />
    </div>
  );
}
