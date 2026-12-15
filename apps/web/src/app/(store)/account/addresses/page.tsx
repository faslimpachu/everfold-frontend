'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input, PhoneInput, Select } from '@/components/ui/form-controls';
import { Skeleton } from '@/components/ui/misc';
import { AccountEmpty, AccountSection, textAction } from '@/features/account/section';
import { INDIAN_STATES } from '@/features/checkout/states';
import { api, ApiError, errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { Address } from '@/types/api';

const blank = { full_name: '', phone: '', line1: '', line2: '', landmark: '', city: '', state: '', pincode: '', is_default: false };

const FIELDS: { key: 'full_name' | 'phone' | 'line1' | 'line2' | 'landmark' | 'city' | 'pincode'; label: string; wide?: boolean; auto?: string; mode?: 'tel' | 'numeric' }[] = [
  { key: 'full_name', label: 'Recipient name', auto: 'shipping name' },
  { key: 'phone', label: 'Mobile number', auto: 'tel', mode: 'tel' },
  { key: 'line1', label: 'House / flat, street', wide: true, auto: 'shipping address-line1' },
  { key: 'line2', label: 'Area, locality (optional)', auto: 'shipping address-line2' },
  { key: 'landmark', label: 'Landmark (optional)' },
  { key: 'pincode', label: 'PIN code', auto: 'shipping postal-code', mode: 'numeric' },
  { key: 'city', label: 'City', auto: 'shipping address-level2' },
];

export default function AddressesPage() {
  const list = useQuery({ queryKey: ['addresses'], queryFn: () => api<Address[]>('/addresses/') });
  const [form, setForm] = useState<typeof blank | null>(null);
  const [errors, setErrors] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await api('/addresses/', { method: 'POST', body: form! });
      setForm(null);
      setErrors({});
      toast.success('Address saved');
      void list.refetch();
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };
  const act = async (path: string, method: 'PATCH' | 'DELETE', body?: Record<string, unknown>) => {
    try {
      await api(path, { method, body });
      void list.refetch();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  if (list.isLoading) return <Skeleton className="h-40" />;
  const fieldError = (k: string) => (Array.isArray(errors[k]) ? String((errors[k] as string[])[0]) : undefined);
  const addresses = list.data ?? [];

  return (
    <AccountSection
      title="Addresses"
      description="Saved addresses appear at checkout so you can fill delivery details in one tap."
      action={
        !form && addresses.length > 0 ? (
          <button type="button" className={textAction} onClick={() => setForm(blank)}>
            Add address
          </button>
        ) : undefined
      }
    >
      {addresses.length === 0 && !form && (
        <AccountEmpty title="No saved addresses" body="Add one now, or it will be saved the next time you check out." action={<Button onClick={() => setForm(blank)}>Add address</Button>} />
      )}

      {addresses.length > 0 && (
        <ul className="grid gap-px border border-border bg-border sm:grid-cols-2">
          {addresses.map((a) => (
            <li key={a.id} className="flex flex-col justify-between gap-4 bg-background p-5">
              <div className="space-y-1 text-sm">
                <p className="flex items-center gap-3 font-medium">
                  {a.full_name}
                  {a.is_default && <span className="text-[13px] font-semibold text-accent">Default</span>}
                </p>
                <p className="text-muted-foreground">
                  {a.line1}
                  {a.line2 && `, ${a.line2}`}
                  <br />
                  {a.city}, {a.state} {a.pincode}
                </p>
                <p className="text-muted-foreground tabular-nums">{a.phone}</p>
              </div>
              <div className="flex flex-wrap gap-x-4">
                {!a.is_default && (
                  <button type="button" className={textAction} onClick={() => act(`/addresses/${a.id}/`, 'PATCH', { is_default: true })}>
                    Make default
                  </button>
                )}
                <button
                  type="button"
                  className={cn(textAction, 'text-muted-foreground hover:text-destructive')}
                  aria-label={`Delete address for ${a.full_name}`}
                  onClick={() => window.confirm('Delete this address?') && act(`/addresses/${a.id}/`, 'DELETE')}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {form && (
        <form
          className="rounded-[10px] mt-6 bg-secondary p-5 md:p-8"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <p className="mb-5 text-[13px] font-medium text-muted-foreground">New address</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {FIELDS.map((f) => (
              <Field key={f.key} label={f.label} htmlFor={`a-${f.key}`} error={fieldError(f.key)} className={f.wide ? 'sm:col-span-2' : undefined}>
                {f.key === 'phone' ? (
                  <PhoneInput id="a-phone" autoComplete="shipping tel-national" value={form.phone} className="bg-background" onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                ) : (
                  <Input id={`a-${f.key}`} value={form[f.key]} autoComplete={f.auto} inputMode={f.mode} className="bg-background" onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />
                )}
              </Field>
            ))}
            <Field label="State" htmlFor="a-state" error={fieldError('state')}>
              <Select id="a-state" value={form.state} className="bg-background" onChange={(e) => setForm({ ...form, state: e.target.value })}>
                <option value="">Select state</option>
                {INDIAN_STATES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </Select>
            </Field>
            <div className="sm:col-span-2">
              <Checkbox id="a-default" checked={form.is_default} onChange={(v) => setForm({ ...form, is_default: v })}>
                Use as my default address
              </Checkbox>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-5">
            <Button type="submit" loading={saving}>
              Save address
            </Button>
            <button type="button" className={cn(textAction, 'text-muted-foreground hover:text-foreground')} onClick={() => setForm(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </AccountSection>
  );
}
