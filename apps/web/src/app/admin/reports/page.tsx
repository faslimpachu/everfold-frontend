'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Input } from '@/components/ui/form-controls';
import { Card, Skeleton } from '@/components/ui/misc';
import { PageHeader } from '@/features/admin/shell';
import { api } from '@/lib/api';
import { formatINR } from '@/lib/utils';

interface Report {
  range: { from: string; to: string };
  orders: { placed: number; paid: number; by_status: Record<string, number> };
  revenue: string;
  average_order_value: string;
  discounts: string;
  shipping_charged: string;
  shipping_costs: string;
  refunds: string;
  production_costs: string;
  contribution_margin: string;
  product_performance: { product: string; units: number; revenue: string; margin: string }[];
  notes: string;
}

export default function Reports() {
  const today = new Date();
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const [from, setFrom] = useState(iso(new Date(today.getTime() - 29 * 86400000)));
  const [to, setTo] = useState(iso(today));
  const r = useQuery({ queryKey: ['admin-reports', from, to], queryFn: () => api<Report>(`/admin/reports/?from=${from}&to=${to}`) });
  const metrics: [string, keyof Report][] = [
    ['Revenue', 'revenue'], ['Average order value', 'average_order_value'], ['Discounts given', 'discounts'], ['Shipping charged', 'shipping_charged'],
    ['Courier costs', 'shipping_costs'], ['Refunds', 'refunds'], ['Production costs', 'production_costs'], ['Contribution margin', 'contribution_margin'],
  ];
  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports"
        actions={
          <div className="flex w-full items-center gap-2 text-sm sm:w-auto">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From" className="min-w-0 flex-1 sm:w-40 sm:flex-none" />
            <span>to</span>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To" className="min-w-0 flex-1 sm:w-40 sm:flex-none" />
          </div>
        }
      />
      {r.isLoading || !r.data ? (
        <Skeleton className="h-64" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">Orders placed / paid</p>
              <p className="mt-1 text-2xl font-semibold">
                {r.data.orders.placed} / {r.data.orders.paid}
              </p>
            </Card>
            {metrics.map(([label, key]) => (
              <Card key={key} className="p-4">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{formatINR(r.data[key] as string)}</p>
              </Card>
            ))}
          </div>
          <Card className="overflow-x-auto p-5">
            <h2 className="mb-3 font-sans text-base font-semibold">Product performance</h2>
            <table className="w-full min-w-[480px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="py-2">Product</th>
                  <th className="py-2 text-right">Units</th>
                  <th className="py-2 text-right">Revenue</th>
                  <th className="py-2 text-right">Gross margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {r.data.product_performance.map((p) => (
                  <tr key={p.product}>
                    <td className="py-2">{p.product}</td>
                    <td className="py-2 text-right">{p.units}</td>
                    <td className="py-2 text-right">{formatINR(p.revenue)}</td>
                    <td className="py-2 text-right">{formatINR(p.margin)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-muted-foreground">{r.data.notes}</p>
          </Card>
        </>
      )}
    </div>
  );
}
