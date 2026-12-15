'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { use, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/form-controls';
import { ErrorState, Skeleton } from '@/components/ui/misc';
import { Dialog } from '@/components/ui/overlays';
import { OrderView } from '@/features/account/order-view';
import { usePaymentFlow } from '@/features/checkout/use-payment-flow';
import { api, errorMessage } from '@/lib/api';
import type { CheckoutPayment, OrderDetail } from '@/types/api';

export default function OrderDetailPage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = use(params);
  const qc = useQueryClient();
  const order = useQuery({ queryKey: ['orders', number], queryFn: () => api<OrderDetail>(`/orders/${number}/`) });
  const { pay, dialog } = usePaymentFlow();
  const [paying, setPaying] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');

  if (order.isLoading) return <Skeleton className="h-64" />;
  if (order.isError) return <ErrorState message={errorMessage(order.error)} onRetry={() => order.refetch()} />;
  const o = order.data!;

  const retry = async () => {
    setPaying(true);
    try {
      const res = await api<{ payment: CheckoutPayment }>(`/orders/${o.number}/pay/`, { method: 'POST' });
      await pay(res.payment);
      void order.refetch();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setPaying(false);
    }
  };

  const requestCancel = async () => {
    try {
      const updated = await api<OrderDetail>(`/orders/${o.number}/cancel/`, { method: 'POST', body: { reason } });
      qc.setQueryData(['orders', number], updated);
      setCancelOpen(false);
      toast.success(updated.status === 'cancelled' ? 'Order cancelled' : 'Cancellation requested. We will confirm shortly');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <>
      <Link href="/account/orders" className="mb-6 inline-flex min-h-10 items-center gap-2 text-[13px] font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> All orders
      </Link>
      <OrderView
        order={o}
        actions={
          <div className="flex flex-wrap items-center gap-4 pt-1">
            {o.can_pay && (
              <Button onClick={retry} loading={paying}>
                Pay now
              </Button>
            )}
            {o.payment?.status === 'failed' && <p className="w-full text-sm text-destructive">Last payment attempt failed: {o.payment.error}</p>}
            {o.can_request_cancellation && (
              <Button variant="outline" onClick={() => setCancelOpen(true)}>
                {o.status === 'pending_payment' ? 'Cancel order' : 'Request cancellation'}
              </Button>
            )}
          </div>
        }
      />
      <Dialog open={cancelOpen} onOpenChange={setCancelOpen} title="Cancel this order?" description="Paid orders can be cancelled for a full refund until printing starts.">
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional)" maxLength={300} aria-label="Reason" />
        <div className="mt-3 flex gap-2">
          <Button variant="destructive" className="flex-1" onClick={requestCancel}>
            Confirm
          </Button>
          <Button variant="outline" onClick={() => setCancelOpen(false)}>
            Keep order
          </Button>
        </div>
      </Dialog>
      {dialog}
    </>
  );
}
