'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/form-controls';
import { api, errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';

export function NewsletterForm({ compact = false }: { compact?: boolean }) {
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  if (done) return <p className="text-sm text-success">Thanks. You&apos;re on the list.</p>;
  return (
    <form
      className={cn('space-y-2', !compact && 'max-w-md')}
      onSubmit={async (e) => {
        e.preventDefault();
        if (!consent) return toast.error('Please tick the box to agree to receive emails');
        setBusy(true);
        try {
          await api('/newsletter/', { method: 'POST', body: { email, consent } });
          setDone(true);
        } catch (err) {
          toast.error(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="flex gap-2">
        <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email" aria-label="Email address" autoComplete="email" />
        <Button type="submit" loading={busy} variant={compact ? 'light' : 'default'} className="shrink-0">
          Join
        </Button>
      </div>
      <label className="flex min-h-11 cursor-pointer items-start gap-2.5 py-1 text-xs text-muted-foreground">
        <input type="checkbox" className="mt-0.5 size-5 shrink-0" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        I agree to receive new templates and offers by email. Unsubscribe anytime.
      </label>
    </form>
  );
}
