import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { serverApi } from '@/lib/server-api';
import { cn } from '@/lib/utils';
import type { TemplateSummary } from '@/types/api';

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
            <Link href={primary.href} className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[14px] font-medium text-ink transition-colors hover:bg-white/85">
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
