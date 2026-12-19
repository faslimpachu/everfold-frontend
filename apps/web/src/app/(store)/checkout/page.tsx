'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Eye, Lock, MapPin, MessageCircle, Printer, ShieldCheck, Truck } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input, nationalMobile, PhoneInput, Select, Textarea } from '@/components/ui/form-controls';
import { ErrorState, Spinner } from '@/components/ui/misc';
import { INDIAN_STATES } from '@/features/checkout/states';
import { OrderSummary } from '@/features/checkout/order-summary';
import { CheckoutSteps } from '@/features/checkout/steps';
import { usePaymentFlow } from '@/features/checkout/use-payment-flow';
import { useMe } from '@/hooks/use-session';
import { money, track } from '@/lib/analytics';
import { api, ApiError, errorMessage } from '@/lib/api';
import { formatINR, randomKey } from '@/lib/utils';
import type { Address, Cart, CheckoutPayment, SiteSettings } from '@/types/api';

const phone = z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number');
const schema = z.object({
  customer_name: z.string().trim().min(2, 'Enter your full name').max(120),
  email: z.union([z.literal(''), z.string().trim().email('Enter a valid email address')]),
  phone,
  full_name: z.string().trim().min(2, 'Enter the recipient name').max(120),
  address_phone: phone,
  line1: z.string().trim().min(5, 'Enter house / flat and street').max(200),
  line2: z.string().trim().max(200).optional(),
  landmark: z.string().trim().max(120).optional(),
  city: z.string().trim().min(2, 'Enter city').max(80),
  state: z.string().refine((s) => INDIAN_STATES.includes(s), 'Select your state'),
  pincode: z.string().trim().regex(/^[1-9][0-9]{5}$/, 'Enter a valid 6-digit PIN code'),
  delivery_instructions: z.string().trim().max(300).optional(),
  whatsapp_opt_in: z.boolean(),
  accept_terms: z.literal(true, { errorMap: () => ({ message: 'Please accept the terms to continue' }) }),
  accept_rights: z.literal(true, { errorMap: () => ({ message: 'Please confirm you have rights to print your photos' }) }),
});
type Values = z.infer<typeof schema>;

const KEY_STORE = 'checkout-idempotency';

function idempotencyKey(): string {
  try {
    const existing = sessionStorage.getItem(KEY_STORE);
    if (existing) return existing;
    const k = randomKey(32);
    sessionStorage.setItem(KEY_STORE, k);
    return k;
  } catch {
    return randomKey(32);
  }
}

