'use client';

import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, PhoneInput } from '@/components/ui/form-controls';
import { api, ApiError, errorMessage } from '@/lib/api';
import type { Me } from '@/types/api';

/** Mobile OTP login. Guest cart and designs are merged into the account by the server. */
export function OtpLogin({ onSuccess, heading = 'Log in with your mobile number' }: { onSuccess: (me: Me) => void; heading?: string | null }) {
  const qc = useQueryClient();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [stage, setStage] = useState<'phone' | 'code'>('phone');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [testMode, setTestMode] = useState(false);
  const [channel, setChannel] = useState<'whatsapp' | 'sms'>('sms');
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const request = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await api<{ resend_in: number; test_mode: boolean; channel?: 'whatsapp' | 'sms' }>('/auth/otp/request/', { method: 'POST', body: { phone } });
      setStage('code');
      setCooldown(res.resend_in);
      setTestMode(res.test_mode);
      setChannel(res.channel === 'whatsapp' ? 'whatsapp' : 'sms');
      setTimeout(() => codeRef.current?.focus(), 50);
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError && typeof err.data.retry_after === 'number') setCooldown(err.data.retry_after);
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await api<{ user: Me }>('/auth/otp/verify/', { method: 'POST', body: { phone, code } });
      qc.setQueryData(['me'], res.user);
      await qc.invalidateQueries({ queryKey: ['cart'] });
      await qc.invalidateQueries({ queryKey: ['assets'] });
      onSuccess(res.user);
    } catch (err) {
      const remaining = err instanceof ApiError ? err.data.attempts_remaining : undefined;
      setError(`${errorMessage(err)}${typeof remaining === 'number' ? ` ${remaining} attempts left.` : ''}`);
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {heading !== null && <h1 className="text-3xl">{heading}</h1>}
      {stage === 'phone' ? (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void request();
          }}
        >
          <Field label="Mobile number" htmlFor="otp-phone" error={error} hint="We'll send a 6-digit code on WhatsApp.">
            <PhoneInput id="otp-phone" required value={phone} onChange={(e) => setPhone(e.target.value)} aria-invalid={Boolean(error)} />
          </Field>
          <Button type="submit" className="w-full" size="lg" loading={busy} disabled={phone.length !== 10 || cooldown > 0} data-testid="otp-send">
            {cooldown > 0 ? `Try again in ${cooldown}s` : 'Send code'}
          </Button>
        </form>
      ) : (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void verify();
          }}
        >
          <p className="text-sm text-muted-foreground">
            {channel === 'whatsapp' ? 'Code sent on WhatsApp to' : 'Code sent to'} +91 {phone}.{' '}
            <button type="button" className="inline-flex min-h-11 items-center gap-1 font-medium text-foreground underline" onClick={() => { setStage('phone'); setCode(''); setError(''); }}>
              <ArrowLeft className="size-3" /> Change number
            </button>
          </p>
          {testMode && <p className="rounded-lg bg-warning/15 px-3 py-2 text-xs">OTP test mode is on. No message is sent. Use the configured test code.</p>}
          <Field label="6-digit code" htmlFor="otp-code" error={error}>
            <Input
              ref={codeRef}
              id="otp-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="text-center text-2xl tracking-[0.5em]"
              aria-invalid={Boolean(error)}
            />
          </Field>
          <Button type="submit" className="w-full" size="lg" loading={busy} disabled={code.length !== 6} data-testid="otp-verify">
            Verify and continue
          </Button>
          <Button type="button" variant="ghost" className="w-full" disabled={cooldown > 0 || busy} onClick={request}>
            {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
          </Button>
        </form>
      )}
      <p className="text-xs text-muted-foreground">By continuing you agree to our terms and privacy policy. We never share your number.</p>
    </div>
  );
}
