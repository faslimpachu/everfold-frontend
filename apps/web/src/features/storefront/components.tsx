import { ArrowUpRight, ChevronRight, Star } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { cn, formatINR } from '@/lib/utils';
import type { Banner, ProductSummary } from '@/types/api';
import { FORMATS } from '@cal/design-core/formats';
import { DeskFlipbook } from './desk-mockup';
import type { Orientation } from './orientation-filter';
import { prefetchFor } from '@/lib/navigation';

export function Price({ value, compareAt, from = false, className }: { value: string | null; compareAt?: string | null; from?: boolean; className?: string }) {
  if (!value) return <span className={cn('text-sm text-muted-foreground', className)}>Price on request</span>;
  return (
    <span className={cn('inline-flex items-baseline gap-2 tabular-nums', className)}>
      <span>
        {from && <span className="mr-1 text-[0.8em] font-normal opacity-70">from</span>}
        {formatINR(value)}
      </span>
      {compareAt && Number(compareAt) > Number(value) && <span className="text-[0.85em] font-normal line-through opacity-60">{formatINR(compareAt)}</span>}
    </span>
  );
}

/**
 * Product card: the photograph on a stone plate with one frosted label, then category, name and price.
 * No borders or shadows, the image carries the card.
 */
export function ProductCard({ product, priority = false, size = 'default', orientation }: { product: ProductSummary; priority?: boolean; size?: 'default' | 'large'; orientation?: Orientation }) {
  const saving = product.compare_at_price && Number(product.compare_at_price) > Number(product.price_from) ? Math.round((1 - Number(product.price_from) / Number(product.compare_at_price)) * 100) : 0;
  const badge = saving ? `Save ${saving}%` : product.is_bestseller ? 'Best seller' : product.is_gift_pick ? 'Gift pick' : null;
  const large = size === 'large';
  // The calendar is sized by its shape so binding and easel always fit inside the picture box: a portrait page
  // drawn at full width is taller than the box (it was cut off at the bottom on phones).
  const t = product.preview_template;
  const portrait = t ? FORMATS[t.format_code]?.orientation === 'portrait' : false;
  const mockupWidth = portrait ? (large ? 'max-w-[62%] sm:max-w-[50%]' : 'max-w-[62%] sm:max-w-[80%]') : large ? 'max-w-[86%] sm:max-w-[82%]' : 'max-w-[92%]';
  return (
    <Link href={orientation ? `/products/${product.slug}?orientation=${orientation}` : `/products/${product.slug}`} className="group flex h-full flex-col">
      <div className={cn('relative overflow-hidden rounded-[22px] bg-secondary', large ? 'aspect-square sm:aspect-[5/4]' : 'aspect-square sm:aspect-[4/5]')}>
        {product.preview_template ? (
          // The product's own design, cover page, drawn in its real format (with an orientation filter: that orientation's layout).
          <div className="grid size-full place-items-center bg-secondary px-[8%] transition-transform duration-700 ease-out group-hover:scale-[1.03]">
            <DeskFlipbook template={product.preview_template} mode="hover" indicator={false} className={cn('w-full', mockupWidth)} />
          </div>
        ) : product.image ? (
          <Image
            src={product.image.url}
            alt={product.image.alt}
            fill
            sizes={size === 'large' ? '(min-width: 1024px) 50vw, 100vw' : '(min-width: 1280px) 25vw, (min-width: 640px) 50vw, 100vw'}
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
            priority={priority}
          />
        ) : (
          <div className="grid size-full place-items-center text-5xl font-light tracking-tight text-muted-foreground/50">2027</div>
        )}
        {badge && <span className="glass-pill absolute left-4 top-4">{badge}</span>}
        <span className="absolute bottom-4 right-4 grid size-11 translate-y-2 place-items-center rounded-full bg-white text-foreground opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
          <ArrowUpRight className="size-[18px]" aria-hidden />
        </span>
      </div>
      <div className="flex flex-1 items-start justify-between gap-4 pt-4">
        <div className="min-w-0">
          <p className="text-[13px] text-muted-foreground">{product.category_name}</p>
          <h3 className={cn('mt-0.5 text-balance font-medium leading-snug tracking-[-0.02em]', size === 'large' ? 'text-[1.4rem]' : 'text-[17px]')}>{product.name}</h3>
          {product.tagline && <p className="mt-1 line-clamp-2 text-[14px] leading-relaxed text-muted-foreground">{product.tagline}</p>}
        </div>
        <Price value={product.price_from} compareAt={product.compare_at_price} className="shrink-0 flex-col items-end gap-0 pt-[18px] text-right text-[16px] font-medium tracking-[-0.01em]" />
      </div>
    </Link>
  );
}

