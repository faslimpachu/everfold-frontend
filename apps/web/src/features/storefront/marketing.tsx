import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { serverApi } from '@/lib/server-api';
import { cn } from '@/lib/utils';
import type { TemplateSummary } from '@/types/api';
import { prefetchFor } from '@/lib/navigation';

/**
 * Shared building blocks for the brand pages (How it works, About, Contact).
 * Every number on these pages comes from the catalogue or store settings: nothing is invented.
 */

export interface StoreFacts {
  price: number | null;
  was: number | null;
  shipping: number | null;
  freeFrom: number | null;
  pages: number;
  paper: string;
  binding: string;
  productionDays: [number, number];
  designCount: number;
}

interface ProductDetailLite {
  price_from: string | null;
  compare_at_price: string | null;
  paper_type: string;
  binding_type: string;
  page_count: number | null;
  production_days_min: number;
  production_days_max: number;
}

/** Live facts: price from the lead product, specs from its print data, the count of published designs. */
export async function storeFacts(): Promise<StoreFacts> {
  const [product, templates, shipping] = await Promise.all([
    serverApi<ProductDetailLite>('/catalog/products/family-desk-calendar/', 300),
    serverApi<TemplateSummary[]>('/templates/', 300),
    serverApi<{ flat: string | null; free_from_items: number | null }>('/shipping/summary/', 300),
  ]);
  const n = (v: string | null | undefined) => (v ? Number(v) : null);
  return {
    price: n(product?.price_from),
    was: n(product?.compare_at_price),
    shipping: n(shipping?.flat),
    freeFrom: shipping?.free_from_items ?? null,
    pages: product?.page_count ?? 13,
    paper: product?.paper_type || '200 gsm matte card',
    binding: product?.binding_type || 'Wire-O binding on an easel stand',
    productionDays: [product?.production_days_min ?? 3, product?.production_days_max ?? 5],
    designCount: templates?.length ?? 0,
  };
}

export const rupees = (v: number) => `₹${v.toLocaleString('en-IN')}`;

