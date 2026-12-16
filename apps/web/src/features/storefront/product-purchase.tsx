'use client';

import { ArrowUpRight, Eye, PackageCheck, Truck } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { cn, formatINR } from '@/lib/utils';
import type { ProductDetail } from '@/types/api';
import { Price } from './components';
import { FormatCardBody, formatCardClass, ORIENTATION_COPY } from './format-card';

const AVAILABILITY: Record<string, string> = {
  in_stock: 'Available',
  made_to_order: 'Made to order',
  preorder: 'Pre-order',
  out_of_stock: 'Out of stock',
};

export function ProductPurchasePanel({ product, previewHref, selectedVariantId }: { product: ProductDetail; previewHref?: string | null; selectedVariantId?: number }) {
  const initial = product.variants.find((v) => v.id === selectedVariantId) ?? product.variants.find((v) => v.is_default) ?? product.variants[0];
  const [variantId, setVariantId] = useState(initial?.id);
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const [, startTransition] = useTransition();
  useEffect(() => setVariantId(initial?.id), [initial?.id]);
  // Selecting a size updates the URL so the gallery, compatible designs and the editor all follow it.
  const choose = (id: number) => {
    setVariantId(id);
    const q = new URLSearchParams(search.toString());
    q.set('variant', String(id));
    q.delete('orientation');
    startTransition(() => router.replace(`${pathname}?${q.toString()}`, { scroll: false }));
  };
  const byOrientation = product.variants.length > 1 && product.variants.every((v) => v.orientation);
  const variant = product.variants.find((v) => v.id === variantId) ?? initial;
  const unavailable = product.availability === 'out_of_stock' || !variant;
  const saving = variant?.compare_at_price && Number(variant.compare_at_price) > Number(variant.price) ? Number(variant.compare_at_price) - Number(variant.price) : 0;
  const pct = saving && variant?.compare_at_price ? Math.round((saving / Number(variant.compare_at_price)) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <Price value={variant?.price ?? null} compareAt={variant?.compare_at_price} className="text-[2.25rem] font-semibold tracking-[-0.03em]" />
        {saving > 0 && (
          <span className="rounded-full bg-highlight px-2.5 py-1 text-[12px] font-semibold text-foreground">
            {pct}% off · save {formatINR(String(saving))}
          </span>
        )}
        <span className="basis-full text-xs text-muted-foreground">Inclusive of GST · shipping calculated at checkout</span>
      </div>

      {byOrientation ? (
        <fieldset>
          <legend className="mb-3 text-[13px] font-medium text-muted-foreground">Choose your format</legend>
          <div className="grid grid-cols-2 gap-3">
            {product.variants.map((v) => {
              const checked = v.id === variant?.id;
              return (
                <label key={v.id} className={formatCardClass(checked)} data-testid={`format-${v.orientation}`}>
                  <input type="radio" name="variant" value={v.id} checked={checked} onChange={() => choose(v.id)} className="sr-only" />
                  <FormatCardBody
                    name={v.name}
                    widthMm={v.page.widthMm}
                    heightMm={v.page.heightMm}
                    imageUrl={v.format?.preview_image_url}
                    description={v.format?.description || ORIENTATION_COPY[v.orientation!]}
                    price={formatINR(v.price)}
                    checked={checked}
                  />
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : product.variants.length > 1 ? (
        <fieldset>
          <legend className="mb-3 text-[13px] font-medium text-muted-foreground">Size</legend>
          <div className="grid gap-2">
            {product.variants.map((v) => {
              const checked = v.id === variant?.id;
              return (
                <label key={v.id} className={cn('flex min-h-[64px] cursor-pointer items-center gap-4 rounded-2xl px-4 ring-1 ring-inset transition-all', checked ? 'bg-champagne/60 text-foreground ring-2 ring-accent' : 'text-foreground/80 ring-border hover:ring-foreground/30')}>
                  <input type="radio" name="variant" value={v.id} checked={checked} onChange={() => choose(v.id)} className="peer sr-only" />
                  <span aria-hidden className={cn('grid size-4 shrink-0 place-items-center rounded-full border', checked ? 'border-accent bg-accent' : 'border-foreground/40')}>
                    {checked && <span className="size-1.5 rounded-full bg-white" />}
                  </span>
                  <span className="flex-1">
                    <span className="block text-[15px] font-medium">{v.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {v.page.widthMm} × {v.page.heightMm} mm{v.paper_type ? ` · ${v.paper_type}` : ''}
                    </span>
                  </span>
                  <span className="text-[15px] font-medium tabular-nums">{formatINR(v.price)}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : (
        variant && (
          <p className="rounded-2xl bg-secondary px-4 py-3.5 text-sm">
            <span className="text-[13px] font-medium text-muted-foreground">Size</span>
            <span className="ml-3 font-medium">
              {variant.name} · {variant.page.widthMm} × {variant.page.heightMm} mm
            </span>
          </p>
        )
      )}

      <div className="space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Button asChild={!unavailable} size="lg" className="group h-[52px] flex-1 gap-3 pl-6 pr-1.5 text-[15px]" disabled={unavailable}>
            {unavailable ? (
              <span>Currently unavailable</span>
            ) : (
              <Link href={`/create?product=${product.slug}&variant=${variant?.id}`} prefetch={false} data-testid="personalise-cta">
                <span className="flex-1 text-left">Customize this calendar</span>
                <span className="grid size-10 place-items-center rounded-full bg-accent text-foreground transition-transform duration-300 group-hover:rotate-45">
                  <ArrowUpRight />
                </span>
              </Link>
            )}
          </Button>
          {previewHref && (
            <Button asChild variant="outline" size="lg" className="h-[52px] px-6 text-[15px]">
              <Link href={previewHref}>
                <Eye /> Preview design
              </Link>
            </Button>
          )}
        </div>
        <p className="text-center text-xs text-muted-foreground sm:text-left">Your design goes to the cart once it&apos;s ready · no account needed to start</p>
      </div>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border text-sm">
        <div className="bg-background py-3.5 pl-10 pr-3.5">
          <dt className="relative text-xs text-muted-foreground">
            <PackageCheck className="absolute -left-6 top-0.5 size-4 text-accent" aria-hidden />
            Availability
          </dt>
          <dd className="font-medium">{AVAILABILITY[product.availability] ?? product.availability}</dd>
        </div>
        <div className="bg-background py-3.5 pl-10 pr-3.5">
          <dt className="relative text-xs text-muted-foreground">
            <Truck className="absolute -left-6 top-0.5 size-4 text-accent" aria-hidden />
            Printed in
          </dt>
          <dd className="font-medium">
            {product.production_days_min}–{product.production_days_max} working days
          </dd>
        </div>
      </dl>

      {product.addons.length > 0 && (
        <div className="rounded-2xl bg-secondary p-4">
          <p className="text-[13px] font-medium text-muted-foreground">Add in your cart</p>
          <ul className="mt-2 space-y-1.5 text-sm">
            {product.addons.map((a) => (
              <li key={a.id} className="flex justify-between gap-3">
                <span>{a.name}</span>
                <span className="tabular-nums text-muted-foreground">+ {formatINR(a.price)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
