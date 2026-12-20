'use client';

import { ArrowUpRight, Images, LockKeyhole, MapPin, PackageCheck, PenLine, Smartphone } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { COMMERCE_ENABLED } from '@/lib/features';
import { CustomerLogin } from './customer-login';

function safeNext(value: string | null): string {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/account';
}

const BENEFITS = COMMERCE_ENABLED
  ? [
      { icon: PenLine, title: 'Your designs, saved', text: 'Come back and edit them any time.' },
      { icon: PackageCheck, title: 'Follow your order', text: 'See each step, from printing to delivery.' },
      { icon: MapPin, title: 'Faster checkout', text: 'Your addresses are ready next time.' },
    ]
  : [
      { icon: PenLine, title: 'Your designs, saved', text: 'Come back and edit them any time.' },
      { icon: Smartphone, title: 'Use any device', text: 'Start on your phone, finish on a computer.' },
      { icon: Images, title: 'Private photos', text: 'Your pictures stay in your account.' },
    ];

/** The sign-in side of /login: what signing in is for, the button, and a way on for people who are only browsing. */
export function LoginPanel() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const checkout = next === '/checkout';
  return (
    <div className="mx-auto flex w-full max-w-[400px] flex-col">
      <p className="eyebrow self-start">{checkout ? 'Checkout' : 'Your account'}</p>
      <h1 className="display-lg mt-5 text-balance">{checkout ? 'Sign in to check out' : 'Welcome to Everfold'}</h1>
      <p className="mt-4 text-[16px] leading-relaxed text-muted-foreground">
        {checkout ? 'Your cart is waiting. Sign in to add your address and pay.' : 'Sign in or create your account in one step. Anything you designed as a guest comes with you.'}
      </p>

      <div className="mt-8">
        <CustomerLogin onSuccess={(me) => router.replace(me.is_staff && next === '/account' ? '/admin' : next)} />
      </div>
      <p className="mt-4 flex items-start gap-2 text-[13px] leading-relaxed text-muted-foreground">
        <LockKeyhole className="mt-[3px] size-3.5 shrink-0" aria-hidden />
        From Google we only use your name and email. We never see your password.
      </p>

      <ul className="mt-8 border-t border-border">
        {BENEFITS.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex items-center gap-4 border-b border-border py-3.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary">
              <Icon className="size-[18px]" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-[15px] font-medium tracking-[-0.01em]">{title}</span>
              <span className="block text-[13px] text-muted-foreground">{text}</span>
            </span>
          </li>
        ))}
      </ul>

      {!checkout && (
        <p className="mt-5 flex flex-wrap items-center gap-x-1.5 text-[14px] text-muted-foreground">
          Just looking?
          <Link href="/templates" className="group inline-flex min-h-11 items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline">
            Start designing without an account
            <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:rotate-45" aria-hidden />
          </Link>
        </p>
      )}
      <p className={checkout ? 'mt-6 text-xs text-muted-foreground' : 'mt-2 text-xs text-muted-foreground'}>
        By continuing you agree to our <Link href="/terms" className="underline underline-offset-4">Terms</Link> and{' '}
        <Link href="/privacy-policy" className="underline underline-offset-4">Privacy policy</Link>.
      </p>
    </div>
  );
}
