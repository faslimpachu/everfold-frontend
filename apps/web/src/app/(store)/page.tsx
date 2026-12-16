import { ArrowUpRight, Check, Heart, Plus } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { Reveal } from '@/components/motion/reveal';
import { Button } from '@/components/ui/button';
import { FactRow, NumberedSteps, ProductCard, PromoBanners, SectionHeading, Stars, TextLink } from '@/features/storefront/components';
import { FreeToDesign, storeFacts } from '@/features/storefront/marketing';
import { NewsletterForm } from '@/features/storefront/newsletter-form';
import { PageFlip, TemplatePreview, TemplateStripCard } from '@/features/storefront/template-card';
import { DeskFlipbook } from '@/features/storefront/desk-mockup';
import { serverApi } from '@/lib/server-api';
import { cn, formatINR, templateSummary } from '@/lib/utils';
import { JsonLd } from '@/features/storefront/components';
import { organizationJsonLd, websiteJsonLd } from '@/lib/seo';
import type { Metadata } from 'next';
import type { Category, HomeData, ProductSummary, SiteSettings, TemplateSummary } from '@/types/api';
import { prefetchFor } from '@/lib/navigation';

export const revalidate = 60;

export const metadata: Metadata = { alternates: { canonical: '/' } };

type Section = HomeData['sections'][number];
type Img = { url: string; alt: string };

/** Primary call to action: ink pill with an ember arrow disc (the reference's signature button). */
function PrimaryCta({ href, children, light = false, className }: { href: string; children: React.ReactNode; light?: boolean; className?: string }) {
  return (
    <Link
      href={href}
      prefetch={prefetchFor(href)}
      className={cn(
        'group inline-flex h-12 items-center justify-center gap-3 rounded-full pl-6 pr-1.5 text-[15px] font-medium tracking-[-0.01em] transition-colors',
        light ? 'bg-white text-foreground hover:bg-white/90' : 'bg-foreground text-white hover:bg-foreground/85',
        className,
      )}
    >
      {children}
      <span className="grid size-9 place-items-center rounded-full bg-accent text-foreground transition-transform duration-300 group-hover:rotate-45">
        <ArrowUpRight className="size-[18px]" aria-hidden />
      </span>
    </Link>
  );
}

/* ------------------------------------------------------------------------------------------------
 * Hero: editorial split. Copy, price and calls to action on the left; the signature designs
 * standing on a desk on the right, exactly as they print.
 * ---------------------------------------------------------------------------------------------- */

const HERO_FEATURE_SLUGS = ['everfold-golden-hours-a5-landscape', 'everfold-twelve-months-of-us-a5-portrait'];

/** "Our most-loved calendars", in order (admin: bestsellers section data "templates": [slugs]). */
const MOST_LOVED_SLUGS = [
  'everfold-golden-hours-a5-landscape',
  'everfold-little-chapters-a5-portrait',
  'everfold-twelve-months-of-us-a5-portrait',
  'love-story-a5-portrait',
  'modern-minimal-corner-inset-a5-portrait',
  'modern-minimal-corner-polaroid-a5-portrait',
];

/** Calm studio grey behind the corporate calendar (no colour glow). */
const CORPORATE_SURFACE = 'bg-[linear-gradient(165deg,#f4f3f0_0%,#e6e4df_100%)]';

/** Warm gold across the whole band (the shared .bg-sun glow is too pale at the top of a tall section). */
const MOST_LOVED_SURFACE =
  'radial-gradient(70% 55% at 15% 0%, rgb(255 236 186) 0%, transparent 70%), radial-gradient(65% 55% at 95% 100%, rgb(240 176 52 / 0.85), transparent 72%), linear-gradient(160deg, #fbecc4 0%, #f4d78c 55%, #eec466 100%)';

const FORMAT_LABEL: Record<string, string> = { A5_PORTRAIT: 'Desk calendar · Portrait', A5_LANDSCAPE: 'Desk calendar · Landscape' };

/* ------------------------------------------------------------------------------------------------
 * Most-loved calendars: the highlighted band. Six chosen designs on white cards over a warm grain
 * surface, so the section stands apart from the plain sections around it.
 * ---------------------------------------------------------------------------------------------- */