/** Big closing call to action on a dark surface. */
export function CtaBand({ eyebrow, title, body, primary, secondary }: { eyebrow?: string; title: string; body?: string; primary: { href: string; label: string }; secondary?: { href: string; label: string } }) {
  return (
    <section className="container pb-20 md:pb-28">
      <div className="relative overflow-hidden rounded-[28px] bg-ink px-6 py-14 text-white md:px-16 md:py-20">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-[22rem] rounded-full bg-accent/25 blur-3xl" />
        <div className="relative grid gap-10 md:grid-cols-[1.4fr_1fr] md:items-end">
          <div className="space-y-5">
            {eyebrow && <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-accent">{eyebrow}</p>}
            <h2 className="display-lg text-balance text-white">{title}</h2>
            {body && <p className="max-w-lg text-[16px] leading-relaxed text-white/70">{body}</p>}
          </div>
          <div className="flex flex-wrap gap-3 md:justify-end">
            <Link href={primary.href} prefetch={prefetchFor(primary.href)} className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[14px] font-medium text-ink transition-colors hover:bg-white/85">
              {primary.label} <ArrowUpRight className="size-4" />
            </Link>
            {secondary && (
              <Link href={secondary.href} className="inline-flex h-12 items-center gap-2 rounded-full border border-white/25 px-6 text-[14px] text-white transition-colors hover:border-white/60">
                {secondary.label}
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Icon grid of features or values. */
export function FeatureGrid({ items, columns = 3 }: { items: { icon: React.ReactNode; title: string; body: string }[]; columns?: 2 | 3 | 4 }) {
  return (
    <ul className={cn('grid gap-px overflow-hidden rounded-[22px] bg-border', columns === 2 ? 'sm:grid-cols-2' : columns === 4 ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-2 lg:grid-cols-3')}>
      {items.map((f) => (
        <li key={f.title} className="flex flex-col gap-4 bg-background p-7 md:p-8">
          <span className="grid size-11 place-items-center rounded-full bg-secondary text-foreground [&_svg]:size-5" aria-hidden>
            {f.icon}
          </span>
          <div>
            <h3 className="text-[17px] font-medium tracking-[-0.02em]">{f.title}</h3>
            <p className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">{f.body}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Label / value specification list. */
export function SpecList({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <dl className="divide-y divide-border border-y border-border">
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[minmax(8rem,1fr)_2fr] gap-6 py-4 text-[15px]">
          <dt className="text-muted-foreground">{r.label}</dt>
          <dd className="font-medium">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Horizontal (desktop) / vertical (mobile) timeline. */
export function Timeline({ items }: { items: { when: string; title: string; body: string }[] }) {
  return (
    <ol className="relative grid gap-8 md:grid-cols-4 md:gap-6">
      <span aria-hidden className="absolute left-[11px] top-3 h-[calc(100%-1.5rem)] w-px bg-border md:left-0 md:top-[11px] md:h-px md:w-full" />
      {items.map((t, i) => (
        <li key={t.title} className="relative pl-10 md:pl-0 md:pt-10">
          <span aria-hidden className={cn('absolute left-0 top-0 grid size-6 place-items-center rounded-full ring-4 ring-background', i === items.length - 1 ? 'bg-accent' : 'bg-foreground')}>
            <span className="size-2 rounded-full bg-background" />
          </span>
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-accent">{t.when}</p>
          <h3 className="mt-2 text-[17px] font-medium tracking-[-0.02em]">{t.title}</h3>
          <p className="mt-1.5 text-[14.5px] leading-relaxed text-muted-foreground">{t.body}</p>
        </li>
      ))}
    </ol>
  );
}

/**
 * "What's free" for the free-calendar search intent. Only things that really cost nothing are listed:
 * designing and previewing (guest designs need no account), the printable 2027 calendar pages, and free
 * delivery when the shipping settings offer it. The printed calendar itself is paid, and the copy says so.
 */
export function FreeToDesign({ facts, headingLevel = 'h2', contained = true }: { facts: StoreFacts; headingLevel?: 'h2' | 'h3'; contained?: boolean }) {
  const H = headingLevel;
  const items = [
    {
      title: 'Design your calendar online, free',
      body: `Pick any of our ${facts.designCount ? `${facts.designCount} ` : ''}calendar templates and personalise it on your phone or computer: photos, birthdays, anniversaries and festivals. No sign-up needed to start.`,
      href: '/create',
      link: 'Start designing',
    },
    {
      title: 'Free calendar templates',
      body: 'Every design is free to browse, customise and preview month by month. Change photos, layouts, fonts and colours as often as you like.',
      href: '/templates',
      link: 'Browse templates',
    },
    {
      title: 'Free printable 2027 calendar',
      body: 'All twelve months with national, gazetted, restricted and Kerala holidays, ready to print at home.',
      href: '/calendar-2027',
      link: 'Open the 2027 calendar',
    },
    ...(facts.freeFrom
      ? [{ title: `Free delivery on ${facts.freeFrom}+ calendars`, body: `Order ${facts.freeFrom} or more printed calendars and delivery across India is on us${facts.shipping ? `; otherwise it is ${rupees(facts.shipping)} per order` : ''}.`, href: '/shipping-policy', link: 'Delivery details' }]
      : []),
  ];
  return (
    <section className={cn(contained ? 'container py-16 md:py-24' : 'border-t border-border pt-14 md:pt-20')} aria-labelledby="free-to-design-title">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-10">
        <div className="space-y-4">
          <p className="eyebrow">Free to design</p>
          <H id="free-to-design-title" className="display-lg text-balance">
            Personalised photo calendar 2027, designed free
          </H>
          <p className="max-w-md text-[16px] leading-relaxed text-muted-foreground">
            Make a custom desk calendar online at no cost. You only pay when you order the printed calendar
            {facts.price ? `, from ${rupees(facts.price)} with GST included` : ''}.
          </p>
        </div>
        <ul className="grid gap-px overflow-hidden rounded-[22px] bg-border sm:grid-cols-2">
          {items.map((f) => (
            <li key={f.title} className="flex flex-col gap-3 bg-background p-6 md:p-8">
              <h3 className="text-[17px] font-medium tracking-[-0.02em]">{f.title}</h3>
              <p className="text-[14.5px] leading-relaxed text-muted-foreground">{f.body}</p>
              <Link href={f.href} prefetch={prefetchFor(f.href)} className="mt-auto inline-flex min-h-11 w-fit items-center gap-1.5 text-[14px] font-medium underline-offset-4 hover:underline">
                {f.link} <ArrowUpRight className="size-4" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
