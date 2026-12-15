/** Badge tone for an order status. Plain module (no 'use client') so server components can call it too. */
export function statusTone(status: string): 'success' | 'warning' | 'destructive' | 'default' | 'accent' {
  if (['delivered', 'dispatched'].includes(status)) return 'success';
  if (['pending_payment', 'cancellation_requested', 'refund_requested'].includes(status)) return 'warning';
  if (['cancelled'].includes(status)) return 'destructive';
  return 'accent';
}
