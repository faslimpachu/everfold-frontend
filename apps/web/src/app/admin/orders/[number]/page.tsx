'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Download, ExternalLink, FileText, RefreshCw, Send } from 'lucide-react';
import Link from 'next/link';
import { use, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form-controls';
import { Badge, Card, ErrorState, Skeleton } from '@/components/ui/misc';
import { Dialog } from '@/components/ui/overlays';
import { statusTone } from '@/features/account/order-view';
import { PageHeader } from '@/features/admin/shell';
import { hasPerm, useMe } from '@/hooks/use-session';
import { api, errorMessage } from '@/lib/api';
import { formatDateTime, formatINR } from '@/lib/utils';

interface PreflightIssue {
  level: string;
  code: string;
  message: string;
  page: number | null;
}
interface PrintJob {
  id: number;
  item_id: number;
  status: string;
  status_label: string;
  partner: string | null;
  preflight: { passed?: boolean; errors?: PreflightIssue[]; warnings?: PreflightIssue[]; checked_at?: string };
  pdf_size: number;
  pdf_generated_at: string | null;
  qc_status: string;
  qc_notes: string;
  packaging_status: string;
  approved_at: string | null;
  last_error: string;
}
interface AdminOrder {
  number: string;
  tracking_token: string;
  status: string;
  status_label: string;
  allowed_transitions: { value: string; label: string; notifies?: string }[];
  notification_channels?: string[];
  notification_channels_enabled?: string[];
  payment_status: string;
  payment_status_label: string;
  media_purged_at?: string | null;
  media_retention_days?: number;
  customer: { id: number; name: string; email: string; phone: string; whatsapp_opt_in: boolean };
  address: { full_name: string; phone: string; line1: string; line2: string; landmark: string; city: string; state: string; pincode: string };
  delivery_instructions: string;
  totals: Record<string, string>;
  placed_at: string;
  paid_at: string | null;
  items: {
    id: number;
    product_name: string;
    variant_name: string;
    sku: string;
    quantity: number;
    line_total: string;
    addons: { name: string; price: string }[];
    design_title: string;
    design_version: number;
    print_spec: Record<string, unknown>;
    page_previews: { page: number; kind: string; month: number | null; url: string }[];
    assets: { id: string; width: number; height: number; filename: string; original_url: string; thumb_url: string }[];
  }[];
  payments: { id: number; provider: string; provider_order_id: string; provider_payment_id: string | null; amount: string; status: string; method: string; signature_verified: boolean; error: string; refunded_amount: string; created_at: string; events: { type: string; source: string; signature_valid: boolean; at: string; error: string }[] }[];
  print_jobs: PrintJob[];
  shipments: { id: number; courier_name: string; tracking_number: string; tracking_url: string; status: string; dispatched_at: string | null; delivered_at: string | null; shipping_cost: string }[];
  notifications: { id: number; template: string; channel: string; status: string; attempts: number; last_error: string; sent_at: string | null; created_at: string }[];
  history: { from: string; to: string; actor: string; actor_type: string; note: string; at: string }[];
  notes: { id: number; body: string; author: string; at: string }[];
}

const MONTHS = ['Cover', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function AdminOrderDetail({ params }: { params: Promise<{ number: string }> }) {
  const { number } = use(params);
  const qc = useQueryClient();
  const { data: me } = useMe();
  const order = useQuery({ queryKey: ['admin-order', number], queryFn: () => api<AdminOrder>(`/admin/orders/${number}/`) });
  const [busy, setBusy] = useState<string | null>(null);
  const [transitionTo, setTransitionTo] = useState('');
  const [transitionNote, setTransitionNote] = useState('');
  const [note, setNote] = useState('');
  const [shipOpen, setShipOpen] = useState(false);
  const [ship, setShip] = useState({ courier_name: '', tracking_number: '', tracking_url: '', shipping_cost: '', dispatch: true });
  const [refundOpen, setRefundOpen] = useState(false);
  const [refund, setRefund] = useState({ amount: '', reason: '' });
  const [notify, setNotify] = useState({ template: 'order_confirmation', channel: '' });
  const [statusNotify, setStatusNotify] = useState('');
  const [shipNotify, setShipNotify] = useState('');

  const resend = async (o: AdminOrder, template: string, channel: string) => {
    setBusy('notify');
    try {
      const res = await api<AdminOrder & { notification_results?: NotifyResult[] }>(`/admin/orders/${o.number}/notify/`, { method: 'POST', body: { template, channel } });
      qc.setQueryData(['admin-order', number], res);
      const results = res.notification_results ?? [];
      const summary = results.map((r) => `${CHANNEL_LABEL[r.channel] ?? r.channel}: ${r.status}${r.error && r.status !== 'sent' ? ` (${r.error})` : ''}`).join(' · ');
      if (results.length && results.every((r) => r.status === 'sent')) toast.success(`Notification sent. ${summary}`);
      else toast.error(`Not everything was sent. ${summary || 'No channel was available.'}`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const run = async (key: string, fn: () => Promise<AdminOrder | unknown>, success?: string) => {
    setBusy(key);
    try {
      const res = await fn();
      if (res && typeof res === 'object' && 'number' in res) qc.setQueryData(['admin-order', number], res);
      else await order.refetch();
      if (success) toast.success(success);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  if (order.isLoading) return <Skeleton className="h-96" />;
  if (order.isError) return <ErrorState message={errorMessage(order.error)} onRetry={() => order.refetch()} />;
  const o = order.data!;
  const can = (p: string) => hasPerm(me, p);

  const downloadPdf = async (jobId: number) => {
    try {
      const { url } = await api<{ url: string }>(`/admin/print-jobs/${jobId}/file/`);
      window.open(url, '_blank', 'noopener');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Order ${o.number}`}
        description={`Placed ${formatDateTime(o.placed_at)}${o.paid_at ? ` · paid ${formatDateTime(o.paid_at)}` : ''}`}
        actions={
          <>
            <Badge variant={statusTone(o.status)} className="h-9 px-4 text-sm">
              {o.status_label}
            </Badge>
            <Badge variant={o.payment_status === 'paid' ? 'success' : o.payment_status === 'review' ? 'destructive' : 'warning'} className="h-9 px-4 text-sm">
              Payment: {o.payment_status_label}
            </Badge>
          </>
        }
      />

      {o.media_purged_at && (
        <div role="status" className="rounded-xl border border-border bg-secondary p-4 text-sm" data-testid="media-purged">
          <p className="font-medium">Photos and print files deleted</p>
          <p className="mt-1 text-muted-foreground">
            On {formatDateTime(o.media_purged_at)}, {o.media_retention_days ?? 180} days after this order was completed, as the privacy
            policy promises. The order, invoice and payment records are kept. This order can no longer be reprinted from its files.
          </p>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          {/* Items, design preview and production files */}
          {o.items.map((item) => {
            const job = o.print_jobs.find((j) => j.item_id === item.id);
            return (
              <Card key={item.id} className="space-y-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="font-sans text-base font-semibold">
                      {item.product_name} · {item.variant_name} × {item.quantity}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      “{item.design_title}” · design v{item.design_version} · SKU {item.sku}
                      {item.addons.length > 0 && ` · + ${item.addons.map((a) => a.name).join(', ')}`}
                    </p>
                  </div>
                  <span className="font-semibold">{formatINR(item.line_total)}</span>
                </div>
                {item.page_previews.length > 0 ? (
                  <ul className="grid grid-cols-4 gap-2 sm:grid-cols-7" aria-label="Design preview">
                    {item.page_previews.map((p) => (
                      <li key={p.page} className="text-center text-[11px] text-muted-foreground">
                        <a href={p.url} target="_blank" rel="noopener noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={p.url} alt={`${MONTHS[p.page] ?? p.page} preview`} className="w-full rounded border border-border" loading="lazy" />
                        </a>
                        {MONTHS[p.page] ?? p.page}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {o.media_purged_at ? 'Page previews were deleted after the retention period.' : 'No page previews uploaded. Review the production PDF.'}
                  </p>
                )}
                <details className="text-sm">
                  <summary className="cursor-pointer font-medium">Original photos ({item.assets.length})</summary>
                  <ul className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
                    {item.assets.map((a) => (
                      <li key={a.id} className="text-[11px]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={a.thumb_url} alt="" className="aspect-square w-full rounded object-cover" loading="lazy" />
                        <a href={a.original_url} className="mt-1 inline-flex items-center gap-1 underline">
                          <Download className="size-3" /> {a.width}×{a.height}
                        </a>
                      </li>
                    ))}
                  </ul>
                </details>

                <div className="rounded-lg border border-border p-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 font-sans text-sm font-semibold">
                      <FileText className="size-4" /> Production file
                    </h3>
                    {job && <Badge variant={job.status === 'rendered' || job.status === 'approved' ? 'success' : job.status.includes('failed') ? 'destructive' : 'default'}>{job.status_label}</Badge>}
                  </div>
                  {!job ? (
                    <p className="text-sm text-muted-foreground">Print files are generated automatically after payment.</p>
                  ) : (
                    <div className="space-y-3 text-sm">
                      {job.preflight.checked_at && (
                        <div>
                          <p className="flex items-center gap-1.5">
                            {job.preflight.passed ? <CheckCircle2 className="size-4 text-success" /> : <AlertTriangle className="size-4 text-destructive" />}
                            Preflight {job.preflight.passed ? 'passed' : 'failed'} · {job.preflight.errors?.length ?? 0} errors, {job.preflight.warnings?.length ?? 0} warnings
                          </p>
                          <ul className="mt-1 max-h-40 space-y-1 overflow-y-auto text-xs">
                            {[...(job.preflight.errors ?? []), ...(job.preflight.warnings ?? [])].map((i, n) => (
                              <li key={n} className={i.level === 'error' ? 'text-destructive' : 'text-warning'}>
                                {i.page !== null ? `${MONTHS[i.page] ?? `Page ${i.page}`}: ` : ''}
                                {i.message}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {job.last_error && <p className="text-xs text-destructive">{job.last_error}</p>}
                      <div className="flex flex-wrap gap-2">
                        {job.pdf_size > 0 && (
                          <Button size="sm" variant="outline" onClick={() => downloadPdf(job.id)} data-testid="download-pdf">
                            <Download /> PDF ({(job.pdf_size / 1024 / 1024).toFixed(1)} MB)
                          </Button>
                        )}
                        {can('fulfillment.manage') && ['queued', 'preflight_failed', 'render_failed', 'rendered'].includes(job.status) && (
                          <Button size="sm" variant="outline" loading={busy === 'render'} onClick={() => run('render', () => api(`/admin/orders/${o.number}/print-files/`, { method: 'POST' }), 'Regenerating production files')}>
                            <RefreshCw /> Regenerate
                          </Button>
                        )}
                        {can('fulfillment.manage') && job.status === 'rendered' && (
                          <Button size="sm" loading={busy === `approve-${job.id}`} onClick={() => run(`approve-${job.id}`, () => api(`/admin/print-jobs/${job.id}/approve/`, { method: 'POST' }), 'Design approved')} data-testid="approve-job">
                            <CheckCircle2 /> Approve design
                          </Button>
                        )}
                        {can('fulfillment.manage') &&
                          ({ approved: ['sent', 'Mark sent to printer'], sent: ['printing', 'Mark printing'], printing: ['printed', 'Mark printed'] } as Record<string, [string, string]>)[job.status] && (
                            <Button
                              size="sm"
                              variant="accent"
                              loading={busy === `job-${job.id}`}
                              onClick={() => {
                                const [next] = ({ approved: ['sent'], sent: ['printing'], printing: ['printed'] } as Record<string, [string]>)[job.status]!;
                                void run(`job-${job.id}`, () => api(`/admin/print-jobs/${job.id}/update/`, { method: 'PATCH', body: { status: next } }));
                              }}
                              data-testid="advance-job"
                            >
                              {({ approved: 'Mark sent to printer', sent: 'Mark printing', printing: 'Mark printed' } as Record<string, string>)[job.status]}
                            </Button>
                          )}
                      </div>
                      {job.status === 'printed' && can('fulfillment.manage') && (
                        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3">
                          <label className="flex items-center gap-2">
                            <input type="checkbox" className="size-5" checked={job.qc_status === 'passed'} onChange={(e) => run(`qc-${job.id}`, () => api(`/admin/print-jobs/${job.id}/update/`, { method: 'PATCH', body: { qc_status: e.target.checked ? 'passed' : 'pending' } }))} />
                            Quality check passed
                          </label>
                          <label className="flex items-center gap-2">
                            <input type="checkbox" className="size-5" checked={job.packaging_status === 'packed'} onChange={(e) => run(`pk-${job.id}`, () => api(`/admin/print-jobs/${job.id}/update/`, { method: 'PATCH', body: { packaging_status: e.target.checked ? 'packed' : 'pending' } }))} />
                            Packed
                          </label>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}

          <Card className="p-5">
            <h2 className="mb-3 font-sans text-base font-semibold">Payments</h2>
            {o.payments.map((p) => (
              <div key={p.id} className="mb-3 rounded-lg border border-border p-3 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <span>
                    <strong>{formatINR(p.amount)}</strong> via {p.provider} · {p.method || '-'}
                  </span>
                  <Badge variant={p.status === 'captured' ? 'success' : p.status === 'failed' || p.status === 'review' ? 'destructive' : 'default'}>{p.status}</Badge>
                </div>
                <dl className="mt-2 grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                  <div>Gateway order: <span className="font-mono">{p.provider_order_id}</span></div>
                  <div>Payment ID: <span className="font-mono">{p.provider_payment_id ?? '-'}</span></div>
                  <div>Signature verified: {p.signature_verified ? 'yes' : 'no'}</div>
                  {Number(p.refunded_amount) > 0 && <div>Refunded: {formatINR(p.refunded_amount)}</div>}
                  {p.error && <div className="text-destructive sm:col-span-2">{p.error}</div>}
                </dl>
                <details className="mt-2 text-xs">
                  <summary className="cursor-pointer">Audit trail ({p.events.length})</summary>
                  <ul className="mt-1 space-y-0.5">
                    {p.events.map((e, i) => (
                      <li key={i}>
                        {formatDateTime(e.at)} · {e.source} · {e.type} · sig {e.signature_valid ? '✓' : '✗'} {e.error && `· ${e.error}`}
                      </li>
                    ))}
                  </ul>
                </details>
              </div>
            ))}
            {can('payments.refund') && ['paid', 'partially_refunded'].includes(o.payment_status) && (
              <Button variant="outline" size="sm" onClick={() => setRefundOpen(true)}>
                Issue refund
              </Button>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 font-sans text-base font-semibold">Notifications</h2>
            <ul className="mb-3 divide-y divide-border text-sm">
              {o.notifications.map((n) => (
                <li key={n.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>
                    {n.template.replace(/_/g, ' ')} · <span>{CHANNEL_LABEL[n.channel] ?? n.channel}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <Badge variant={n.status === 'sent' ? 'success' : n.status === 'failed' ? 'destructive' : 'default'}>{n.status}</Badge>
                    {n.status === 'failed' && can('notifications.manage') && (
                      <Button size="sm" variant="ghost" onClick={() => run(`n-${n.id}`, () => api(`/admin/notifications/${n.id}/retry/`, { method: 'POST' }), 'Retried')}>
                        Retry
                      </Button>
                    )}
                  </span>
                  {n.last_error && <span className="w-full text-xs text-destructive">{n.last_error}</span>}
                </li>
              ))}
            </ul>
            {can('notifications.manage') && (
              <div className="flex flex-wrap gap-2">
                <Select value={notify.template} onChange={(e) => setNotify({ ...notify, template: e.target.value })} className="w-auto" aria-label="Template">
                  {['order_confirmation', 'payment_confirmation', 'production_started', 'order_dispatched', 'order_delivered', 'refund_update'].map((t) => (
                    <option key={t} value={t}>
                      {t.replace(/_/g, ' ')}
                    </option>
                  ))}
                </Select>
                <ChannelSelect order={o} value={notify.channel} onChange={(channel) => setNotify({ ...notify, channel })} label="Channel" />
                <Button variant="outline" loading={busy === 'notify'} onClick={() => void resend(o, notify.template, notify.channel || defaultChannel(o))}>
                  <Send /> Resend
                </Button>
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="space-y-3 p-5">
            <h2 className="font-sans text-base font-semibold">Order status</h2>
            {can('orders.manage') && o.allowed_transitions.length > 0 ? (
              <div className="space-y-2">
                <Select value={transitionTo} onChange={(e) => setTransitionTo(e.target.value)} aria-label="Move order to">
                  <option value="">Move to…</option>
                  {o.allowed_transitions.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </Select>
                {o.allowed_transitions.find((t) => t.value === transitionTo)?.notifies && (
                  <div className="flex items-center gap-2 text-sm">
                    <span className="shrink-0 text-muted-foreground">Notify customer by</span>
                    <ChannelSelect order={o} value={statusNotify} onChange={setStatusNotify} allowNone label="Notify customer by" className="w-full" />
                  </div>
                )}
                <Textarea value={transitionNote} onChange={(e) => setTransitionNote(e.target.value)} placeholder="Internal note (optional)" rows={2} />
                <Button
                  className="w-full"
                  disabled={!transitionTo}
                  loading={busy === 'transition'}
                  onClick={() =>
                    run('transition', () => api(`/admin/orders/${o.number}/transition/`, { method: 'POST', body: { status: transitionTo, note: transitionNote, notify: statusNotify || defaultChannel(o) } }), 'Status updated').then(() => {
                      setTransitionTo('');
                      setTransitionNote('');
                      setStatusNotify('');
                    })
                  }
                >
                  Update status
                </Button>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No manual status changes available.</p>
            )}
            <ol className="max-h-64 space-y-2 overflow-y-auto border-t border-border pt-3 text-xs">
              {o.history.map((h, i) => (
                <li key={i}>
                  <span className="font-medium">{h.to.replace(/_/g, ' ')}</span> · {formatDateTime(h.at)} · {h.actor}
                  {h.note && <span className="block text-muted-foreground">{h.note}</span>}
                </li>
              ))}
            </ol>
          </Card>

          <Card className="space-y-1 p-5 text-sm">
            <h2 className="mb-2 font-sans text-base font-semibold">Customer</h2>
            <p>
              <Link href={`/admin/customers/${o.customer.id}`} className="underline">
                {o.customer.name}
              </Link>
            </p>
            <p>{o.customer.phone}</p>
            <p>{o.customer.email}</p>
            <p className="text-xs text-muted-foreground">WhatsApp updates: {o.customer.whatsapp_opt_in ? 'opted in' : 'not opted in'}</p>
            <h3 className="pt-3 font-sans text-sm font-semibold">Ship to</h3>
            <p>
              {o.address.full_name} · {o.address.phone}
            </p>
            <p className="text-muted-foreground">
              {o.address.line1}
              {o.address.line2 && `, ${o.address.line2}`}
              {o.address.landmark && ` (near ${o.address.landmark})`}, {o.address.city}, {o.address.state} {o.address.pincode}
            </p>
            {o.delivery_instructions && <p className="text-xs">Note: {o.delivery_instructions}</p>}
            <a href={`/track/${o.tracking_token}`} target="_blank" className="inline-flex min-h-9 items-center gap-1 text-xs underline" rel="noreferrer">
              Public tracking page <ExternalLink className="size-3" />
            </a>
          </Card>

          <Card className="p-5 text-sm">
            <h2 className="mb-2 font-sans text-base font-semibold">Totals</h2>
            <dl className="space-y-1">
              {[['Subtotal', o.totals.subtotal], ['Add-ons', o.totals.addons], ['Discount', `-${o.totals.discount}`], ['Shipping', o.totals.shipping]].map(([l, v]) => (
                <div key={l} className="flex justify-between">
                  <dt className="text-muted-foreground">{l}</dt>
                  <dd>{formatINR(v?.replace('-', '') ?? '0')}</dd>
                </div>
              ))}
              <div className="flex justify-between border-t border-border pt-1 font-semibold">
                <dt>Total</dt>
                <dd>{formatINR(o.totals.total)}</dd>
              </div>
            </dl>
            {o.totals.coupon && <p className="mt-1 text-xs">Coupon {o.totals.coupon}</p>}
          </Card>

          <Card className="space-y-3 p-5 text-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-sans text-base font-semibold">Shipping</h2>
              {can('shipping.manage') && (
                <Button size="sm" variant="outline" onClick={() => setShipOpen(true)}>
                  Add shipment
                </Button>
              )}
            </div>
            {o.shipments.length === 0 && <p className="text-muted-foreground">No shipments yet.</p>}
            {o.shipments.map((s) => (
              <div key={s.id} className="rounded-lg border border-border p-3">
                <p className="font-medium">
                  {s.courier_name || 'Courier'} · AWB {s.tracking_number || '-'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {s.status} {s.dispatched_at && `· dispatched ${formatDateTime(s.dispatched_at)}`} {s.delivered_at && `· delivered ${formatDateTime(s.delivered_at)}`}
                </p>
                {can('shipping.manage') && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-muted-foreground">Dispatch / delivery updates notify by</span>
                    <ChannelSelect order={o} value={shipNotify} onChange={setShipNotify} allowNone label="Shipment updates notify by" className="w-auto" />
                  </div>
                )}
                {can('shipping.manage') && (
                  <Select
                    className="mt-2"
                    value=""
                    aria-label="Update shipment status"
                    onChange={(e) => e.target.value && run(`ship-${s.id}`, () => api(`/admin/shipments/${s.id}/`, { method: 'PATCH', body: { status: e.target.value, notify: shipNotify || defaultChannel(o) } }), 'Shipment updated')}
                  >
                    <option value="">Update status…</option>
                    {['picked_up', 'in_transit', 'out_for_delivery', 'delivered', 'returned', 'failed'].map((st) => (
                      <option key={st} value={st}>
                        {st.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </Select>
                )}
              </div>
            ))}
          </Card>

          <Card className="space-y-3 p-5 text-sm">
            <h2 className="font-sans text-base font-semibold">Internal notes</h2>
            {can('orders.manage') && (
              <form
                className="space-y-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (note.trim()) void run('note', () => api(`/admin/orders/${o.number}/notes/`, { method: 'POST', body: { body: note } })).then(() => setNote(''));
                }}
              >
                <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Visible to staff only" aria-label="Internal note" />
                <Button size="sm" type="submit" loading={busy === 'note'}>
                  Add note
                </Button>
              </form>
            )}
            <ul className="space-y-2">
              {o.notes.map((n) => (
                <li key={n.id} className="rounded-lg bg-secondary/60 p-2">
                  <p>{n.body}</p>
                  <p className="text-xs text-muted-foreground">
                    {n.author} · {formatDateTime(n.at)}
                  </p>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      <Dialog open={shipOpen} onOpenChange={setShipOpen} title="Add shipment" description="Enter the courier booking details. Tracking numbers are never generated automatically.">
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void run('ship', () => api(`/admin/orders/${o.number}/shipments/`, { method: 'POST', body: { ...ship, notify: shipNotify || defaultChannel(o) } }), 'Shipment saved').then(() => setShipOpen(false));
          }}
        >
          <Field label="Courier" htmlFor="sh-c">
            <Input id="sh-c" value={ship.courier_name} onChange={(e) => setShip({ ...ship, courier_name: e.target.value })} required />
          </Field>
          <Field label="Tracking number (AWB)" htmlFor="sh-t">
            <Input id="sh-t" value={ship.tracking_number} onChange={(e) => setShip({ ...ship, tracking_number: e.target.value })} required />
          </Field>
          <Field label="Tracking URL" htmlFor="sh-u">
            <Input id="sh-u" type="url" value={ship.tracking_url} onChange={(e) => setShip({ ...ship, tracking_url: e.target.value })} />
          </Field>
          <Field label="Courier cost (₹, for reports)" htmlFor="sh-cost">
            <Input id="sh-cost" type="number" step="0.01" value={ship.shipping_cost} onChange={(e) => setShip({ ...ship, shipping_cost: e.target.value })} />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-5" checked={ship.dispatch} onChange={(e) => setShip({ ...ship, dispatch: e.target.checked })} />
            Mark as dispatched now (notifies the customer)
          </label>
          {ship.dispatch && (
            <div className="flex items-center gap-2 text-sm">
              <span className="shrink-0 text-muted-foreground">Notify by</span>
              <ChannelSelect order={o} value={shipNotify} onChange={setShipNotify} allowNone label="Dispatch notification channel" className="w-full" />
            </div>
          )}
          <Button type="submit" loading={busy === 'ship'}>
            Save shipment
          </Button>
        </form>
      </Dialog>

      <Dialog open={refundOpen} onOpenChange={setRefundOpen} title="Issue refund" description="Refunds are created at the payment gateway and recorded in the audit log.">
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void run('refund', () => api(`/admin/orders/${o.number}/refund/`, { method: 'POST', body: refund }), 'Refund created').then(() => setRefundOpen(false));
          }}
        >
          <Field label="Amount (₹)" htmlFor="rf-a">
            <Input id="rf-a" type="number" step="0.01" value={refund.amount} onChange={(e) => setRefund({ ...refund, amount: e.target.value })} required />
          </Field>
          <Field label="Reason" htmlFor="rf-r">
            <Input id="rf-r" value={refund.reason} onChange={(e) => setRefund({ ...refund, reason: e.target.value })} required />
          </Field>
          <Button type="submit" variant="destructive" loading={busy === 'refund'}>
            Refund
          </Button>
        </form>
      </Dialog>
    </div>
  );
}

type NotifyResult = { channel: string; status: string; error: string };
const CHANNEL_LABEL: Record<string, string> = { email: 'Email', whatsapp: 'WhatsApp' };

/** Channels the customer can be reached on (WhatsApp needs their opt-in). */
function reachable(o: AdminOrder) {
  const list = o.notification_channels ?? [...(o.customer.email ? ['email'] : []), ...(o.customer.whatsapp_opt_in && o.customer.phone ? ['whatsapp'] : [])];
  return { email: list.includes('email'), whatsapp: list.includes('whatsapp') };
}

function defaultChannel(o: AdminOrder) {
  const r = reachable(o);
  return r.email && r.whatsapp ? 'all' : r.whatsapp ? 'whatsapp' : r.email ? 'email' : 'none';
}

function ChannelSelect({ order, value, onChange, allowNone = false, label, className = 'w-auto' }: {
  order: AdminOrder;
  value: string;
  onChange: (v: string) => void;
  allowNone?: boolean;
  label: string;
  className?: string;
}) {
  const r = reachable(order);
  const noWa = !r.whatsapp ? ' (not opted in)' : '';
  if (!(order.notification_channels_enabled ?? ['email', 'whatsapp']).includes('email')) {
    // Email is switched off: WhatsApp is the only channel.
    return (
      <Select value={value || defaultChannel(order)} onChange={(e) => onChange(e.target.value)} className={className} aria-label={label}>
        <option value="whatsapp" disabled={!r.whatsapp}>
          WhatsApp{!r.whatsapp ? ' (no number)' : ''}
        </option>
        {allowNone && <option value="none">Don&apos;t notify</option>}
      </Select>
    );
  }
  return (
    <Select value={value || defaultChannel(order)} onChange={(e) => onChange(e.target.value)} className={className} aria-label={label}>
      <option value="all" disabled={!r.email || !r.whatsapp}>
        Email + WhatsApp{!r.email ? ' (no email)' : noWa}
      </option>
      <option value="email" disabled={!r.email}>
        Email only{!r.email ? ' (no email)' : ''}
      </option>
      <option value="whatsapp" disabled={!r.whatsapp}>
        WhatsApp only{noWa}
      </option>
      {allowNone && <option value="none">Don&apos;t notify</option>}
    </Select>
  );
}
