import { formatINR } from '@/lib/utils';
import type { Quote } from '@/types/api';

export function OrderSummary({ quote, title = 'Order summary', children }: { quote: Quote; title?: string; children?: React.ReactNode }) {
  const rows: [string, string, string?][] = [[`Calendars (${quote.item_count})`, formatINR(quote.subtotal)]];
  if (Number(quote.addons_total) > 0) rows.push(['Extras', formatINR(quote.addons_total)]);
  if (Number(quote.automatic_discount) > 0) rows.push([quote.automatic_discount_name || 'Discount', `−${formatINR(quote.automatic_discount)}`, 'text-success']);
  if (Number(quote.coupon_discount) > 0) rows.push([`Code ${quote.coupon_code}`, `−${formatINR(quote.coupon_discount)}`, 'text-success']);
  rows.push(['Shipping', quote.shipping_configured ? (Number(quote.shipping) === 0 ? 'Free' : formatINR(quote.shipping)) : 'Calculated at checkout']);
  return (
    <section className="rounded-[24px] bg-secondary p-5 md:p-7" aria-label={title}>
      <h2 className="mb-4 font-sans text-[13px] font-medium text-muted-foreground">{title}</h2>
      {children}
      <dl className="space-y-2.5 text-sm">
        {rows.map(([label, value, cls]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className={cls ?? 'tabular-nums'}>{value}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between border-t border-foreground/15 pt-4">
          <dt className="text-[13px] font-semibold">Total</dt>
          <dd className="font-display text-3xl tabular-nums" data-testid="order-total">
            {formatINR(quote.total)}
          </dd>
        </div>
      </dl>
      {quote.coupon_error && <p className="mt-2 text-xs text-destructive">{quote.coupon_error}</p>}
      <p className="mt-3 text-xs text-muted-foreground">
        Prices include GST.
        {quote.shipping_configured && quote.shipping_days[1] > 0 && ` Delivery usually ${quote.shipping_days[0]}–${quote.shipping_days[1]} days after dispatch.`}
      </p>
    </section>
  );
}