export default function CheckoutPage() {
  const router = useRouter();
  const me = useMe();
  const { pay, dialog, failure } = usePaymentFlow();
  const [submitting, setSubmitting] = useState(false);
  const [stateForQuote, setStateForQuote] = useState('');
  const qc = useQueryClient();
  const [removingCode, setRemovingCode] = useState(false);
  // A code saved on the cart can stop applying (used already, expired, limit reached): let the customer drop it here.
  const removeCode = async () => {
    setRemovingCode(true);
    try {
      await api('/cart/coupon/', { method: 'DELETE' });
      await qc.invalidateQueries({ queryKey: ['cart'] });
      toast.success('Discount code removed');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setRemovingCode(false);
    }
  };
  const site = useQuery({ queryKey: ['site'], queryFn: () => api<SiteSettings>('/site/') });
  const waRequired = site.data?.whatsapp_updates_required ?? false;
  const waOn = (site.data?.notification_channels ?? []).includes('whatsapp');
  const emailOn = site.data ? (site.data.notification_channels ?? ['email']).includes('email') : true;
  const addresses = useQuery({ queryKey: ['addresses'], queryFn: () => api<Address[]>('/addresses/'), enabled: Boolean(me.data) });
  const cart = useQuery({
    queryKey: ['cart', stateForQuote],
    queryFn: () => api<Cart>(`/cart/${stateForQuote ? `?state=${encodeURIComponent(stateForQuote)}` : ''}`),
    enabled: Boolean(me.data),
  });

  // begin_checkout once per visit to this page, as soon as the cart has loaded.
  const [checkoutTracked, setCheckoutTracked] = useState(false);
  useEffect(() => {
    const c = cart.data;
    if (checkoutTracked || !c?.items.length) return;
    setCheckoutTracked(true);
    track('begin_checkout', {
      currency: 'INR',
      value: money(c.quote.total),
      ...(c.coupon ? { coupon: c.coupon } : {}),
      items: c.items.map((i) => ({ item_id: i.product.slug, item_name: i.product.name, item_variant: i.variant.name, price: money(i.unit_price), quantity: i.quantity })),
    });
  }, [cart.data, checkoutTracked]);

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { whatsapp_opt_in: true, accept_terms: false as unknown as true, accept_rights: false as unknown as true, state: '' },
  });
  const { register, handleSubmit, formState, setValue, watch, reset } = form;
  const watchedState = watch('state');
  useEffect(() => setStateForQuote(INDIAN_STATES.includes(watchedState) ? watchedState : ''), [watchedState]);

  // Prefill from account + default address
  useEffect(() => {
    if (!me.data) return;
    const def = addresses.data?.find((a) => a.is_default) ?? addresses.data?.[0];
    reset({
      ...form.getValues(),
      customer_name: form.getValues('customer_name') || me.data.full_name,
      email: form.getValues('email') || me.data.email,
      phone: form.getValues('phone') || nationalMobile(me.data.phone),
      // On unless the customer has said no before.
      whatsapp_opt_in: me.data.whatsapp_opt_in_decided ? me.data.whatsapp_opt_in : true,
      ...(def && !form.getValues('line1')
        ? { full_name: def.full_name, address_phone: nationalMobile(def.phone), line1: def.line1, line2: def.line2, landmark: def.landmark, city: def.city, state: def.state, pincode: def.pincode }
        : {}),
    });
  }, [me.data, addresses.data]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (me.data === null) router.replace('/login?next=/checkout');
  }, [me.data, router]);

  const applyAddress = (a: Address) => {
    setValue('full_name', a.full_name);
    setValue('address_phone', nationalMobile(a.phone));
    setValue('line1', a.line1);
    setValue('line2', a.line2);
    setValue('landmark', a.landmark);
    setValue('city', a.city);
    setValue('state', a.state, { shouldValidate: true });
    setValue('pincode', a.pincode);
  };

  const onSubmit = handleSubmit(async (v) => {
    if (emailOn && !v.email) {
      form.setError('email', { message: 'Enter an email address for your order confirmation' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await api<{ order_number: string; payment: CheckoutPayment }>('/checkout/', {
        method: 'POST',
        body: {
          idempotency_key: idempotencyKey(),
          customer_name: v.customer_name,
          email: v.email,
          phone: v.phone,
          whatsapp_opt_in: waOn && v.whatsapp_opt_in, // never recorded as a yes when it wasn't asked
          delivery_instructions: v.delivery_instructions ?? '',
          accept_terms: v.accept_terms,
          accept_rights: v.accept_rights,
          address: { full_name: v.full_name, phone: v.address_phone, line1: v.line1, line2: v.line2 ?? '', landmark: v.landmark ?? '', city: v.city, state: v.state, pincode: v.pincode },
        },
      });
      sessionStorage.removeItem(KEY_STORE);
      await pay(res.payment);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'empty_cart') router.replace('/cart');
      if (err instanceof ApiError && err.code === 'coupon_not_applicable') toast.error(`${errorMessage(err)} Remove the code in the order summary to continue.`);
      else toast.error(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  });

  const quote = cart.data?.quote;
  const total = useMemo(() => (quote ? formatINR(quote.total) : ''), [quote]);
  const shippingSummary = useQuery({ queryKey: ['shipping-summary'], queryFn: () => api<{ free_from_items: number | null }>('/shipping/summary/'), staleTime: 300_000 });
  const savings = (cart.data?.items ?? []).reduce((sum, i) => {
    const was = i.variant.compare_at_price ? Number(i.variant.compare_at_price) * i.quantity : 0;
    return sum + Math.max(0, was - Number(i.line_total));
  }, 0) + Number(quote?.automatic_discount ?? 0);
  const freeFrom = shippingSummary.data?.free_from_items ?? 0;
  const freeLeft = quote && freeFrom && Number(quote.shipping) > 0 ? Math.max(0, freeFrom - quote.item_count) : 0;

  if (me.isLoading || me.data === null) return <div className="grid min-h-[50dvh] place-items-center"><Spinner /></div>;
  if (cart.isError) return <div className="container max-w-md py-16"><ErrorState message={errorMessage(cart.error)} onRetry={() => cart.refetch()} /></div>;
  if (cart.data && cart.data.items.length === 0)
    return (
      <div className="container max-w-md py-16 text-center">
        <p>Your cart is empty.</p>
        <Button asChild className="mt-4">
          <Link href="/create">Create a calendar</Link>
        </Button>
      </div>
    );

  const err = formState.errors;
  return (
    <div className="container pb-32 pt-8 md:pt-10 lg:pb-24">
      <div className="flex flex-col gap-6 border-b border-border pb-8 md:flex-row md:items-end md:justify-between">
        <div className="space-y-4">
          <CheckoutSteps current={1} />
          <h1 className="display-lg">Secure checkout</h1>
        </div>
        <p className="flex items-center gap-2 text-[13.5px] text-muted-foreground">
          <ShieldCheck className="size-4 text-success" aria-hidden /> Encrypted connection. Your details are only used for this order.
        </p>
      </div>
      <form className="grid gap-10 lg:grid-cols-[1fr_420px] lg:gap-14" onSubmit={onSubmit} noValidate>
        <div className="space-y-6 pt-8">
          <section className={card} aria-labelledby="contact-h">
            <SectionTitle id="contact-h" n={1} title="Contact" note="We send your confirmation and print updates here." />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" htmlFor="customer_name" error={err.customer_name?.message}>
                <Input id="customer_name" autoComplete="name" {...register('customer_name')} aria-invalid={Boolean(err.customer_name)} />
              </Field>
              <Field label={emailOn ? 'Email (for your order confirmation)' : 'Email (optional)'} htmlFor="email" error={err.email?.message}>
                <Input id="email" type="email" autoComplete="email" {...register('email')} aria-invalid={Boolean(err.email)} />
              </Field>
              <Field label="Mobile number" htmlFor="phone" error={err.phone?.message}>
                <PhoneInput id="phone" {...register('phone')} aria-invalid={Boolean(err.phone)} />
              </Field>
            </div>
          </section>

          <section className={card} aria-labelledby="ship-h">
            <SectionTitle id="ship-h" n={2} title="Delivery address" note="We deliver across India." />
            {addresses.data && addresses.data.length > 0 && (
              <div>
                <p className="mb-2.5 text-[13px] font-medium text-muted-foreground">Use a saved address</p>
                <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
                  {addresses.data.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => applyAddress(a)}
                      className="flex min-h-16 min-w-[11rem] shrink-0 items-start gap-2.5 rounded-2xl border border-border bg-background px-4 py-3 text-left text-[13px] transition-colors hover:border-foreground focus-visible:border-foreground"
                    >
                      <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                      <span>
                        <span className="block font-medium">{a.full_name}</span>
                        <span className="text-muted-foreground">
                          {a.city} {a.pincode}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Recipient name" htmlFor="full_name" error={err.full_name?.message}>
                <Input id="full_name" autoComplete="shipping name" {...register('full_name')} aria-invalid={Boolean(err.full_name)} />
              </Field>
              <Field label="Recipient mobile" htmlFor="address_phone" error={err.address_phone?.message}>
                <PhoneInput id="address_phone" autoComplete="shipping tel-national" {...register('address_phone')} aria-invalid={Boolean(err.address_phone)} />
              </Field>
              <Field label="House / flat, street" htmlFor="line1" error={err.line1?.message} className="sm:col-span-2">
                <Input id="line1" autoComplete="shipping address-line1" {...register('line1')} aria-invalid={Boolean(err.line1)} />
              </Field>
              <Field label="Area, locality (optional)" htmlFor="line2">
                <Input id="line2" autoComplete="shipping address-line2" {...register('line2')} />
              </Field>
              <Field label="Landmark (optional)" htmlFor="landmark">
                <Input id="landmark" {...register('landmark')} />
              </Field>
              <Field label="PIN code" htmlFor="pincode" error={err.pincode?.message}>
                <Input id="pincode" inputMode="numeric" maxLength={6} autoComplete="shipping postal-code" {...register('pincode')} aria-invalid={Boolean(err.pincode)} />
              </Field>
              <Field label="City" htmlFor="city" error={err.city?.message}>
                <Input id="city" autoComplete="shipping address-level2" {...register('city')} aria-invalid={Boolean(err.city)} />
              </Field>
              <Field label="State" htmlFor="state" error={err.state?.message} className="sm:col-span-2">
                <Select id="state" autoComplete="shipping address-level1" {...register('state')} aria-invalid={Boolean(err.state)}>
                  <option value="">Select state</option>
                  {INDIAN_STATES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Delivery instructions (optional)" htmlFor="delivery_instructions" className="sm:col-span-2">
                <Textarea id="delivery_instructions" rows={2} maxLength={300} {...register('delivery_instructions')} />
              </Field>
            </div>
          </section>

          <section className={card} aria-labelledby="consent-h">
            <SectionTitle id="consent-h" n={3} title="Updates and consent" />
            {waRequired ? (
              <p className="flex gap-2 rounded-xl bg-muted/60 p-3 text-sm" data-testid="whatsapp-updates-notice">
                <MessageCircle className="mt-0.5 size-4 shrink-0 text-[#25D366]" aria-hidden />
                <span>
                  Your payment confirmation, printing and delivery updates from Everfold will be sent on WhatsApp
                  {me.data?.phone ? ` to ${formatIndianMobile(me.data.phone)}, the number you signed in with` : ''}.
                </span>
              </p>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">Order confirmations and updates are always sent by email.</p>
                {waOn && <Checkbox id="whatsapp_opt_in" checked={watch('whatsapp_opt_in')} onChange={(v) => setValue('whatsapp_opt_in', v)}>
                  Also send order updates from Everfold on WhatsApp{me.data?.phone ? ` to ${formatIndianMobile(me.data.phone)}, the number you signed in with` : ''}. You can turn this off
                  anytime in your account.
                </Checkbox>}
              </>
            )}
            <Checkbox id="accept_rights" checked={Boolean(watch('accept_rights'))} onChange={(v) => setValue('accept_rights', v as true, { shouldValidate: true })}>
              {site.data?.rights_declaration ?? 'I confirm I own or have permission to print every photo and artwork I uploaded.'}
            </Checkbox>
            {err.accept_rights && <p className="text-xs text-destructive">{err.accept_rights.message}</p>}
            <Checkbox id="accept_terms" checked={Boolean(watch('accept_terms'))} onChange={(v) => setValue('accept_terms', v as true, { shouldValidate: true })}>
              I agree to the{' '}
              <Link href="/terms" className="underline" target="_blank">
                terms
              </Link>
              ,{' '}
              <Link href="/refund-policy" className="underline" target="_blank">
                cancellation policy
              </Link>{' '}
              and{' '}
              <Link href="/privacy-policy" className="underline" target="_blank">
                privacy policy
              </Link>
              .
            </Checkbox>
            {err.accept_terms && <p className="text-xs text-destructive">{err.accept_terms.message}</p>}
          </section>
        </div>

        <aside className="space-y-5 pt-8 lg:sticky lg:top-24 lg:self-start">
          {quote && (
            <OrderSummary quote={quote}>
              {cart.data && (
                <ul className="mb-5 space-y-4 border-b border-foreground/15 pb-5">
                  {cart.data.items.map((i) => {
                    const was = i.variant.compare_at_price ? Number(i.variant.compare_at_price) * i.quantity : 0;
                    return (
                      <li key={i.id} className="flex gap-4 text-sm">
                        <span className="relative grid w-[72px] shrink-0 place-items-center self-start rounded-xl bg-background p-2">
                          {i.design.thumbnail_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={i.design.thumbnail_url} alt="" className="w-full shadow-[0_6px_14px_-10px_rgba(42,33,27,0.6)]" />
                          ) : (
                            <span className="grid aspect-[3/4] w-full place-items-center text-[10px] text-muted-foreground">2027</span>
                          )}
                          <span className="absolute -right-2 -top-2 grid size-6 place-items-center rounded-full bg-foreground text-[11px] font-semibold text-background tabular-nums" aria-label={`Quantity ${i.quantity}`}>
                            {i.quantity}
                          </span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium leading-snug">{i.product.name}</span>
                          <span className="mt-0.5 block text-xs text-muted-foreground">
                            {i.variant.name}
                            {i.addons.length > 0 && ` · ${i.addons.map((a) => a.name).join(', ')}`}
                          </span>
                        </span>
                        <span className="text-right tabular-nums">
                          {formatINR(i.line_total)}
                          {was > Number(i.line_total) && <span className="block text-xs text-muted-foreground line-through">{formatINR(String(was))}</span>}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
              {cart.data?.coupon && (
                <div className="mb-5 flex items-center justify-between gap-3 border-b border-foreground/15 pb-4 text-sm" data-testid="checkout-coupon">
                  <span className={quote.coupon_error ? 'text-destructive' : undefined}>
                    Code <strong className="tracking-wide">{cart.data.coupon}</strong> {quote.coupon_error ? "can't be used" : 'applied'}
                  </span>
                  <button type="button" className="text-sm font-medium underline underline-offset-4 disabled:opacity-50" onClick={removeCode} disabled={removingCode} data-testid="checkout-remove-coupon">
                    {removingCode ? 'Removing…' : 'Remove code'}
                  </button>
                </div>
              )}
            </OrderSummary>
          )}
          {savings > 0 && (
            <p className="flex items-center gap-2 rounded-2xl bg-success/10 px-4 py-3 text-[13.5px] font-medium text-success" data-testid="checkout-savings">
              <BadgeCheck className="size-4" aria-hidden /> You save {formatINR(String(savings))} on this order
            </p>
          )}
          {freeLeft > 0 && (
            <p className="flex items-center gap-2 rounded-2xl border border-border px-4 py-3 text-[13.5px]" data-testid="free-delivery-nudge">
              <Truck className="size-4 shrink-0" aria-hidden /> Add {freeLeft} more {freeLeft === 1 ? 'calendar' : 'calendars'} for free delivery.
            </p>
          )}
          {quote && !quote.shipping_configured && stateForQuote && <p className="text-sm text-destructive">We can&apos;t deliver to this state yet.</p>}
          {failure && (
            <p className="border-l-2 border-destructive bg-destructive/5 p-3 text-sm text-destructive" role="alert">
              Payment failed: {failure}. You can try again. You won&apos;t be charged twice.
            </p>
          )}
          <Button type="submit" size="lg" className="h-14 w-full text-[13px]" loading={submitting} disabled={!quote} data-testid="place-order">
            <Lock /> Pay {total} securely
          </Button>
          <p className="text-center text-xs leading-relaxed text-muted-foreground">
            Payments are processed securely by our payment partner. We never see your card details.
          </p>
          <ul className="grid grid-cols-3 gap-2 border-t border-border pt-5 text-center text-[12px] leading-snug text-muted-foreground">
            <li className="flex flex-col items-center gap-1.5">
              <Lock className="size-4 text-foreground" aria-hidden /> Secure payment
            </li>
            <li className="flex flex-col items-center gap-1.5">
              <Eye className="size-4 text-foreground" aria-hidden /> Exactly as previewed
            </li>
            <li className="flex flex-col items-center gap-1.5">
              <Printer className="size-4 text-foreground" aria-hidden /> Printed to order
            </li>
          </ul>
        </aside>
        {/* Phones and tablets: Pay stays on screen while filling the long form; missing fields are focused on tap. */}
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 safe-bottom supports-[backdrop-filter]:backdrop-blur-sm lg:hidden" data-testid="checkout-bar">
          <div className="container flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-[12px] text-muted-foreground">Total</p>
              <p className="font-display text-xl tabular-nums leading-tight">{total}</p>
            </div>
            <Button type="submit" size="lg" className="shrink-0 px-6" loading={submitting} disabled={!quote} data-testid="place-order-bar">
              <Lock /> Pay securely
            </Button>
          </div>
        </div>
      </form>
      {dialog}
    </div>
  );
}

const card = 'space-y-5 rounded-[24px] border border-border bg-card p-5 shadow-[0_1px_2px_rgb(12_12_12/0.04)] md:p-8';

function SectionTitle({ id, n, title, note }: { id: string; n: number; title: string; note?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
      <span className="grid size-8 place-items-center rounded-full bg-foreground text-[13px] font-semibold text-background tabular-nums" aria-hidden>
        {n}
      </span>
      <h2 id={id} className="text-[22px] font-medium tracking-[-0.02em] md:text-2xl">
        {title}
      </h2>
      {note && <p className="basis-full text-sm text-muted-foreground sm:ml-auto sm:basis-auto">{note}</p>}
    </div>
  );
}

/** +919812300601 -> +91 98123 00601 */
function formatIndianMobile(phone: string) {
  const d = phone.replace(/\D/g, '').slice(-10);
  return d.length === 10 ? `+91 ${d.slice(0, 5)} ${d.slice(5)}` : phone;
}
