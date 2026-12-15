'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { SplitPanel } from '@/features/storefront/split-panel';
import { OtpLogin } from '@/features/account/otp-login';

function safeNext(value: string | null): string {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/account';
}

function LoginInner() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const checkout = next === '/checkout';
  return (
    <SplitPanel
      eyebrow={checkout ? 'Checkout' : 'Your account'}
      title={checkout ? 'Log in to check out' : 'Welcome back'}
      lead="No passwords. We send a one-time code to your mobile number, and anything you designed as a guest moves into your account."
      points={['Your saved designs, ready to edit', 'Order status and print progress', 'Saved addresses for faster checkout']}
    >
      <OtpLogin heading={null} onSuccess={(me) => router.replace(me.is_staff && next === '/account' ? '/admin' : next)} />
      <p className="mt-6 text-xs text-muted-foreground">
        By continuing you agree to our <Link href="/terms" className="underline underline-offset-4">Terms</Link> and{' '}
        <Link href="/privacy-policy" className="underline underline-offset-4">Privacy policy</Link>.
      </p>
    </SplitPanel>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}