function MostLoved({ s, templates }: { s: Section; templates: TemplateSummary[] }) {
  return (
    <section className="container py-14 md:py-20" aria-labelledby="most-loved-title" data-testid="most-loved">
      <Reveal>
        <div className="grain overflow-hidden rounded-[28px] px-4 py-10 ring-1 ring-[#e9c46a]/60 sm:px-8 md:rounded-[36px] md:px-12 md:py-14" style={{ background: MOST_LOVED_SURFACE }}>
          <div className="mb-8 flex flex-col gap-6 md:mb-12 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl space-y-4">
              <p className="inline-flex items-center gap-2 rounded-full bg-white/75 px-3.5 py-1.5 text-[13px] font-medium backdrop-blur-md">
                <Heart className="size-3.5 fill-accent text-accent" aria-hidden />
                {s.eyebrow || 'Customer favourites'}
              </p>
              <h2 id="most-loved-title" className="display-lg text-balance">
                {/* keep hyphenated words ("most-loved") on one line */}
                {s.title.split(' ').map((word, i) => (
                  <span key={i} className={word.includes('-') ? 'whitespace-nowrap' : undefined}>
                    {i > 0 ? ' ' : ''}
                    {word}
                  </span>
                ))}
              </h2>
              <p className="max-w-xl text-[16px] leading-relaxed text-foreground/75">{s.subtitle || 'Six favourite designs, ready for your photos and dates.'}</p>
            </div>
            <PrimaryCta href={s.cta_href || '/templates'} className="self-start md:self-auto">
              {s.cta_label || 'See all designs'}
            </PrimaryCta>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 md:gap-5 lg:grid-cols-3">
            {templates.map((t) => {
              const landscape = t.format_code.includes('LANDSCAPE');
              return (
                <li key={t.slug}>
                  <Link
                    href={`/templates/${t.slug}`}
                    className="group flex h-full flex-col rounded-[22px] bg-white p-3 shadow-[0_24px_48px_-28px_rgb(80_50_0/0.45)] transition-transform duration-300 hover:-translate-y-1 sm:p-4"
                  >
                    <div className="relative flex h-[260px] items-center justify-center rounded-[16px] bg-[#f6f3ee] sm:h-[300px]">
                      <span className="absolute left-3 top-3 z-10 inline-flex items-center gap-1 rounded-full bg-foreground px-2.5 py-1 text-[11px] font-medium tracking-wide text-background">
                        <Heart className="size-3 fill-current" aria-hidden /> Most loved
                      </span>
                      <div
                        className="shadow-[0_18px_36px_-20px_rgb(17_19_24/0.5)] transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                        style={{ width: landscape ? '82%' : '56%' }}
                      >
                        <PageFlip template={t} />
                      </div>
                    </div>
                    <div className="flex items-end justify-between gap-3 px-1 pb-1 pt-4">
                      <div className="min-w-0">
                        <p className="truncate text-[17px] font-medium leading-tight tracking-[-0.02em]">{t.name}</p>
                        <p className="mt-1 text-[13px] text-muted-foreground">{FORMAT_LABEL[t.format_code] ?? t.category.name}</p>
                      </div>
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-foreground transition-transform duration-300 group-hover:rotate-45" aria-hidden>
                        <ArrowUpRight className="size-[18px]" />
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </Reveal>
    </section>
  );
}

/** Lowest live price on the store, with its struck "was" price, for the hero's price line. */
function heroPrice(products: ProductSummary[]) {
  const priced = products.filter((p) => Number(p.price_from) > 0).sort((a, b) => Number(a.price_from) - Number(b.price_from));
  const p = priced[0];
  if (!p) return null;
  const price = Number(p.price_from);
  const was = Number(p.compare_at_price ?? 0);
  return { price, was: was > price ? was : 0, save: was > price ? Math.round((1 - price / was) * 100) : 0 };
}

/** The stage: the two signature designs standing on a desk, as they arrive. Real rendered templates, no stock photos. */
function HeroStage({ landscape, portrait, more, total }: { landscape?: TemplateSummary; portrait?: TemplateSummary; more: TemplateSummary[]; total: number }) {
  return (
    <div className="relative">
      <div className="relative aspect-[10/9] overflow-hidden rounded-[32px] bg-[radial-gradient(120%_90%_at_70%_15%,#ffffff_0%,#f4f1ec_55%,#ece7df_100%)] ring-1 ring-black/[0.06] shadow-[0_40px_80px_-48px_rgb(12_12_12/0.35)]">
        {/* desk surface */}
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-[30%] bg-gradient-to-b from-[#e6e0d6] to-[#d9d1c4]" />
        <div aria-hidden className="absolute inset-x-0 bottom-[30%] h-px bg-black/[0.06]" />

        {landscape && (
          <Link
            href={`/templates/${landscape.slug}`}
            aria-label={`View the ${landscape.name} design`}
            className="group absolute bottom-[17%] left-[5%] w-[64%] transition-transform duration-500 ease-out hover:-translate-y-2"
          >
            <DeskFlipbook template={landscape} indicator={false} className="w-full" priority sizes="(min-width: 1024px) 30vw, 60vw" />
          </Link>
        )}
        {portrait && (
          <Link
            href={`/templates/${portrait.slug}`}
            aria-label={`View the ${portrait.name} design`}
            className="group absolute bottom-[12%] right-[6%] z-10 w-[34%] transition-transform duration-500 ease-out hover:-translate-y-2"
          >
            <DeskFlipbook template={portrait} indicator={false} delay={1350} className="w-full" stand="wood" sizes="(min-width: 1024px) 16vw, 34vw" />
          </Link>
        )}

        {/* Dates that matter: the product's key idea, as small tags on the scene */}
        <span className="bubble absolute left-[7%] top-[9%] z-20 hidden -rotate-3 bg-white text-foreground shadow-card sm:inline-flex" aria-hidden>
          <span className="mr-1.5 inline-block size-1.5 rounded-full bg-accent align-middle" />
          Mum&rsquo;s birthday · 12 Mar
        </span>
        <span className="bubble absolute right-[8%] top-[14%] z-20 hidden rotate-3 bg-foreground text-white sm:inline-flex lg:hidden xl:inline-flex" aria-hidden>
          Our anniversary · 14 Feb
        </span>

        {/* caption */}
        <div className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 px-5 pb-4 text-[12px] text-foreground/60 md:px-7 md:pb-5">
          <span>
            {landscape?.name}
            {landscape && portrait && <span className="mx-2 text-foreground/30">/</span>}
            {portrait?.name}
          </span>
          <span className="hidden sm:inline">A5 · 13 pages · 200 gsm matte</span>
        </div>
      </div>

      {more.length > 0 && (
        <div className="mt-4 flex items-center gap-3 rounded-full bg-white/70 py-2 pl-2 pr-4 ring-1 ring-black/[0.05] backdrop-blur">
          {/* identical white tiles, each design centred inside, so portrait and landscape stack evenly */}
          <div className="flex shrink-0 -space-x-2">
            {more.map((t, i) => (
              <Link
                key={t.slug}
                href={`/templates/${t.slug}`}
                aria-label={`View the ${t.name} design`}
                className="relative grid size-11 place-items-center overflow-hidden rounded-[10px] border border-black/[0.06] bg-[#efeae2] shadow-[0_6px_14px_-8px_rgb(12_12_12/0.45)] ring-2 ring-white transition-transform duration-300 hover:!z-50 hover:-translate-y-1"
                style={{ zIndex: more.length - i }}
              >
                <div className={FORMAT_LABEL[t.format_code]?.includes('Landscape') ? 'w-[86%]' : 'w-[62%]'}>
                  <TemplatePreview template={t} className="rounded-[2px] ring-1 ring-black/[0.06]" />
                </div>
              </Link>
            ))}
          </div>
          <p className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground">
            {total > 0 ? `${total} designs, each editable` : 'More designs to choose from'}
          </p>
          <Link href="/templates" className="-my-3 inline-flex min-h-11 shrink-0 items-center gap-1 text-[13px] font-medium text-foreground hover:text-accent">
            Browse <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      )}
    </div>
  );
}

function Hero({
  s,
  templates,
  featured,
  products,
  templateCount,
  facts,
}: {
  s: Section;
  templates: TemplateSummary[];
  featured: TemplateSummary[];
  products: ProductSummary[];
  templateCount: number;
  facts: { label: string; value: string }[];
}) {
  const badges = (s.data.badges as string[] | undefined) ?? [];
  const [first, ...rest] = s.title.split(/\r?\n/);
  const price = heroPrice(products);
  const landscape = featured.find((t) => t.orientation === 'landscape') ?? featured[0];
  const portrait = featured.find((t) => t !== landscape && t.orientation !== 'landscape') ?? featured.find((t) => t !== landscape);
  // no near-duplicates of the signature designs (e.g. "Golden Hour" beside "Golden Hours")
  const stem = (name: string) => name.toLowerCase().replace(/s$/, '');
  const more = templates.filter((x) => !featured.some((f) => f.slug === x.slug || stem(f.name) === stem(x.name))).slice(0, 4);

  return (
    <section>
      <div className="relative overflow-hidden bg-secondary">
        <div className="container grid grid-cols-[minmax(0,1fr)] items-center gap-12 pb-14 pt-10 md:pt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-14 lg:pb-20 lg:pt-16 xl:gap-20">
          <div className="max-w-xl">
            {s.eyebrow && (
              <p className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[13px] text-foreground/80 shadow-card">
                <span className="size-1.5 rounded-full bg-accent" aria-hidden />
                {s.eyebrow}
              </p>
            )}
            <h1 className="display-xl mt-6 text-balance lg:text-[clamp(3rem,4.3vw,4.4rem)] lg:leading-[1.02]">
              {first}
              {rest.length > 0 && <span className="block text-accent">{rest.join(' ')}</span>}
            </h1>
            {s.subtitle && <p className="mt-6 max-w-lg text-[16px] leading-relaxed text-muted-foreground md:text-[17px]">{s.subtitle}</p>}

            {price && (
              <div className="mt-8 flex flex-wrap items-baseline gap-x-3 gap-y-1" data-testid="hero-price">
                <span className="text-[13px] text-muted-foreground">From</span>
                <span className="text-[2rem] font-medium leading-none tracking-[-0.04em] tabular-nums">{formatINR(String(price.price))}</span>
                {price.was > 0 && <span className="text-[15px] text-muted-foreground line-through tabular-nums">{formatINR(String(price.was))}</span>}
                {price.save > 0 && <span className="rounded-full bg-accent/12 px-2.5 py-1 text-[12px] font-medium text-[#a32a00]">Save {price.save}%</span>}
                <span className="basis-full text-[12.5px] text-muted-foreground">Per calendar, GST included</span>
              </div>
            )}

            <div className="mt-7 flex flex-col items-stretch gap-2.5 sm:flex-row sm:items-center">
              {s.cta_label && <PrimaryCta href={s.cta_href || '/create'}>{s.cta_label}</PrimaryCta>}
              {s.secondary_cta_label && (
                <Button asChild size="lg" variant="ghost" className="bg-white px-6 hover:bg-white/70">
                  <Link href={s.secondary_cta_href || '/products'} prefetch={prefetchFor(s.secondary_cta_href)}>{s.secondary_cta_label}</Link>
                </Button>
              )}
            </div>

            {badges.length > 0 && (
              <ul className="mt-9 grid gap-2.5 border-t border-black/[0.07] pt-6 text-[13px] text-muted-foreground sm:grid-cols-2">
                {badges.map((b) => (
                  <li key={b} className="flex items-center gap-2">
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-white shadow-card">
                      <Check className="size-3 text-accent" strokeWidth={2.5} aria-hidden />
                    </span>
                    {b}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <HeroStage landscape={landscape} portrait={portrait} more={more} total={templateCount} />
        </div>
      </div>

      {facts.length > 0 && (
        <div className="container py-14 md:py-20">
          <div className="mx-auto max-w-5xl">
            <FactRow facts={facts} />
          </div>
        </div>
      )}
    </section>
  );
}

function facts(products: ProductSummary[], templateCount: number) {
  const prices = products.map((p) => Number(p.price_from)).filter((n) => n > 0);
  const out = [{ value: '13', label: 'Pages: a cover and twelve months' }];
  if (templateCount) out.push({ value: `${templateCount}`, label: 'Editable designer templates' });
  if (prices.length) out.push({ value: formatINR(String(Math.min(...prices))), label: 'Starting price, GST included' });
  if (products.length) out.push({ value: `${Math.min(...products.map((p) => p.production_days_min))}–${Math.max(...products.map((p) => p.production_days_max))} days`, label: 'To print and dispatch' });
  return out;
}

type CollectionItem = { title: string; body: string; href: string; category?: string };

/** Featured collections: admin "Featured" categories (Content → Categories); older JSON lists still work. */
function featuredCollections(s: Section, categories: Category[]): CollectionItem[] {
  const featured = categories.filter((c) => c.is_featured).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  if (featured.length) return featured.map((c) => ({ title: c.name, body: c.description, href: `/collections/${c.slug}`, category: c.slug }));
  return (s.data.collections as CollectionItem[] | undefined) ?? [];
}

const COLLECTION_SURFACES = ['bg-dusk', 'bg-sun', 'bg-flame', 'bg-peach', 'bg-ember'] as const;

/** Collection tiles: each on its own grain colour, the product floating on it like a print on a table. */
function CollectionCards({ items, products, categories, templates }: { items: CollectionItem[]; products: ProductSummary[]; categories: Category[]; templates: TemplateSummary[] }) {
  const cols = items.length === 5 ? 'lg:grid-cols-5' : items.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3';
  return (
    <ul className={`grid gap-x-5 gap-y-10 sm:grid-cols-2 ${cols}`}>
      {items.map((c, i) => {
        const cat = c.category ? categories.find((x) => x.slug === c.category) : undefined;
        const image = cat?.image_url ? { url: cat.image_url, alt: cat.name } : c.category ? products.find((p) => (p.category === c.category || p.collections?.some((x) => x.slug === c.category)) && p.image)?.image : undefined;
        const template = templates[i % Math.max(templates.length, 1)];
        return (
          <li key={c.title}>
            <Link href={c.href} className="group block">
              <div className={cn('grain relative aspect-[4/5] overflow-hidden rounded-[24px]', COLLECTION_SURFACES[i % COLLECTION_SURFACES.length])}>
                <div className="absolute inset-0 grid place-items-center p-[15%] transition-transform duration-700 ease-out group-hover:scale-[1.05]">
                  {image ? (
                    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[10px] shadow-float">
                      <Image src={image.url} alt={image.alt} fill sizes="(min-width: 1024px) 22vw, (min-width: 640px) 40vw, 80vw" className="object-cover" />
                    </div>
                  ) : template ? (
                    <div className="w-[86%] rounded-[6px] bg-white p-[5%] shadow-float">
                      <PageFlip template={template} />
                    </div>
                  ) : null}
                </div>
                <span className="glass-pill absolute left-4 top-4 !text-[13px]">{c.title}</span>
                <span className="absolute bottom-4 right-4 grid size-11 place-items-center rounded-full bg-foreground text-white transition-transform duration-300 group-hover:rotate-45">
                  <ArrowUpRight className="size-[18px]" aria-hidden />
                </span>
              </div>
              <h3 className="mt-4 text-[17px] font-medium tracking-[-0.02em]">{c.title}</h3>
              {c.body && <p className="mt-1 max-w-xs text-[14px] leading-relaxed text-muted-foreground">{c.body}</p>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Image + text split on a stone panel; `flip` alternates the image side. */
function StorySplit({ s, image, template, flip = false, surface }: { s: Section; image?: string; template?: TemplateSummary | null; flip?: boolean; surface: string }) {
  return (
    <section className="container py-3 md:py-4">
      <Reveal>
        <div className="panel grid gap-2 bg-secondary p-2 md:grid-cols-2">
          <div className={cn('grain relative grid aspect-[4/3] place-items-center overflow-hidden rounded-[18px] md:aspect-auto md:min-h-[500px] md:rounded-[26px]', surface, flip && 'md:order-2')}>
            {template ? (
              // A real template standing on a desk (no stock photo), linking to its design page
              <Link
                href={`/templates/${template.slug}`}
                className="group w-[66%] max-w-[400px] py-10 transition-transform duration-500 ease-out hover:-translate-y-2"
                data-testid="story-template"
              >
                <DeskFlipbook template={template} className="w-full" stand="wood" />
                <span className="mx-auto mt-3 flex w-fit items-center gap-2 rounded-full bg-foreground px-3.5 py-1.5 text-[13px] font-medium text-white shadow-card">
                  {template.name}
                  <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:rotate-45" aria-hidden />
                </span>
              </Link>
            ) : image && (
              <div className="relative aspect-[4/5] w-[52%] max-w-[300px] overflow-hidden rounded-[12px] shadow-float">
                <Image src={image} alt={s.image_alt || ''} fill sizes="(min-width: 768px) 24vw, 50vw" className="object-cover" />
              </div>
            )}
          </div>
          <div className="flex flex-col justify-between gap-10 p-6 sm:p-8 md:p-12">
            {s.eyebrow && <p className="eyebrow">{s.eyebrow}</p>}
            <div className="space-y-5">
              <h2 className="display-lg text-balance">{s.title}</h2>
              {s.subtitle && <p className="max-w-md text-[16px] leading-relaxed text-muted-foreground">{s.subtitle}</p>}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                {s.cta_label && <PrimaryCta href={s.cta_href}>{s.cta_label}</PrimaryCta>}
                {s.secondary_cta_label && <TextLink href={s.secondary_cta_href}>{s.secondary_cta_label}</TextLink>}
              </div>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

/** "Why us" bento (Horizon reference): statement card · photograph · numbers card. */
function ShowcaseBento({ s, image }: { s: Section; image?: string }) {
  const points = (s.data.points as string[] | undefined) ?? [];
  const [lead, ...more] = points;
  return (
    <section className="container py-20 md:py-28">
      <Reveal>
        <SectionHeading eyebrow={s.eyebrow} title={s.title} />
        <div className="grid gap-4 md:grid-cols-3">
          <div className="grain bg-ember flex min-h-[380px] flex-col justify-between overflow-hidden rounded-[26px] p-7 text-white md:min-h-[460px]">
            <span className="grid size-11 place-items-center rounded-full bg-white/10 ring-1 ring-inset ring-white/20" aria-hidden>
              <Check className="size-5" />
            </span>
            <div className="space-y-6">
              {s.subtitle && <p className="text-balance text-[21px] leading-[1.3] tracking-[-0.025em] text-white/90">{s.subtitle}</p>}
              {s.cta_label && (
                <PrimaryCta href={s.cta_href} light className="h-11 pl-5 text-[14px]">
                  {s.cta_label}
                </PrimaryCta>
              )}
            </div>
          </div>
          <div className="grain bg-dusk relative min-h-[380px] overflow-hidden rounded-[26px] md:min-h-[460px]">
            {image && (
              <div className="absolute inset-0 grid place-items-center p-[14%]">
                <div className="relative aspect-[4/5] w-full max-w-[280px] rotate-[3deg] overflow-hidden rounded-[12px] shadow-float">
                  <Image src={image} alt={s.image_alt || 'A personalised Everfold calendar'} fill sizes="(min-width: 768px) 24vw, 70vw" className="object-cover" />
                </div>
              </div>
            )}
            {lead && <span className="glass-pill absolute bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap !px-4 !py-2 !text-[13px]">{lead}</span>}
          </div>
          <div className="flex min-h-[380px] flex-col justify-between rounded-[26px] bg-secondary p-7 md:min-h-[460px]">
            <div>
              <p className="text-[4.5rem] font-light leading-none tracking-[-0.06em]">13</p>
              <p className="mt-2 text-[16px] font-medium">Pages, every one previewed</p>
              <p className="mt-1 max-w-[16rem] text-[14px] leading-relaxed text-muted-foreground">A cover and twelve months, exactly as they&rsquo;ll print.</p>
            </div>
            {more.length > 0 && (
              <ul className="space-y-3 border-t border-foreground/10 pt-5">
                {more.map((p) => (
                  <li key={p} className="flex items-center justify-between gap-4 text-[14px]">
                    {p}
                    <span className="size-2 shrink-0 rounded-full bg-accent" aria-hidden />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Reveal>
    </section>
  );
}

export default async function HomePage() {
  const [home, allTemplates, site, storeFactsData] = await Promise.all([serverApi<HomeData>('/cms/home/'), serverApi<TemplateSummary[]>('/templates/', 300), serverApi<SiteSettings>('/site/', 300), storeFacts()]);
  if (!home) {
    return (
      <div className="container py-24 text-center">
        <h1 className="display-lg">We&rsquo;ll be right back</h1>
        <p className="mt-2 text-muted-foreground">Our store is temporarily unavailable. Please try again in a moment.</p>
      </div>
    );
  }
  const products = [...home.featured_products, ...home.bestsellers.filter((b) => !home.featured_products.some((f) => f.id === b.id))];
  const productImages = products.map((p) => p.image).filter((i): i is Img => Boolean(i));
  const templates = home.featured_templates.length ? home.featured_templates : (allTemplates ?? []);
  const templateCount = allTemplates?.length ?? home.featured_templates.length;
  const categories = site?.categories ?? [];
  // The hero spread uses the later templates so the collection tiles (which start at 0) don't repeat them.
  const heroTemplates = templates.length > 4 ? [...templates.slice(templates.length - 4), ...templates.slice(0, templates.length - 4)] : templates;
  // Signature designs at the centre of the hero (admin: hero section data "feature_templates": [slugs]).
  const heroSection = home.sections.find((x) => x.section_type === 'hero');
  const featureSlugs = (heroSection?.data.feature_templates as string[] | undefined) ?? HERO_FEATURE_SLUGS;
  const heroFeatured = (await Promise.all(featureSlugs.map((slug) => serverApi<TemplateSummary>(`/templates/${slug}/`)))).filter((x): x is TemplateSummary => Boolean(x)).map(templateSummary);
  const lovedSection = home.sections.find((x) => x.section_type === 'bestsellers');
  const lovedSlugs = (lovedSection?.data.templates as string[] | undefined) ?? MOST_LOVED_SLUGS;
  const corporateSlug = (home.sections.find((x) => x.section_type === 'corporate')?.data.template as string | undefined) ?? 'corporate-clean-desk';
  const corporateFull = await serverApi<TemplateSummary>(`/templates/${corporateSlug}/`);
  const corporateTemplate = corporateFull ? templateSummary(corporateFull) : null;
  const mostLoved = (await Promise.all(lovedSlugs.map((slug) => serverApi<TemplateSummary>(`/templates/${slug}/`)))).filter((x): x is TemplateSummary => Boolean(x)).map(templateSummary);

  const render = (s: Section) => {
    switch (s.section_type) {
      case 'hero':
        return (
          <div key={s.key}>
            <Hero s={s} templates={heroTemplates} featured={heroFeatured} products={products} templateCount={templateCount} facts={facts(products, templateCount)} />
            {home.banners && home.banners.length > 0 && (
              <section className="container pb-6" aria-label="Offers">
                <PromoBanners banners={home.banners} />
              </section>
            )}
          </div>
        );
      case 'featured_products': {
        const collections = featuredCollections(s, categories);
        if (!collections.length) return null;
        return (
          <section key={s.key} className="container border-t border-border py-20 md:py-28">
            <Reveal>
              <SectionHeading eyebrow={s.eyebrow} title={s.title} subtitle={s.subtitle} action={s.cta_label ? <TextLink href={s.cta_href}>{s.cta_label}</TextLink> : null} />
              <CollectionCards items={collections} products={products} categories={categories} templates={templates} />
            </Reveal>
          </section>
        );
      }
      case 'collections': {
        if (!templates.length) return null;
        // Marquee strip (Hypesonic reference): the list twice, translated by half its width for a seamless loop.
        const strip = templates.slice(0, 8);
        return (
          <section key={s.key} className="container py-3 md:py-4">
            <div className="panel bg-secondary py-14 md:py-20">
              <div className="px-5 sm:px-8 md:px-12">
                <SectionHeading eyebrow={s.eyebrow} title={s.title} subtitle={s.subtitle} action={s.cta_label ? <TextLink href={s.cta_href}>{s.cta_label}</TextLink> : null} />
              </div>
              <div className="group relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_6%,black_94%,transparent)]">
                <ul className="flex w-max animate-marquee gap-4 group-hover:[animation-play-state:paused] motion-reduce:animate-none">
                  {[...strip, ...strip].map((t, i) => (
                    <li key={`${t.id}-${i}`} aria-hidden={i >= strip.length || undefined} inert={i >= strip.length || undefined}>
                      <TemplateStripCard template={t} tone={i} />
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        );
      }
      case 'how_it_works': {
        const steps = (s.data.steps as { title: string; body: string }[] | undefined) ?? [];
        return (
          <section key={s.key} className="container py-20 md:py-28">
            <Reveal>
              <SectionHeading eyebrow={s.eyebrow} title={s.title} subtitle={s.subtitle} action={s.cta_label ? <TextLink href={s.cta_href}>{s.cta_label}</TextLink> : null} />
              <NumberedSteps steps={steps} />
            </Reveal>
          </section>
        );
      }
      case 'showcase':
        return <ShowcaseBento key={s.key} s={s} image={s.image_url ?? productImages[2]?.url ?? productImages[1]?.url} />;
      case 'bestsellers':
        if (mostLoved.length) return <MostLoved key={s.key} s={s} templates={mostLoved} />;
        return home.bestsellers.length ? (
          <section key={s.key} className="container border-t border-border py-20 md:py-28">
            <Reveal>
              <SectionHeading eyebrow={s.eyebrow} title={s.title} subtitle={s.subtitle} action={<TextLink href="/products">All calendars</TextLink>} />
              <ul className="grid gap-x-5 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                {home.bestsellers.slice(0, 6).map((p) => (
                  <li key={p.id}>
                    <ProductCard product={p} />
                  </li>
                ))}
              </ul>
            </Reveal>
          </section>
        ) : null;
      case 'gifting':
        return <StorySplit key={s.key} s={s} image={s.image_url ?? productImages[3]?.url ?? productImages[0]?.url} surface="bg-peach" />;
      case 'corporate':
        // Corporate Clean on a desk (admin: corporate section data "template": slug); an uploaded image still wins.
        return s.image_url || !corporateTemplate ? (
          <StorySplit key={s.key} s={s} image={s.image_url ?? productImages[1]?.url} surface={CORPORATE_SURFACE} flip />
        ) : (
          <StorySplit key={s.key} s={s} template={corporateTemplate} surface={CORPORATE_SURFACE} flip />
        );
      case 'testimonials': {
        // Only genuine reviews: the section disappears when none are published.
        if (!home.testimonials.length) return null;
        return (
          <section key={s.key} className="container py-20 md:py-28">
            <Reveal>
              <SectionHeading eyebrow={s.eyebrow} title={s.title} />
              <div className="grid gap-4 md:grid-cols-3">
                {home.testimonials.slice(0, 3).map((t) => (
                  <figure key={t.id} className="flex flex-col justify-between gap-8 rounded-[22px] bg-secondary p-7">
                    <blockquote className="text-[18px] leading-snug tracking-[-0.02em]">&ldquo;{t.quote}&rdquo;</blockquote>
                    <figcaption className="text-[14px]">
                      {t.rating > 0 && <Stars rating={t.rating} />}
                      <span className="mt-2 block font-medium">{t.name}</span>
                      {t.location && <span className="text-muted-foreground">{t.location}</span>}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </Reveal>
          </section>
        );
      }
      case 'faqs':
        return home.faqs.length ? (
          <section key={s.key} className="container grid gap-10 py-20 md:py-28 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-4">
              {s.eyebrow && <p className="eyebrow">{s.eyebrow}</p>}
              <h2 className="display-lg">{s.title}</h2>
              {s.cta_label && <TextLink href={s.cta_href}>{s.cta_label}</TextLink>}
            </div>
            <div className="border-t border-border lg:col-span-8">
              {home.faqs.map((f) => (
                <details key={f.id} className="group border-b border-border">
                  <summary className="flex min-h-[72px] cursor-pointer list-none items-center justify-between gap-6 py-5 text-[17px] tracking-[-0.015em] [&::-webkit-details-marker]:hidden">
                    {f.question}
                    <span className="grid size-9 shrink-0 place-items-center rounded-full border border-border transition-colors duration-300 group-open:border-accent group-open:bg-accent">
                      <Plus className="size-4 transition-transform duration-300 group-open:rotate-45" aria-hidden />
                    </span>
                  </summary>
                  <p className="max-w-prose pb-6 pr-14 text-[15px] leading-relaxed text-muted-foreground">{f.answer}</p>
                </details>
              ))}
            </div>
          </section>
        ) : null;
      case 'newsletter':
        return (
          <section key={s.key} className="container py-6">
            <div className="panel grid gap-8 bg-secondary p-6 sm:p-10 md:grid-cols-2 md:items-center md:p-14">
              <div className="space-y-4">
                {s.eyebrow && <p className="eyebrow">{s.eyebrow}</p>}
                <h2 className="display-lg text-balance">{s.title}</h2>
                {s.subtitle && <p className="text-muted-foreground">{s.subtitle}</p>}
              </div>
              <NewsletterForm />
            </div>
          </section>
        );
      case 'final_cta':
        return (
          <section key={s.key} className="container py-3 md:py-4">
            <Reveal className="panel grain bg-ember flex min-h-[520px] flex-col items-start justify-between gap-16 px-6 py-10 text-white sm:px-10 md:min-h-[600px] md:px-14 md:py-14">
              {s.eyebrow && <p className="eyebrow !border-white/25 !text-white/85">{s.eyebrow}</p>}
              <div className="w-full space-y-8">
                <h2 className="display-xl max-w-4xl text-balance">{s.title}</h2>
                <div className="flex flex-col gap-8 border-t border-white/15 pt-8 md:flex-row md:items-end md:justify-between">
                  {s.subtitle && <p className="max-w-md text-[16px] leading-relaxed text-white/70">{s.subtitle}</p>}
                  <div className="flex flex-col items-stretch gap-2.5 sm:flex-row sm:items-center">
                    {s.cta_label && (
                      <PrimaryCta href={s.cta_href || '/create'} light>
                        {s.cta_label}
                      </PrimaryCta>
                    )}
                    {s.secondary_cta_label && (
                      <Button asChild size="lg" variant="glass" className="px-6">
                        <Link href={s.secondary_cta_href} prefetch={prefetchFor(s.secondary_cta_href)}>{s.secondary_cta_label}</Link>
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </Reveal>
          </section>
        );
      default:
        return null;
    }
  };

  // "Free to design" sits before the closing sections (FAQs / newsletter / final call to action), or last.
  const closing = home.sections.findIndex((x) => ['faqs', 'newsletter', 'final_cta'].includes(x.section_type));
  const freeAt = closing === -1 ? home.sections.length : closing;
  const free = <FreeToDesign key="free-to-design" facts={storeFactsData} />;
  return (
    <>
      {home.sections.slice(0, freeAt).map(render)}
      {free}
      {home.sections.slice(freeAt).map(render)}
      <JsonLd data={organizationJsonLd(site)} />
      <JsonLd data={websiteJsonLd(site)} />
    </>
  );
}
