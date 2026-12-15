'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Badge, Card, ErrorState, Skeleton } from '@/components/ui/misc';
import { statusTone } from '@/features/account/order-view';
import { PageHeader } from '@/features/admin/shell';
import { hasPerm, useMe } from '@/hooks/use-session';
import { api, errorMessage } from '@/lib/api';
import { formatDateTime, formatINR } from '@/lib/utils';

interface Dashboard {
  totals: Record<string, number | string>;
  revenue_trend: { date: string; revenue: string; orders: number }[];
  recent_orders: { number: string; customer_name: string; total: string; status: string; status_label: string; payment_status: string; placed_at: string }[];
}

interface Integration {
  provider: string;
  configured: boolean;
  mode: string;
}

const CARDS: [string, string, string?, string?][] = [
  ['orders', 'Total orders'],
  ['sales', 'Total sales', 'money'],
  ['pending_payments', 'Pending payments'],
  ['paid_orders', 'Paid orders'],
  ['awaiting_validation', 'Awaiting design check'],
  ['in_production', 'In production'],
  ['dispatched', 'Dispatched'],
  ['needs_review', 'Payments needing review'],
  ['new_messages', 'New contact messages', undefined, '/admin/contact-messages'],
];

function RevenueChart({ data }: { data: Dashboard['revenue_trend'] }) {
  const max = Math.max(1, ...data.map((d) => Number(d.revenue)));
  return (
    <div className="flex h-40 items-end gap-[3px]" role="img" aria-label="Revenue for the last 30 days">
      {data.map((d) => (
        <div key={d.date} className="group relative flex-1">
          <div className="w-full rounded-t bg-accent/80 transition-colors group-hover:bg-accent" style={{ height: `${Math.max(2, (Number(d.revenue) / max) * 150)}px` }} />
          <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded bg-primary px-2 py-1 text-[11px] text-primary-foreground group-hover:block">
            {d.date}: {formatINR(d.revenue)} · {d.orders} orders
          </span>
        </div>
      ))}
    </div>
  );
}

export default function AdminDashboard() {
  const { data: me } = useMe();
  const dash = useQuery({ queryKey: ['admin-dashboard'], queryFn: () => api<Dashboard>('/admin/dashboard/'), refetchInterval: 60_000 });
  const integrations = useQuery({ queryKey: ['admin-integrations'], queryFn: () => api<Record<string, Integration | string | boolean | Record<string, unknown>>>('/admin/integrations/') });
  if (dash.isLoading) return <Skeleton className="h-96" />;
  if (dash.isError) return <ErrorState message={errorMessage(dash.error)} onRetry={() => dash.refetch()} />;
  const d = dash.data!;
  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {CARDS.map(([key, label, kind, href]) => {
          const body = (
            <Card className={href ? 'h-full p-4 transition-colors hover:bg-secondary/60' : 'p-4'}>
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{kind === 'money' ? formatINR(d.totals[key] as string) : d.totals[key] ?? 0}</p>
            </Card>
          );
          return href ? (
            <Link key={key} href={href}>
              {body}
            </Link>
          ) : (
            <div key={key}>{body}</div>
          );
        })}
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-5">
          <h2 className="mb-4 font-sans text-base font-semibold">Revenue: last 30 days</h2>
          <RevenueChart data={d.revenue_trend} />
        </Card>
        {integrations.data && (
          <Card className="p-5">
            <h2 className="mb-3 font-sans text-base font-semibold">Integrations</h2>
            <ul className="space-y-2 text-sm">
              {(['payments', 'sms', 'email', 'whatsapp', 'shipping', 'storage'] as const).map((k) => {
                const i = integrations.data[k] as Integration | undefined;
                if (!i) return null;
                return (
                  <li key={k} className="flex items-center justify-between gap-2">
                    <span className="capitalize">{k}</span>
                    <span className="flex items-center gap-2">
                      <span className="text-muted-foreground">{i.provider}</span>
                      <Badge variant={i.mode === 'live' ? 'success' : i.mode === 'test' ? 'warning' : 'destructive'}>{i.mode.replace('_', ' ')}</Badge>
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">“Test” means a safe local simulator is active. No real payments or messages are sent.</p>
          </Card>
        )}
      </div>
      {hasPerm(me, 'orders.view') && (
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-sans text-base font-semibold">Recent orders</h2>
            <Link href="/admin/orders" className="text-sm underline">
              All orders
            </Link>
          </div>
          <ul className="divide-y divide-border text-sm">
            {d.recent_orders.map((o) => (
              <li key={o.number}>
                <Link href={`/admin/orders/${o.number}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 hover:bg-secondary/50">
                  <span className="font-mono">{o.number}</span>
                  <span className="flex-1 truncate px-2">{o.customer_name}</span>
                  <Badge variant={statusTone(o.status)}>{o.status_label}</Badge>
                  <span className="w-24 text-right tabular-nums">{formatINR(o.total)}</span>
                  <span className="w-40 text-right text-xs text-muted-foreground">{formatDateTime(o.placed_at)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
