'use client';

import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/form-controls';
import { Badge, EmptyState, ErrorState, Skeleton } from '@/components/ui/misc';
import { statusTone } from '@/features/account/order-view';
import { PageHeader } from '@/features/admin/shell';
import { api, errorMessage } from '@/lib/api';
import { formatDateTime, formatINR } from '@/lib/utils';

interface Row {
  number: string;
  customer_name: string;
  phone: string;
  status: string;
  status_label: string;
  payment_status: string;
  payment_status_label: string;
  total: string;
  placed_at: string;
  item_count: number;
}

const ORDER_STATUSES = [
  ['pending_payment', 'Pending payment'], ['payment_confirmed', 'Payment confirmed'], ['design_validation', 'Design validation'],
  ['ready_for_printing', 'Ready for printing'], ['sent_to_printer', 'Sent to printer'], ['printing', 'Printing'], ['quality_check', 'Quality check'],
  ['packed', 'Packed'], ['dispatched', 'Dispatched'], ['delivered', 'Delivered'], ['cancellation_requested', 'Cancellation requested'],
  ['cancelled', 'Cancelled'], ['refund_requested', 'Refund requested'], ['refunded', 'Refunded'],
];

export default function AdminOrders() {
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [payment, setPayment] = useState('');
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({ page: String(page) });
  if (query) params.set('q', query);
  if (status) params.set('status', status);
  if (payment) params.set('payment_status', payment);
  const list = useQuery({ queryKey: ['admin-orders', params.toString()], queryFn: () => api<{ count: number; results: Row[] }>(`/admin/orders/?${params}`) });

  return (
    <div>
      <PageHeader title="Orders" description="Search by order ID, mobile number, customer name or email." />
      <form
        className="mb-4 grid gap-2 md:grid-cols-[1fr_200px_180px_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setQuery(q.trim());
        }}
      >
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Order ID, phone, name, email" aria-label="Search orders" />
        <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Order status">
          <option value="">All statuses</option>
          {ORDER_STATUSES.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
        <Select value={payment} onChange={(e) => { setPayment(e.target.value); setPage(1); }} aria-label="Payment status">
          <option value="">All payments</option>
          {['pending', 'paid', 'failed', 'refunded', 'partially_refunded', 'review'].map((p) => (
            <option key={p} value={p}>
              {p.replace('_', ' ')}
            </option>
          ))}
        </Select>
        <Button type="submit" variant="outline">
          <Search /> Search
        </Button>
      </form>
      {list.isLoading ? (
        <Skeleton className="h-64" />
      ) : list.isError ? (
        <ErrorState message={errorMessage(list.error)} onRetry={() => list.refetch()} />
      ) : !list.data?.results.length ? (
        <EmptyState title="No orders match" />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-border bg-secondary/50 text-left text-xs tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5">Order</th>
                <th className="px-3 py-2.5">Customer</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Payment</th>
                <th className="px-3 py-2.5 text-right">Total</th>
                <th className="px-3 py-2.5">Placed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {list.data.results.map((o) => (
                <tr key={o.number} className="hover:bg-secondary/40">
                  <td className="px-3 py-2.5 font-mono">
                    <Link href={`/admin/orders/${o.number}`} className="underline-offset-2 hover:underline" data-testid="admin-order-link">
                      {o.number}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5">
                    {o.customer_name}
                    <span className="block text-xs text-muted-foreground">{o.phone}</span>
                  </td>
                  <td className="px-3 py-2.5">
                    <Badge variant={statusTone(o.status)}>{o.status_label}</Badge>
                  </td>
                  <td className="px-3 py-2.5">{o.payment_status_label}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatINR(o.total)}</td>
                  <td className="px-3 py-2.5 text-xs text-muted-foreground">{formatDateTime(o.placed_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.data && list.data.count > 24 && (
        <div className="mt-3 flex items-center gap-2 text-sm">
          <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span>
            Page {page} of {Math.ceil(list.data.count / 24)}
          </span>
          <Button variant="outline" size="sm" disabled={page * 24 >= list.data.count} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