export function ProductGrid({ products, priorityCount = 0, columns = 4, orientation }: { products: ProductSummary[]; priorityCount?: number; columns?: 2 | 3 | 4; orientation?: Orientation }) {
  const cols = columns === 2 ? 'sm:grid-cols-2' : columns === 3 ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';
  return (
    <ul className={cn('grid gap-x-5 gap-y-12', cols)}>
      {products.map((p, i) => (
        <li key={p.id} className="h-full">
          <ProductCard product={p} priority={i < priorityCount} size={columns === 2 ? 'large' : 'default'} orientation={orientation} />
        </li>
      ))}
    </ul>
  );
}

export function SectionHeading({ eyebrow, title, subtitle, action, align = 'left' }: { eyebrow?: string; title: string; subtitle?: string; action?: React.ReactNode; align?: 'left' | 'center' }) {
  if (align === 'center') {
    return (
      <div className="mx-auto mb-12 flex max-w-2xl flex-col items-center gap-5 text-center md:mb-16">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2 className="display-lg text-balance">{title}</h2>
        {subtitle && <p className="max-w-xl text-[16px] leading-relaxed text-muted-foreground">{subtitle}</p>}
        {action}
      </div>
    );
  }
  // Reference layout: pill tag on the left, headline + lead on the right, action under the lead.
  return (
    <div className="mb-10 grid gap-5 md:mb-14 md:grid-cols-[1fr_2fr] md:gap-10">
      <div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}</div>
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between md:gap-10">
        <div className="max-w-2xl space-y-4">
          <h2 className="display-lg text-balance">{title}</h2>
          {subtitle && <p className="max-w-xl text-[16px] leading-relaxed text-muted-foreground">{subtitle}</p>}
        </div>
        {action}
      </div>
    </div>
  );
}

/** Outlined pill link with a diagonal arrow ("All collections ↗"). */
export function TextLink({ href, children, dark = false }: { href: string; children: React.ReactNode; dark?: boolean }) {
  return (
    <Link
      href={href}
      prefetch={prefetchFor(href)}
      className={cn(
        'group inline-flex h-11 w-fit shrink-0 items-center gap-1.5 rounded-full border pl-5 pr-4 text-[14px] transition-colors',
        dark ? 'border-white/25 text-white hover:border-white/60' : 'border-foreground/15 text-foreground hover:border-foreground/50',
      )}
    >
      {children}
      <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:-translate-y-px group-hover:translate-x-px" />
    </Link>
  );
}

export function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex text-foreground" aria-label={`${rating} out of 5 stars`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} className={cn('size-3.5', i < Math.round(rating) ? 'fill-current' : 'opacity-30')} aria-hidden />
      ))}
    </span>
  );
}

