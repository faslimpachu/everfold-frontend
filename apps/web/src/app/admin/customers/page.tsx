'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/form-controls';
import { Badge, EmptyState, Skeleton } from '@/components/ui/misc';
import { PageHeader } from '@/features/admin/shell';
import { api } from '@/lib/api';
import { formatDay, formatINR } from '@/lib/utils';

interface Customer {
  id: number;
  phone: string | null;
  email: string;
  full_name: string;
  is_active: boolean;
  is_staff: boolean;
  order_count: number;
  total_spent: string | null;
  date_joined: string;
  last_order_at: string | null;
}

export default function AdminCustomers() {
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const list = useQuery({
    queryKey: ['admin-customers', query, page],
    queryFn: () => api<{ count: number; results: Customer[] }>(`/admin/customers/?page=${page}${query ? `&q=${encodeURIComponent(query)}` : ''}`),
  });
  return (
    <div>
      <PageHeader title="Customers" />
      <form
        className="mb-4 flex max-w-md gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setQuery(q.trim());
        }}
      >
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, phone or email" aria-label="Search customers" />
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>
      {list.isLoading ? (
        <Skeleton className="h-64" />
      ) : !list.data?.results.length ? (
        <EmptyState title="No customers found" />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-b border-border bg-secondary/50 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5">Customer</th>
                <th className="px-3 py-2.5">Phone</th>
                <th className="px-3 py-2.5 text-right">Paid orders</th>
                <th className="px-3 py-2.5 text-right">Spent</th>
                <th className="px-3 py-2.5">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {list.data.results.map((c) => (
                <tr key={c.id}>
                  <td className="px-3 py-2.5">
                    <Link href={`/admin/customers/${c.id}`} className="underline-offset-2 hover:underline">
                      {c.full_name || '(no name)'}
                    </Link>{' '}
                    {!c.is_active && <Badge variant="destructive">Disabled</Badge>} {c.is_staff && <Badge>Staff</Badge>}
                    <span className="block text-xs text-muted-foreground">{c.email}</span>
                  </td>
                  <td className="px-3 py-2.5">{c.phone || '—'}</td>
                  <td className="px-3 py-2.5 text-right">{c.order_count}</td>
                  <td className="px-3 py-2.5 text-right">{formatINR(c.total_spent ?? 0)}</td>
                  <td className="px-3 py-2.5 text-xs">{formatDay(c.date_joined)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.data && list.data.count > 24 && (
        <div className="mt-3 flex gap-2">
          <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <Button size="sm" variant="outline" disabled={page * 24 >= list.data.count} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
