'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, PhoneInput } from '@/components/ui/form-controls';
import { SplitPanel } from '@/features/storefront/split-panel';
import { api, errorMessage } from '@/lib/api';

export default function TrackPage() {
  const router = useRouter();
  const [number, setNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <SplitPanel
      eyebrow="Order tracking"
      title="Track your order"
      lead="Enter your order ID from the confirmation email and the mobile number you used at checkout."
      points={['Paid and design approved', 'Printed, checked and packed', 'Shipped with courier tracking']}
    >
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError('');
            try {
              const res = await api<{ tracking_token: string }>('/track/lookup/', { method: 'POST', body: { order_number: number, phone } });
              router.push(`/track/${res.tracking_token}`);
            } catch (err) {
              setError(errorMessage(err));
            } finally {
              setBusy(false);
            }
          }}
        >
          <Field label="Order ID" htmlFor="t-num">
            <Input id="t-num" value={number} onChange={(e) => setNumber(e.target.value.toUpperCase())} placeholder="CAL…" required />
          </Field>
          <Field label="Mobile number" htmlFor="t-phone" error={error}>
            <PhoneInput id="t-phone" value={phone} onChange={(e) => setPhone(e.target.value)} required />
          </Field>
          <Button type="submit" size="lg" className="w-full" loading={busy}>
            Track order
          </Button>
        </form>
    </SplitPanel>
  );
}
