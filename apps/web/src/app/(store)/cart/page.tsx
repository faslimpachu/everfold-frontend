'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Lock, Minus, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/form-controls';
import { ErrorState, Skeleton } from '@/components/ui/misc';
import { OrderSummary } from '@/features/checkout/order-summary';
import { CheckoutSteps } from '@/features/checkout/steps';
import { useCart } from '@/hooks/use-session';
import { api, errorMessage } from '@/lib/api';
import { formatINR } from '@/lib/utils';
import type { Cart } from '@/types/api';

const actionLink = 'inline-flex min-h-10 items-center text-[13px] font-semibold underline-offset-4 hover:underline';

/** Discount-code entry is off at launch; set NEXT_PUBLIC_ENABLE_COUPONS=1 to offer it. */
const COUPONS_ENABLED = process.env.NEXT_PUBLIC_ENABLE_COUPONS === '1';

export default function CartPage() {
  const qc = useQueryClient();
  const cart = useCart();
  const [code, setCode] = useState('');
  const mutate = useMutation({
    mutationFn: ({ path, method, body }: { path: string; method: string; body?: Record<string, unknown> }) => api<Cart>(path, { method, body }),
    onSuccess: (data) => qc.setQueryData(['cart'], data),
    onError: (err) => toast.error(errorMessage(err)),
  });

  // No cart data while ordering is switched off (the page is also redirected) or before the first fetch.
  if (cart.isLoading || (!cart.data && !cart.isError))
    return (
      <div className="container space-y-4 py-10">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40" />
      </div>
    );
  if (cart.isError)
    return (
      <div className="container max-w-md py-16">
        <ErrorState message={errorMessage(cart.error)} onRetry={() => cart.refetch()} />
      </div>
    );
  const data = cart.data;
  if (!data) return null;

  if (!data.items.length) {
    return (
      <div className="container max-w-3xl py-16 md:py-24">
        <p className="eyebrow">Your cart</p>
        <h1 className="display-lg mt-4 text-balance">Nothing here yet, but the year is wide open.</h1>
        <p className="mt-4 max-w-md text-muted-foreground">Design a calendar with your photos and dates. It will be waiting here when you are ready.</p>
        <div className="mt-8 flex flex-wrap items-center gap-6">
          <Button asChild size="lg">
            <Link href="/create">
              Create your calendar <ArrowRight />
            </Link>
          </Button>
          <Link href="/templates" className="link-underline text-[13px] font-semibold">
            Browse templates
          </Link>
        </div>
      </div>
    );
  }

  const units = data.items.reduce((n, i) => n + i.quantity, 0);
  const patch = (id: number, body: Record<string, unknown>) => mutate.mutate({ path: `/cart/items/${id}/`, method: 'PATCH', body });

  return (
    <div className="container pb-32 pt-8 md:pb-24 md:pt-10 lg:pb-24">
      <CheckoutSteps current={0} />
      <div className="mt-6 flex flex-wrap items-end justify-between gap-3 border-b border-border pb-6">
        <h1 className="display-lg">Your cart</h1>
        <p className="text-sm text-muted-foreground tabular-nums">
          {units} {units === 1 ? 'calendar' : 'calendars'}
        </p>
      </div>
      <div className="grid gap-10 lg:grid-cols-[1fr_380px] lg:gap-16">
        <ul className="divide-y divide-border" aria-label="Cart items">
          {data.items.map((item) => (
            <li key={item.id} className="grid grid-cols-[96px_1fr] gap-5 py-7 sm:grid-cols-[140px_1fr] sm:gap-7" data-testid="cart-item">
              <div className="rounded-[10px] self-start bg-secondary p-3 sm:p-4">
                {item.design.thumbnail_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.design.thumbnail_url} alt={`Cover of ${item.design.title}`} className="w-full shadow-[0_8px_18px_-12px_rgba(42,33,27,0.5)]" />
                ) : (
                  <div className="grid aspect-[3/4] place-items-center font-display text-muted-foreground">2027</div>
                )}
              </div>
              <div className="min-w-0 space-y-4">
                <div className="flex justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-muted-foreground">{item.product.name}</p>
                    <p className="mt-1 text-balance break-words font-display text-2xl leading-tight">{item.design.title}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{item.variant.name}</p>
                  </div>
                  <p className="shrink-0 text-[15px] font-medium tabular-nums">{formatINR(item.line_total)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                  <div className="flex items-center border border-border">
                    <button type="button" className="grid size-10 place-items-center hover:bg-secondary disabled:opacity-40" aria-label="Decrease quantity" disabled={item.quantity <= 1 || mutate.isPending} onClick={() => patch(item.id, { quantity: item.quantity - 1 })}>
                      <Minus className="size-3.5" />
                    </button>
                    <span className="w-9 text-center text-sm tabular-nums" aria-live="polite">
                      {item.quantity}
                    </span>
                    <button type="button" className="grid size-10 place-items-center hover:bg-secondary disabled:opacity-40" aria-label="Increase quantity" disabled={item.quantity >= 50 || mutate.isPending} onClick={() => patch(item.id, { quantity: item.quantity + 1 })}>
                      <Plus className="size-3.5" />
                    </button>
                  </div>
                  <Link href={`/studio/${item.design.id}`} className={actionLink}>
                    Edit design
                  </Link>
                  <button type="button" className={`${actionLink} text-muted-foreground hover:text-destructive`} onClick={() => mutate.mutate({ path: `/cart/items/${item.id}/`, method: 'DELETE' })}>
                    Remove
                  </button>
                </div>
                {item.available_addons.length > 0 && (
                  <fieldset className="border-t border-border pt-3">
                    <legend className="sr-only">Extras (per calendar)</legend>
                    <p aria-hidden className="mb-1 text-[13px] font-medium text-muted-foreground">Extras · per calendar</p>
                    {item.available_addons.map((a) => {
                      const on = item.addons.some((x) => x.id === a.id);
                      return (
                        <label key={a.id} className="flex min-h-10 cursor-pointer items-center gap-3 text-sm">
                          <input
                            type="checkbox"
                            className="size-4 accent-foreground"
                            checked={on}
                            onChange={() => patch(item.id, { addon_ids: on ? item.addons.filter((x) => x.id !== a.id).map((x) => x.id) : [...item.addons.map((x) => x.id), a.id] })}
                          />
                          <span className="flex-1">{a.name}</span>
                          <span className="tabular-nums text-muted-foreground">+ {formatINR(a.price)}</span>
                        </label>
                      );
                    })}
                  </fieldset>
                )}
              </div>
            </li>
          ))}
        </ul>
        <aside className="space-y-5 pt-7 lg:sticky lg:top-24 lg:self-start">
          <OrderSummary quote={data.quote}>
            <form
              className="mb-5"
              onSubmit={(e) => {
                e.preventDefault();
                if (code.trim()) mutate.mutate({ path: '/cart/coupon/', method: 'POST', body: { code: code.trim() } });
              }}
            >
              {data.coupon ? (
                <div className="flex items-center justify-between border-b border-foreground/15 pb-3 text-sm">
                  <span className={data.quote.coupon_error ? 'text-destructive' : undefined}>
                    Code <strong className="tracking-wide">{data.coupon}</strong> {data.quote.coupon_error ? "can't be used" : 'applied'}
                  </span>
                  <button type="button" className={actionLink} onClick={() => mutate.mutate({ path: '/cart/coupon/', method: 'DELETE' })}>
                    Remove
                  </button>
                </div>
              ) : !COUPONS_ENABLED ? null : (
                <div className="flex gap-2">
                  <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Discount code" aria-label="Discount code" maxLength={30} className="bg-background" />
                  <Button type="submit" variant="outline" loading={mutate.isPending}>
                    Apply
                  </Button>
                </div>
              )}
            </form>
          </OrderSummary>
          <Button asChild size="lg" className="h-14 w-full text-[13px]">
            <Link href="/checkout" data-testid="go-checkout">
              <Lock /> Checkout
            </Link>
          </Button>
          <p className="text-center text-xs text-muted-foreground">You will confirm your mobile number with a one-time code at checkout.</p>
          <Link href="/products" className={`${actionLink} w-full justify-center text-muted-foreground hover:text-foreground`}>
            Continue shopping
          </Link>
        </aside>
      </div>
      {/* Phones and tablets: the next step is always on screen, whatever the scroll position. */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 safe-bottom supports-[backdrop-filter]:backdrop-blur-sm lg:hidden" data-testid="cart-bar">
        <div className="container flex items-center gap-3 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] text-muted-foreground">Total · {data.quote.item_count} {data.quote.item_count === 1 ? 'calendar' : 'calendars'}</p>
            <p className="font-display text-xl tabular-nums leading-tight">{formatINR(data.quote.total)}</p>
          </div>
          <Button asChild size="lg" className="shrink-0 px-6">
            <Link href="/checkout" data-testid="go-checkout-bar">
              Checkout <ArrowRight />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
