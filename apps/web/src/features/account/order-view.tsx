'use client';

import { ArrowUpRight, Download } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/misc';
import { cn, formatDateTime, formatDay, formatINR } from '@/lib/utils';
import type { OrderDetail } from '@/types/api';
import { statusTone } from './status';

const MILESTONES = [
  { status: 'payment_confirmed', label: 'Order confirmed' },
  { status: 'design_validation', label: 'Design check' },
  { status: 'printing', label: 'Printing' },
  { status: 'packed', label: 'Packed' },
  { status: 'dispatched', label: 'Dispatched' },
  { status: 'delivered', label: 'Delivered' },
];

export { statusTone };

/** Vertical progress line: filled dots for reached milestones, the next one outlined. */
export function OrderTimeline({ history }: { history: { to_status: string; label: string; created_at: string }[] }) {
  const reached = new Map(history.map((h) => [h.to_status, h.created_at]));
  const order = ['payment_confirmed', 'design_validation', 'ready_for_printing', 'sent_to_printer', 'printing', 'quality_check', 'packed', 'dispatched', 'delivered'];
  const furthest = Math.max(-1, ...history.map((h) => order.indexOf(h.to_status)));
  return (
    <ol className="relative" aria-label="Order progress">
      {MILESTONES.map((m, i) => {
        const done = furthest >= 0 && order.indexOf(m.status) <= furthest;
        const last = i === MILESTONES.length - 1;
        return (
          <li key={m.status} className="relative flex gap-4 pb-5 last:pb-0">
            {!last && <span aria-hidden className={cn('absolute left-[5px] top-4 h-full w-px', done ? 'bg-foreground' : 'bg-border')} />}
            <span aria-hidden className={cn('relative mt-1.5 size-[11px] shrink-0 rounded-full border', done ? 'border-foreground bg-foreground' : 'border-foreground/30 bg-background')} />
            <span className="flex flex-1 flex-wrap items-baseline justify-between gap-x-3 text-sm">
              <span className={cn(done ? 'font-medium' : 'text-muted-foreground')}>
                {m.label}
                <span className="sr-only">{done ? ' (done)' : ' (pending)'}</span>
              </span>
              {reached.get(m.status) && <span className="text-xs text-muted-foreground">{formatDateTime(reached.get(m.status))}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Block({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('border-t border-border pt-5', className)}>
      <h2 className="mb-4 font-sans text-[13px] font-medium text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

export function OrderView({ order, actions }: { order: OrderDetail; actions?: React.ReactNode }) {
  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_340px] lg:gap-16">
      <div className="space-y-10">
        <div className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[13px] font-medium text-muted-foreground">Order ID</p>
              <p className="mt-1 text-2xl font-semibold tracking-[0.08em] tabular-nums" data-testid="order-number">
                {order.number}
              </p>
            </div>
            <Badge variant={statusTone(order.status)}>{order.status_label}</Badge>
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-border pt-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-muted-foreground">Placed</dt>
              <dd className="mt-0.5">{formatDateTime(order.placed_at)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Payment</dt>
              <dd className="mt-0.5">{order.payment_status_label}</dd>
            </div>
            {order.payment?.payment_id && (
              <div>
                <dt className="text-xs text-muted-foreground">Payment reference</dt>
                <dd className="mt-0.5 break-all font-mono text-xs" data-testid="payment-id">
                  {order.payment.payment_id}
                </dd>
              </div>
            )}
            {order.expected_dispatch_date && order.payment_status === 'paid' && (
              <div>
                <dt className="text-xs text-muted-foreground">Expected dispatch</dt>
                <dd className="mt-0.5">by {formatDay(order.expected_dispatch_date)}</dd>
              </div>
            )}
          </dl>
          {actions}
        </div>

        <Block title="Items">
          <ul className="divide-y divide-border">
            {order.items.map((i) => (
              <li key={i.id} className="flex gap-4 py-4 first:pt-0">
                <span className="rounded-[10px] w-16 shrink-0 self-start bg-secondary p-2">
                  {i.thumbnail_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={i.thumbnail_url} alt="" className="w-full shadow-[0_6px_14px_-10px_rgba(42,33,27,0.6)]" />
                  ) : (
                    <span className="grid aspect-[3/4] place-items-center text-[10px]">2027</span>
                  )}
                </span>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-medium">{i.product_name}</p>
                  <p className="text-muted-foreground">
                    {i.variant_name} · “{i.design_title}” × {i.quantity}
                  </p>
                  {i.addons.length > 0 && <p className="text-xs text-muted-foreground">+ {i.addons.map((a) => a.name).join(', ')}</p>}
                </div>
                <p className="text-sm font-medium tabular-nums">{formatINR(i.line_total)}</p>
              </li>
            ))}
          </ul>
          <dl className="rounded-[10px] mt-2 space-y-1.5 bg-secondary p-5 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd className="tabular-nums">{formatINR(Number(order.subtotal) + Number(order.addons_total))}</dd>
            </div>
            {Number(order.discount_total) > 0 && (
              <div className="flex justify-between text-success">
                <dt>Discounts</dt>
                <dd className="tabular-nums">−{formatINR(order.discount_total)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Shipping</dt>
              <dd className="tabular-nums">{Number(order.shipping_total) ? formatINR(order.shipping_total) : 'Free'}</dd>
            </div>
            <div className="flex items-baseline justify-between border-t border-foreground/15 pt-3">
              <dt className="text-[13px] font-semibold">Total</dt>
              <dd className="font-display text-2xl tabular-nums">{formatINR(order.total)}</dd>
            </div>
          </dl>
        </Block>

        {order.address && (
          <Block title="Delivery address">
            <p className="text-sm font-medium">{order.address.full_name}</p>
            <p className="text-sm text-muted-foreground">
              {order.address.line1}
              {order.address.line2 && `, ${order.address.line2}`}, {order.address.city}, {order.address.state} {order.address.pincode}
            </p>
          </Block>
        )}
      </div>

      <aside className="space-y-10 lg:sticky lg:top-24 lg:self-start">
        <Block title="Progress">
          <OrderTimeline history={order.history} />
        </Block>
        {order.shipments.map((s, i) => (
          <Block key={i} title="Shipment">
            <p className="text-sm font-medium">
              {s.courier || 'Courier'} · {s.status}
            </p>
            {s.tracking_number && (
              <p className="text-sm text-muted-foreground">
                AWB <span className="font-mono">{s.tracking_number}</span>
              </p>
            )}
            {s.tracking_url && (
              <a href={s.tracking_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-1 text-[13px] font-semibold underline-offset-4 hover:underline">
                Track with courier <ArrowUpRight className="size-4" />
              </a>
            )}
          </Block>
        ))}
        <div className="space-y-2 border-t border-border pt-5 text-sm">
          {order.payment_status === 'paid' && (
            <a href={`/api/v1/orders/${order.number}/invoice/`} className="inline-flex min-h-11 items-center gap-2 underline-offset-4 hover:underline">
              <Download className="size-4" /> Download invoice
            </a>
          )}
          <p className="text-xs text-muted-foreground">
            Share tracking:{' '}
            <Link className="underline underline-offset-4" href={`/track/${order.tracking_token}`}>
              public tracking link
            </Link>
          </p>
        </div>
      </aside>
    </div>
  );
}