export function Breadcrumbs({ items }: { items: { href?: string; label: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-[13px] text-muted-foreground">
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((item, i) => (
          <li key={i} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="size-3.5 opacity-50" aria-hidden />}
            {item.href ? (
              <Link href={item.href} className="-my-3 inline-flex min-h-11 items-center rounded-md px-1.5 transition-colors hover:text-foreground">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="px-1.5 py-0.5 font-medium text-foreground">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}

/** Collection / format chips; scroll sideways on phones. */
export function CategoryTabs({ items, active }: { items: { href: string; label: string; key: string }[]; active: string }) {
  return (
    <nav aria-label="Collections" className="no-scrollbar -mx-4 snap-x overflow-x-auto scroll-px-4 px-4 [mask-image:linear-gradient(to_right,#000_calc(100%-2rem),transparent)] sm:[mask-image:none]">
      <ul className="flex w-max gap-2 pr-6 sm:pr-0">
        {items.map((it) => (
          <li key={it.key}>
            <Link
              href={it.href}
              aria-current={it.key === active ? 'page' : undefined}
              className={cn(
                'inline-flex h-11 snap-start items-center whitespace-nowrap rounded-full border px-4 text-[14px] transition-colors',
                it.key === active ? 'border-foreground bg-foreground text-white' : 'border-foreground/15 text-foreground/70 hover:border-foreground/40 hover:text-foreground',
              )}
            >
              {it.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Numbered steps: light oversized numerals over a hairline, no boxes. */
export function NumberedSteps({ steps }: { steps: { title: string; body: string }[] }) {
  return (
    <ol className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
      {steps.map((s, i) => (
        <li key={s.title} className="border-t border-foreground/15 pt-6">
          <span className="block text-[3.25rem] font-light leading-none tracking-[-0.05em] text-foreground/55 tabular-nums" aria-hidden>
            {String(i + 1).padStart(2, '0')}
          </span>
          <h3 className="mt-8 text-[18px] font-medium tracking-[-0.02em]">{s.title}</h3>
          <p className="mt-2 max-w-sm text-[14.5px] leading-relaxed text-muted-foreground">{s.body}</p>
        </li>
      ))}
    </ol>
  );
}

/** Page opener: pill tag + big title left, lead + optional facts right. */
export function PageIntro({ eyebrow, title, description, aside }: { eyebrow?: string; title: string; description?: string | null; aside?: React.ReactNode }) {
  return (
    <header className="grid grid-cols-[minmax(0,1fr)] gap-8 pb-10 pt-8 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:items-end md:gap-12 md:pb-14 md:pt-14">
      <div className="space-y-5">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="display-xl text-balance">{title}</h1>
      </div>
      {(description || aside) && (
        <div className="space-y-6 md:pb-2">
          {description && <p className="max-w-md text-[16px] leading-relaxed text-muted-foreground">{description}</p>}
          {aside}
        </div>
      )}
    </header>
  );
}

/** Numbers row (reference: "facts about us in numbers"): light numerals, quiet labels, no boxes. */
export function FactRow({ facts }: { facts: { label: string; value: string }[] }) {
  return (
    // Up to 3 facts sit in one row at every width (none left alone on a second line); 4 or more form a 2 × 2 grid
    // on phones. Numerals shrink with the screen.
    <dl className={cn('grid gap-x-3 sm:gap-x-4 lg:gap-x-6', facts.length <= 3 ? 'auto-cols-fr grid-flow-col' : 'grid-cols-2 gap-y-8 sm:grid-cols-[repeat(auto-fit,minmax(8rem,1fr))]')}>
      {facts.map((f) => (
        <div key={f.label} className="flex min-w-0 flex-col-reverse items-center justify-end text-center">
          <dt className="mt-2 max-w-[11rem] text-[12px] leading-snug text-muted-foreground sm:text-[13px]">{f.label}</dt>
          <dd className="whitespace-nowrap text-[clamp(1.25rem,6.2vw,2rem)] font-light leading-none tracking-[-0.05em] tabular-nums md:text-[clamp(1.4rem,2.9vw,2.75rem)]">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Admin-managed promo banners (Admin → Content → Banners, placement "Homepage" or "Product listing").
 * Image above, text below on a calm surface. No text over photography, no gradient scrims.
 */
export function PromoBanners({ banners }: { banners: Banner[] }) {
  if (!banners.length) return null;
  const cols = banners.length === 1 ? '' : banners.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-2 lg:grid-cols-3';
  return (
    <ul className={cn('grid gap-5', cols)}>
      {banners.map((b) => {
        const body = (
          <div className={cn('group grid h-full overflow-hidden rounded-[22px] bg-secondary', banners.length === 1 && b.image_url && 'md:grid-cols-2')}>
            {b.image_url && (
              <div className="relative aspect-[16/9] overflow-hidden bg-mist md:aspect-auto md:min-h-[220px]">
                <Image src={b.image_url} alt="" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.02]" />
              </div>
            )}
            <div className="flex flex-col justify-center gap-2 p-6 md:p-8">
              <p className="text-balance text-[1.5rem] font-medium leading-tight tracking-[-0.035em]">{b.title}</p>
              {b.subtitle && <p className="max-w-md text-[14px] text-muted-foreground">{b.subtitle}</p>}
              {b.href && (
                <span className="mt-2 inline-flex w-fit items-center gap-1.5 text-[14px] text-foreground underline-offset-4 group-hover:underline">
                  Shop now <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              )}
            </div>
          </div>
        );
        return <li key={b.id}>{b.href ? <Link href={b.href} className="block h-full">{body}</Link> : body}</li>;
      })}
    </ul>
  );
}
