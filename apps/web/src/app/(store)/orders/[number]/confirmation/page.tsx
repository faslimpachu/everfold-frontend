'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { use, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ErrorState, Spinner } from '@/components/ui/misc';
import { OrderView } from '@/features/account/order-view';
import { CheckoutSteps } from '@/features/checkout/steps';
import { usePaymentFlow } from '@/features/checkout/use-payment-flow';
import { money, trackPurchaseOnce } from '@/lib/analytics';
import { api, errorMessage } from '@/lib/api';
import type { CheckoutPayment, OrderDetail } from '@/types/api';

export default function ConfirmationPage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = use(params);
  const [polls, setPolls] = useState(0);
  const { pay, dialog } = usePaymentFlow();
  const order = useQuery({
    queryKey: ['orders', number],
    queryFn: () => api<OrderDetail>(`/orders/${number}/`),
    refetchInterval: (q) => (q.state.data && q.state.data.payment_status === 'pending' && polls < 20 ? 3000 : false),
  });
  useEffect(() => {
    if (order.data?.payment_status === 'pending') setPolls((p) => p + 1);
  }, [order.dataUpdatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  // purchase: only once the payment is confirmed, and only once per order (trackPurchaseOnce).
  useEffect(() => {
    const d = order.data;
    if (!d || d.payment_status !== 'paid') return;
    trackPurchaseOnce(d.number, {
      value: money(d.total),
      shipping: money(d.shipping_total),
      ...(d.coupon_code ? { coupon: d.coupon_code } : {}),
      items: d.items.map((i) => ({ item_id: i.product_name, item_name: i.product_name, item_variant: i.variant_name, price: money(i.unit_price), quantity: i.quantity })),
    });
  }, [order.data]);

  if (order.isLoading) return <div className="grid min-h-[50dvh] place-items-center"><Spinner label="Confirming your payment" /></div>;
  if (order.isError) return <div className="container max-w-md py-16"><ErrorState message={errorMessage(order.error)} onRetry={() => order.refetch()} /></div>;
  const o = order.data!;
  const paid = o.payment_status === 'paid';

  return (
    <div className="container pb-16 pt-8 md:pb-24 md:pt-10">
      <CheckoutSteps current={2} />
      <header className="mt-6 grid gap-6 border-b border-border pb-10 md:grid-cols-[1.3fr_1fr] md:items-end md:gap-12">
        <div className="space-y-4">
          <p className="eyebrow flex items-center gap-2">
            <span aria-hidden className={paid ? 'size-2 rounded-full bg-success' : 'size-2 animate-pulse rounded-full bg-warning'} />
            {paid ? 'Order confirmed' : 'Awaiting payment confirmation'}
          </p>
          <h1 className="display-lg text-balance">{paid ? `Thank you${o.customer_name ? `, ${o.customer_name.split(' ')[0]}` : ''}.` : 'Confirming your payment'}</h1>
        </div>
        <div className="space-y-4">
          <p className="max-w-md text-muted-foreground">
            {paid
              ? `We have emailed ${o.email}. Our team reviews every design before it goes to print, and we will update you at each step.`
              : polls >= 20
                ? "We haven't received confirmation from the payment provider yet. If money was debited, your order will update automatically. There is no need to pay again."
                : 'This usually takes a few seconds.'}
          </p>
          {!paid && o.can_pay && polls >= 20 && (
            <Button
              onClick={async () => {
                const res = await api<{ payment: CheckoutPayment }>(`/orders/${o.number}/pay/`, { method: 'POST' });
                await pay(res.payment);
                void order.refetch();
              }}
            >
              Try payment again
            </Button>
          )}
        </div>
      </header>
      <div className="pt-10">
      <OrderView order={o} />
      </div>
      <div className="mt-12 flex flex-wrap items-center gap-6 border-t border-border pt-8">
        <Button asChild variant="outline">
          <Link href="/account/orders">My orders</Link>
        </Button>
        <Button asChild>
          <Link href="/create">Create another calendar</Link>
        </Button>
      </div>
      <p className="mt-6 text-xs text-muted-foreground">
        Need help with this order? <Link href="/contact" className="underline underline-offset-4">Contact us</Link> with your order number. See our{' '}
        <Link href="/shipping-policy" className="underline underline-offset-4">shipping</Link> and{' '}
        <Link href="/refund-policy" className="underline underline-offset-4">cancellation &amp; refund</Link> policies.
      </p>
      {dialog}
    </div>
  );
}
