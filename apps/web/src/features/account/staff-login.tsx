'use client';

import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, KeyRound, MessageCircle, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, PhoneInput } from '@/components/ui/form-controls';
import { api, ApiError, errorMessage } from '@/lib/api';
import type { Me } from '@/types/api';

type Stage = 'phone' | 'code' | 'authenticator';

const digits6 = (v: string) => v.replace(/\D/g, '').slice(0, 6);

/**
 * Staff sign-in, two ways (both give the same 12-hour admin session, separate from shop sign-ins):
 *  - WhatsApp: mobile number → 6-digit code on WhatsApp → authenticator code (only for accounts that have one);
 *  - password: mobile number + password + authenticator code (accounts made with `manage.py create_admin`),
 *    for when WhatsApp isn't set up on the server.
 */
export function StaffLogin({ onSuccess }: { onSuccess: (me: Me) => void }) {
  const [method, setMethod] = useState<'whatsapp' | 'password'>('whatsapp');
  return (
    <div className="space-y-5">
      {method === 'whatsapp' ? <WhatsAppSignIn onSuccess={onSuccess} /> : <PasswordSignIn onSuccess={onSuccess} />}
      <button
        type="button"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-foreground underline underline-offset-4"
        onClick={() => setMethod(method === 'whatsapp' ? 'password' : 'whatsapp')}
        data-testid="staff-switch-method"
      >
        {method === 'whatsapp' ? (
          <>
            <KeyRound className="size-4" aria-hidden /> Sign in with password and authenticator app instead
          </>
        ) : (
          <>
            <MessageCircle className="size-4" aria-hidden /> Sign in with a WhatsApp code instead
          </>
        )}
      </button>
      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="mt-px size-3.5 shrink-0" aria-hidden />
        For staff only. Admin sign-ins end after 12 hours, lock for 15 minutes after 5 failed attempts, and are recorded in the audit log.
      </p>
    </div>
  );
}

/** Mobile number + password + the 6-digit code from an authenticator app. Works without WhatsApp. */
function PasswordSignIn({ onSuccess }: { onSuccess: (me: Me) => void }) {
  const qc = useQueryClient();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await api<{ user: Me }>('/auth/staff/login/', { method: 'POST', body: { phone, password, code } });
      qc.setQueryData(['me'], res.user);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof ApiError ? errorMessage(err) : 'Could not sign in. Check your connection and try again.');
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <Field label="Staff mobile number" htmlFor="staff-pw-phone">
        <PhoneInput id="staff-pw-phone" autoComplete="username" required value={phone} onChange={(e) => setPhone(e.target.value)} />
      </Field>
      <Field label="Password" htmlFor="staff-password">
        <Input id="staff-password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      <Field label="Authenticator code" htmlFor="staff-pw-code" error={error} hint="The 6-digit code your authenticator app shows for Everfold.">
        <Input
          id="staff-pw-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          required
          value={code}
          onChange={(e) => setCode(digits6(e.target.value))}
          className="text-center text-2xl tracking-[0.5em]"
          aria-invalid={Boolean(error)}
        />
      </Field>
      <Button type="submit" className="w-full" size="lg" loading={busy} disabled={phone.length !== 10 || !password || code.length !== 6} data-testid="staff-login">
        Sign in
      </Button>
    </form>
  );
}

/** Mobile number → WhatsApp code → authenticator code when the account has one. */
function WhatsAppSignIn({ onSuccess }: { onSuccess: (me: Me) => void }) {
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
    <>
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
    </>
  );
}
