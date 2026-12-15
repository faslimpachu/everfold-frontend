'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import type { CheckoutPayment } from '@/types/api';
import { MockCheckoutDialog, payWithRazorpay, type PaymentOutcome } from './payment';

/** Shared by checkout and "retry payment" on order pages. */
export function usePaymentFlow() {
  const router = useRouter();
  const qc = useQueryClient();
  const [mock, setMock] = useState<{ payment: CheckoutPayment; resolve: (o: PaymentOutcome) => void } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const handle = useCallback(
    async (payment: CheckoutPayment) => {
      setFailure(null);
      let outcome: PaymentOutcome;
      if (payment.provider === 'mock') {
        outcome = await new Promise<PaymentOutcome>((resolve) => setMock({ payment, resolve }));
        setMock(null);
      } else {
        try {
          outcome = await payWithRazorpay(payment);
        } catch (err) {
          outcome = { status: 'failed', message: err instanceof Error ? err.message : 'Payment window failed to open' };
        }
      }
      await qc.invalidateQueries({ queryKey: ['cart'] });
      await qc.invalidateQueries({ queryKey: ['orders'] });
      if (outcome.status === 'paid' || outcome.status === 'pending') {
        router.push(`/orders/${payment.order_number}/confirmation`);
      } else if (outcome.status === 'failed') {
        setFailure(outcome.message);
        toast.error(`Payment failed: ${outcome.message}`);
      } else {
        toast.message('Payment cancelled. Your order is saved. You can pay any time from My Orders.');
      }
      return outcome;
    },
    [qc, router],
  );

  const dialog = <MockCheckoutDialog payment={mock?.payment ?? null} onResult={(o) => mock?.resolve(o)} />;
  return { pay: handle, dialog, failure };
}
