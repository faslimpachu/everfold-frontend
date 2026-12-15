'use client';

import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, PhoneInput } from '@/components/ui/form-controls';
import { api, ApiError, errorMessage } from '@/lib/api';
import type { Me } from '@/types/api';

type Stage = 'phone' | 'code' | 'authenticator';

const digits6 = (v: string) => v.replace(/\D/g, '').slice(0, 6);

/**
 * Staff sign-in: mobile number → 6-digit code on WhatsApp → authenticator code (only for accounts that have one).
 * Admin sessions are separate from shop sign-ins and expire after a working day.
 */
export function StaffLogin({ onSuccess }: { onSuccess: (me: Me) => void }) {
  const qc = useQueryClient();
  const [stage, setStage] = useState<Stage>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [authCode, setAuthCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [testMode, setTestMode] = useState(false);
  const [channel, setChannel] = useState<'whatsapp' | 'sms'>('whatsapp');
  const codeRef = useRef<HTMLInputElement>(null);
  const authRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const request = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await api<{ resend_in: number; test_mode: boolean; channel?: 'whatsapp' | 'sms' }>('/auth/staff/otp/request/', {
        method: 'POST',
        body: { phone },
      });
      setStage('code');
      setCode('');
      setAuthCode('');
      setCooldown(res.resend_in);
      setTestMode(res.test_mode);
      setChannel(res.channel === 'sms' ? 'sms' : 'whatsapp');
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
      const res = await api<{ user: Me }>('/auth/staff/otp/verify/', {
        method: 'POST',
        body: { phone, code, authenticator_code: stage === 'authenticator' ? authCode : '' },
      });
      qc.setQueryData(['me'], res.user);
      onSuccess(res.user);
    } catch (err) {
      const errCode = err instanceof ApiError ? err.code : '';
      if (errCode === 'authenticator_required') {
        setStage('authenticator');
        setTimeout(() => authRef.current?.focus(), 50);
      } else {
        setError(err instanceof ApiError ? errorMessage(err) : 'Could not sign in. Check your connection and try again.');
        if (stage === 'authenticator' && errCode === 'authenticator_incorrect') setAuthCode('');
        else if (errCode === 'staff_login_locked' || errCode === 'otp_locked') {
          setStage('phone');
          setCode('');
          setAuthCode('');
        } else setCode('');
      }
    } finally {
      setBusy(false);
    }
  };

  const restart = () => {
    setStage('phone');
    setCode('');
    setAuthCode('');
    setError('');
  };

  return (
    <div className="space-y-5">
      {stage === 'phone' ? (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void request();
          }}
        >
          <Field label="Staff mobile number" htmlFor="staff-phone" error={error} hint="We'll send a 6-digit sign-in code on WhatsApp.">
            <PhoneInput
              id="staff-phone"
              autoComplete="username"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              aria-invalid={Boolean(error)}
            />
          </Field>
          <Button type="submit" className="w-full" size="lg" loading={busy} disabled={phone.length !== 10 || cooldown > 0} data-testid="staff-send-code">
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
            If +91 {phone} is a staff number, a code is on its way{channel === 'whatsapp' ? ' on WhatsApp' : ' by SMS'}.{' '}
            <button type="button" className="inline-flex min-h-11 items-center gap-1 font-medium text-foreground underline" onClick={restart}>
              <ArrowLeft className="size-3" /> Change number
            </button>
          </p>
          {testMode && (
            <p className="rounded-lg bg-warning/15 px-3 py-2 text-xs">Test mode is on. No message is sent. Use the configured test code.</p>
          )}
          <Field label="WhatsApp code" htmlFor="staff-code" error={stage === 'code' ? error : undefined}>
            <Input
              ref={codeRef}
              id="staff-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              readOnly={stage === 'authenticator'}
              onChange={(e) => setCode(digits6(e.target.value))}
              className="text-center text-2xl tracking-[0.5em]"
              aria-invalid={stage === 'code' && Boolean(error)}
            />
          </Field>
          {stage === 'authenticator' && (
            <Field
              label="Authenticator code"
              htmlFor="staff-authenticator"
              error={error}
              hint="Your account also uses an authenticator app. Enter the 6-digit code it shows now."
            >
              <Input
                ref={authRef}
                id="staff-authenticator"
                inputMode="numeric"
                autoComplete="off"
                maxLength={6}
                value={authCode}
                onChange={(e) => setAuthCode(digits6(e.target.value))}
                className="text-center text-2xl tracking-[0.5em]"
                aria-invalid={Boolean(error)}
              />
            </Field>
          )}
          <Button
            type="submit"
            className="w-full"
            size="lg"
            loading={busy}
            disabled={code.length !== 6 || (stage === 'authenticator' && authCode.length !== 6)}
            data-testid="staff-verify"
          >
            Sign in
          </Button>
          {stage === 'code' && (
            <Button type="button" variant="ghost" className="w-full" disabled={cooldown > 0 || busy} onClick={request}>
              {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
            </Button>
          )}
        </form>
      )}
      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="mt-px size-3.5 shrink-0" aria-hidden />
        For staff only. Admin sign-ins end after 12 hours, lock for 15 minutes after 5 wrong codes, and are recorded in the audit log.
      </p>
    </div>
  );
}
