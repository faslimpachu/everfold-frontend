'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/misc';
import { useLogout, useMe } from '@/hooks/use-session';
import { COMMERCE_ENABLED } from '@/lib/features';
import { cn } from '@/lib/utils';

const NAV = [
  { href: '/account', label: 'Profile' },
  ...(COMMERCE_ENABLED ? [{ href: '/account/orders', label: 'My orders' }] : []),
  { href: '/account/designs', label: 'My designs' },
  { href: '/account/addresses', label: 'Addresses' },
];

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  const me = useMe();
  const router = useRouter();
  const pathname = usePathname();
  const logout = useLogout();
  useEffect(() => {
    if (me.data === null) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [me.data, pathname, router]);
  if (!me.data) return <div className="grid min-h-[50dvh] place-items-center"><Spinner /></div>;
  return (
    <div className="container pb-16 pt-8 md:pb-24 md:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div className="space-y-3">
          <p className="eyebrow">Your account · {me.data.phone || me.data.email}</p>
          <h1 className="display-lg">Hello{me.data.full_name ? `, ${me.data.full_name.split(' ')[0]}` : ''}</h1>
        </div>
        <div className="flex items-center gap-5">
          {me.data.is_staff && (
            <Button asChild variant="outline" size="sm">
              <Link href="/admin">Admin dashboard</Link>
            </Button>
          )}
          <button
            type="button"
            className="inline-flex min-h-11 items-center text-[13px] font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            onClick={() => logout.mutate(undefined, { onSuccess: () => router.replace('/') })}
          >
            Log out
          </button>
        </div>
      </div>
      <div className="mt-8 grid gap-8 md:grid-cols-[220px_1fr] md:gap-12">
        <nav aria-label="Account" className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 md:mx-0 md:flex-col md:self-start md:rounded-[12px] md:bg-secondary md:p-2 md:px-2">
          {[...NAV, { href: '/contact', label: 'Help & support' }].map((n) => {
            const active = n.href === '/account' ? pathname === n.href : pathname.startsWith(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex h-10 shrink-0 items-center rounded-full px-4 text-[14px] font-medium transition-colors md:h-11 md:rounded-2xl',
                  active ? 'bg-primary text-primary-foreground' : 'bg-secondary text-foreground/70 hover:text-foreground md:bg-transparent md:hover:bg-background',
                )}
              >
                {n.label}
              </Link>
            );
          })}
        </nav>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
