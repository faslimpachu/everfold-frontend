'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { use, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/form-controls';
import { Badge, Card, Skeleton } from '@/components/ui/misc';
import { PageHeader } from '@/features/admin/shell';
import { hasPerm, useMe } from '@/hooks/use-session';
import { api, errorMessage } from '@/lib/api';
import { formatDateTime, formatINR } from '@/lib/utils';

interface Detail {
  id: number;
  phone: string | null;
  email: string;
  full_name: string;
  is_active: boolean;
  order_count: number;
  total_spent: string | null;
  profile: { whatsapp_opt_in: boolean; marketing_opt_in: boolean; notes: string };
  addresses: { id: number; full_name: string; line1: string; city: string; state: string; pincode: string }[];
  orders: { number: string; status: string; payment_status: string; total: string; placed_at: string }[];
  support: { id: number; channel: string; summary: string; order_number: string; created_at: string; created_by_name: string }[];
}

export default function AdminCustomerDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: me } = useMe();
  const c = useQuery({ queryKey: ['admin-customer', id], queryFn: () => api<Detail>(`/admin/customers/${id}/`) });
  const [support, setSupport] = useState({ channel: 'phone', summary: '', order_number: '' });
  const [notes, setNotes] = useState<string | null>(null);
  if (c.isLoading || !c.data) return <Skeleton className="h-64" />;
  const d = c.data;
  const canManage = hasPerm(me, 'customers.manage');
  const patch = async (body: Record<string, unknown>) => {
    try {
      await api(`/admin/customers/${id}/`, { method: 'PATCH', body });
      toast.success('Saved');
      void c.refetch();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };
  return (
    <div className="space-y-5">
      <PageHeader
        title={d.full_name || d.phone || d.email}
        description={`${d.phone || 'no phone'} · ${d.email || 'no email'} · ${d.order_count} paid orders · ${formatINR(d.total_spent ?? 0)} spent`}
        actions={
          canManage && (
            <Button variant={d.is_active ? 'destructive' : 'default'} onClick={() => window.confirm(d.is_active ? 'Disable this account and sign it out everywhere?' : 'Re-enable this account?') && patch({ is_active: !d.is_active })}>
              {d.is_active ? 'Disable account' : 'Enable account'}
            </Button>
          )
        }
      />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-3 font-sans text-base font-semibold">Orders</h2>
          <ul className="divide-y divide-border text-sm">
            {d.orders.map((o) => (
              <li key={o.number} className="flex justify-between py-2">
                <Link href={`/admin/orders/${o.number}`} className="font-mono underline">
                  {o.number}
                </Link>
                <span>{o.status}</span>
                <span>{formatINR(o.total)}</span>
              </li>
            ))}
            {!d.orders.length && <li className="py-2 text-muted-foreground">No orders</li>}
          </ul>
        </Card>
        <Card className="space-y-2 p-5 text-sm">
          <h2 className="font-sans text-base font-semibold">Contact & consent</h2>
          <p>WhatsApp updates: <Badge>{d.profile.whatsapp_opt_in ? 'opted in' : 'no'}</Badge></p>
          <p>Marketing email: <Badge>{d.profile.marketing_opt_in ? 'opted in' : 'no'}</Badge></p>
          <h3 className="pt-2 font-semibold">Addresses</h3>
          {d.addresses.map((a) => (
            <p key={a.id} className="text-muted-foreground">
              {a.full_name}, {a.line1}, {a.city}, {a.state} {a.pincode}
            </p>
          ))}
          {canManage && (
            <>
              <h3 className="pt-2 font-semibold">Internal notes</h3>
              <Textarea value={notes ?? d.profile.notes} onChange={(e) => setNotes(e.target.value)} rows={3} aria-label="Internal notes" />
              <Button size="sm" onClick={() => patch({ notes: notes ?? d.profile.notes })}>
                Save notes
              </Button>
            </>
          )}
        </Card>
      </div>
      <Card className="p-5">
        <h2 className="mb-3 font-sans text-base font-semibold">Support history</h2>
        {canManage && (
          <form
            className="mb-4 grid gap-2 md:grid-cols-[140px_1fr_160px_auto]"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api(`/admin/customers/${id}/support/`, { method: 'POST', body: support });
                setSupport({ channel: 'phone', summary: '', order_number: '' });
                void c.refetch();
              } catch (err) {
                toast.error(errorMessage(err));
              }
            }}
          >
            <Select value={support.channel} onChange={(e) => setSupport({ ...support, channel: e.target.value })} aria-label="Channel">
              {['phone', 'whatsapp', 'email', 'other'].map((ch) => (
                <option key={ch}>{ch}</option>
              ))}
            </Select>
            <Input value={support.summary} onChange={(e) => setSupport({ ...support, summary: e.target.value })} placeholder="What happened?" required aria-label="Summary" />
            <Input value={support.order_number} onChange={(e) => setSupport({ ...support, order_number: e.target.value })} placeholder="Order (optional)" aria-label="Order number" />
            <Button type="submit">Log</Button>
          </form>
        )}
        <ul className="space-y-2 text-sm">
          {d.support.map((s) => (
            <li key={s.id} className="rounded-lg bg-secondary/60 p-2">
              <p>{s.summary}</p>
              <p className="text-xs text-muted-foreground">
                {s.channel} · {s.order_number && `${s.order_number} · `}
                {s.created_by_name} · {formatDateTime(s.created_at)}
              </p>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
