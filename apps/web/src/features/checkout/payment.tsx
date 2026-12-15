'use client';

import { FlaskConical } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/overlays';
import { api, ApiError } from '@/lib/api';
import { formatINR } from '@/lib/utils';
import type { CheckoutPayment, OrderDetail } from '@/types/api';

export type PaymentOutcome = { status: 'paid'; order: OrderDetail } | { status: 'pending'; order?: OrderDetail } | { status: 'failed'; message: string } | { status: 'dismissed' };

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, cb: (resp: { error: { code: string; description: string; metadata?: { payment_id?: string } } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

function brandHex(): string {
  const channels = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim().split(/\s+/).map(Number);
  if (channels.length !== 3 || channels.some((n) => !Number.isFinite(n))) return '#0C0C0C';
  return `#${channels.map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}

let scriptPromise: Promise<void> | null = null;
function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://checkout.razorpay.com/v1/checkout.js';
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => {
        scriptPromise = null;
        reject(new Error('Could not load the payment window. Check your connection and try again.'));
      };
      document.body.appendChild(s);
    });
  }
  return scriptPromise;
}

async function verify(orderId: string, paymentId: string, signature: string): Promise<PaymentOutcome> {
  try {
    const res = await api<{ order: OrderDetail; paid: boolean }>('/payments/verify/', {
      method: 'POST',
      body: { provider_order_id: orderId, provider_payment_id: paymentId, signature },
    });
    return res.paid ? { status: 'paid', order: res.order } : { status: 'pending', order: res.order };
  } catch (err) {
    return { status: 'failed', message: err instanceof ApiError ? err.message : 'We could not confirm your payment.' };
  }
}

async function reportFailure(orderId: string, reason: string, code = '', paymentId?: string) {
  try {
    await api('/payments/failure/', { method: 'POST', body: { provider_order_id: orderId, reason, code, provider_payment_id: paymentId } });
  } catch {
    /* audit only */
  }
}

/** Opens Razorpay hosted Checkout. Card/UPI details never touch our servers. */
export async function payWithRazorpay(p: CheckoutPayment): Promise<PaymentOutcome> {
  await loadRazorpay();
  return new Promise((resolve) => {
    let settled = false;
    const done = (o: PaymentOutcome) => {
      if (!settled) {
        settled = true;
        resolve(o);
      }
    };
    const rzp = new window.Razorpay!({
      key: p.key_id,
      amount: p.amount,
      currency: p.currency,
      name: p.name,
      description: p.description,
      order_id: p.provider_order_id,
      prefill: p.prefill,
      notes: { order_number: p.order_number },
      theme: { color: brandHex() },
      handler: async (resp: RazorpayResponse) => done(await verify(resp.razorpay_order_id, resp.razorpay_payment_id, resp.razorpay_signature)),
      modal: { ondismiss: () => done({ status: 'dismissed' }), confirm_close: true },
    });
    rzp.on('payment.failed', (resp) => {
      void reportFailure(p.provider_order_id, resp.error.description, resp.error.code, resp.error.metadata?.payment_id);
      done({ status: 'failed', message: resp.error.description || 'Payment failed' });
    });
    rzp.open();
  });
}

/** TEST MODE ONLY, clearly labelled simulator that exercises the same backend verification. */
export function MockCheckoutDialog({ payment, onResult }: { payment: CheckoutPayment | null; onResult: (o: PaymentOutcome) => void }) {
  const [busy, setBusy] = useState<'success' | 'failure' | null>(null);
  const simulate = async (outcome: 'success' | 'failure') => {
    if (!payment) return;
    setBusy(outcome);
    try {
      const sim = await api<{ provider_order_id: string; provider_payment_id: string; signature?: string; error?: { description: string } }>('/payments/mock/complete/', {
        method: 'POST',
        body: { provider_order_id: payment.provider_order_id, outcome },
      });
      if (outcome === 'success' && sim.signature) onResult(await verify(sim.provider_order_id, sim.provider_payment_id, sim.signature));
      else {
        await reportFailure(payment.provider_order_id, sim.error?.description ?? 'Declined', 'BAD_REQUEST_ERROR', sim.provider_payment_id);
        onResult({ status: 'failed', message: sim.error?.description ?? 'Payment declined' });
      }
    } catch (err) {
      onResult({ status: 'failed', message: err instanceof ApiError ? err.message : 'Simulation failed' });
    } finally {
      setBusy(null);
    }
  };
  return (
    <Dialog open={Boolean(payment)} onOpenChange={(o) => !o && onResult({ status: 'dismissed' })} title="Test payment" description="Payments are in TEST MODE. No real money will be charged.">
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-lg bg-warning/15 p-3 text-sm">
          <FlaskConical className="size-5 shrink-0 text-warning" />
          <span>
            Simulating the payment gateway for order <strong>{payment?.order_number}</strong>, {payment ? formatINR(payment.amount / 100) : ''}.
          </span>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button className="flex-1" onClick={() => simulate('success')} loading={busy === 'success'} data-testid="mock-pay-success">
            Simulate successful payment
          </Button>
          <Button variant="outline" className="flex-1" onClick={() => simulate('failure')} loading={busy === 'failure'} data-testid="mock-pay-failure">
            Simulate failure
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
