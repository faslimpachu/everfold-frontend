'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Badge, ErrorState, Skeleton } from '@/components/ui/misc';
import { statusTone } from '@/features/account/order-view';
import { AccountEmpty, AccountSection } from '@/features/account/section';
import { api, errorMessage } from '@/lib/api';
import { formatDay, formatINR } from '@/lib/utils';
import type { OrderSummary, Paginated } from '@/types/api';

export default function OrdersPage() {
  const orders = useQuery({ queryKey: ['orders'], queryFn: () => api<Paginated<OrderSummary>>('/orders/') });
  if (orders.isLoading) return <Skeleton className="h-40" />;
  if (orders.isError) return <ErrorState message={errorMessage(orders.error)} onRetry={() => orders.refetch()} />;
  const list = orders.data?.results ?? [];
  return (
    <AccountSection title="Orders" description="Every order, its payment and where it is in printing and delivery.">
      {list.length === 0 ? (
        <AccountEmpty
          title="No orders yet"
          body="When you order a calendar, you can follow it here from design check to delivery."
          action={
            <Button asChild>
              <Link href="/create">Create a calendar</Link>
            </Button>
          }
        />
      ) : (
        <ul className="border-b border-border">
          {list.map((o) => (
            <li key={o.number} className="border-t border-border">
              <Link
                href={`/account/orders/${o.number}`}
                className="group grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 py-5 transition-colors hover:bg-secondary/50 sm:grid-cols-[minmax(0,1fr)_110px_180px_80px_24px] sm:px-2"
              >
                <span>
                  <span className="block text-[15px] font-semibold tracking-[0.06em] tabular-nums">{o.number}</span>
                  <span className="text-sm text-muted-foreground">
                    {formatDay(o.placed_at)} · {o.item_count} {o.item_count === 1 ? 'calendar' : 'calendars'}
                  </span>
                </span>
                <span className="order-3 text-sm text-muted-foreground sm:order-none">{o.payment_status_label}</span>
                <span className="order-4 justify-self-start sm:order-none">
                  <Badge variant={statusTone(o.status)}>{o.status_label}</Badge>
                </span>
                <span className="text-right text-[15px] font-medium tabular-nums">{formatINR(o.total)}</span>
                <ArrowRight className="hidden size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground sm:block" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AccountSection>
  );
}
