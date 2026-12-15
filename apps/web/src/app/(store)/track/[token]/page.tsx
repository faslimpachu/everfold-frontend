import { ArrowUpRight } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge } from '@/components/ui/misc';
import { OrderTimeline } from '@/features/account/order-view';
import { statusTone } from '@/features/account/status';
import { serverApi } from '@/lib/server-api';
import { formatDay } from '@/lib/utils';

export const metadata: Metadata = { title: 'Order tracking', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

interface Tracking {
  number: string;
  status: string;
  status_label: string;
  payment_status_label: string;
  placed_at: string;
  expected_dispatch_date: string | null;
  customer_first_name: string;
  history: { to_status: string; label: string; created_at: string }[];
  shipments: { courier: string; tracking_number: string; tracking_url: string; status: string }[];
  items: { product_name: string; variant_name: string; quantity: number }[];
}

const label = 'font-sans text-[13px] font-medium text-muted-foreground';

export default async function TrackingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await serverApi<Tracking>(`/track/${encodeURIComponent(token)}/`, 0);
  if (!t) notFound();
  return (
    <div className="container pb-16 pt-8 md:pb-24 md:pt-12">
      <header className="grid gap-6 border-b border-border pb-10 md:grid-cols-[1.3fr_1fr] md:items-end md:gap-12">
        <div className="space-y-4">
          <p className="eyebrow">Order {t.number}</p>
          <h1 className="display-lg text-balance">{t.customer_first_name ? `Hi ${t.customer_first_name}, here's your calendar.` : "Here's your calendar."}</h1>
        </div>
        <dl className="flex flex-wrap gap-x-8 gap-y-4">
          <div>
            <dt className={label}>Status</dt>
            <dd className="mt-1.5">
              <Badge variant={statusTone(t.status)}>{t.status_label}</Badge>
            </dd>
          </div>
          <div>
            <dt className={label}>Placed</dt>
            <dd className="mt-1 text-sm font-medium">{formatDay(t.placed_at)}</dd>
          </div>
          {t.expected_dispatch_date && (
            <div>
              <dt className={label}>Expected dispatch</dt>
              <dd className="mt-1 text-sm font-medium">by {formatDay(t.expected_dispatch_date)}</dd>
            </div>
          )}
        </dl>
      </header>

      <div className="grid gap-12 pt-10 md:grid-cols-[1fr_1fr] md:gap-16">
        <section aria-labelledby="progress-h">
          <h2 id="progress-h" className={`${label} mb-5`}>
            Progress
          </h2>
          <OrderTimeline history={t.history} />
        </section>

        <div className="space-y-10">
          {t.shipments.map((s, i) => (
            <section key={i} className="border-t border-border pt-5 md:border-t-0 md:pt-0">
              <h2 className={`${label} mb-3`}>Shipment</h2>
              <p className="font-medium">
                {s.courier || 'Courier'} · {s.status}
              </p>
              {s.tracking_number && (
                <p className="text-sm text-muted-foreground">
                  AWB <span className="font-mono">{s.tracking_number}</span>
                </p>
              )}
              {s.tracking_url && (
                <a className="mt-2 inline-flex min-h-11 items-center gap-1 text-[13px] font-semibold underline-offset-4 hover:underline" href={s.tracking_url} target="_blank" rel="noopener noreferrer">
                  Track with courier <ArrowUpRight className="size-4" />
                </a>
              )}
            </section>
          ))}
          <section className="border-t border-border pt-5 md:border-t-0 md:pt-0">
            <h2 className={`${label} mb-3`}>In this order</h2>
            <ul className="divide-y divide-border border-y border-border">
              {t.items.map((i, n) => (
                <li key={n} className="flex justify-between gap-4 py-3 text-sm">
                  <span>
                    <span className="font-medium">{i.product_name}</span>
                    <span className="text-muted-foreground"> · {i.variant_name}</span>
                  </span>
                  <span className="tabular-nums text-muted-foreground">× {i.quantity}</span>
                </li>
              ))}
            </ul>
          </section>
          <p className="text-sm text-muted-foreground">
            Questions about this order?{' '}
            <Link href="/contact" className="underline underline-offset-4">
              Contact us
            </Link>{' '}
            with order ID {t.number}.
          </p>
        </div>
      </div>
    </div>
  );
}
