'use client';

import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  FileText,
  LayoutDashboard,
  LayoutTemplate,
  Menu,
  Package,
  Palette,
  Gem,
  Shapes,
  Printer,
  Settings,
  ShieldCheck,
  Tag,
  Truck,
  Users, Ruler, Search } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/misc';
import { SideSheet } from '@/components/ui/overlays';
import { hasPerm, useLogout, useMe } from '@/hooks/use-session';
import { cn } from '@/lib/utils';

const NAV: { href: string; label: string; icon: React.ReactNode; perm: string }[] = [
  { href: '/admin', label: 'Dashboard', icon: <LayoutDashboard />, perm: 'dashboard.view' },
  { href: '/admin/orders', label: 'Orders', icon: <ClipboardList />, perm: 'orders.view' },
  { href: '/admin/print-jobs', label: 'Print jobs', icon: <Printer />, perm: 'fulfillment.view' },
  { href: '/admin/products', label: 'Products', icon: <Package />, perm: 'products.manage' },
  { href: '/admin/product-formats', label: 'Product formats', icon: <Ruler />, perm: 'products.manage' },
  { href: '/admin/studio', label: 'Design Studio', icon: <Palette />, perm: 'templates.manage' },
  { href: '/admin/templates', label: 'Templates', icon: <LayoutTemplate />, perm: 'templates.manage' },
  { href: '/admin/creative-assets', label: 'Creative assets', icon: <Gem />, perm: 'templates.manage' },
  { href: '/admin/design-resources', label: 'Design assets', icon: <Shapes />, perm: 'templates.manage' },
  { href: '/admin/holiday-sets', label: 'Holidays', icon: <CalendarDays />, perm: 'templates.manage' },
  { href: '/admin/customers', label: 'Customers', icon: <Users />, perm: 'customers.view' },
  { href: '/admin/coupons', label: 'Coupons', icon: <Tag />, perm: 'coupons.manage' },
  { href: '/admin/cms', label: 'Content', icon: <FileText />, perm: 'cms.manage' },
  { href: '/admin/partners', label: 'Print partners', icon: <Truck />, perm: 'fulfillment.view' },
  { href: '/admin/seo', label: 'SEO Centre', icon: <Search />, perm: 'cms.manage' },
  { href: '/admin/reports', label: 'Reports', icon: <BarChart3 />, perm: 'reports.view' },
  { href: '/admin/audit-logs', label: 'Audit log', icon: <ShieldCheck />, perm: 'audit.view' },
  { href: '/admin/settings', label: 'Settings', icon: <Settings />, perm: 'settings.manage' },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { data: me } = useMe();
  return (
    <nav className="flex flex-col gap-0.5" aria-label="Admin">
      {NAV.filter((n) => hasPerm(me, n.perm)).map((n) => {
        const active = n.href === '/admin' ? pathname === '/admin' : pathname.startsWith(n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            onClick={onNavigate}
            className={cn('flex min-h-10 items-center gap-3 rounded-xl px-3 text-[14px] font-medium transition-colors [&_svg]:size-[18px]', active ? 'bg-primary text-primary-foreground shadow-sm' : 'text-foreground/70 hover:bg-secondary hover:text-foreground')}
          >
            {n.icon}
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const me = useMe();
  const router = useRouter();
  const pathname = usePathname();
  const logout = useLogout();
  const [open, setOpen] = useState(false);

  // Not signed in, or a staff member signed in on the shop (no admin rights in that session): go to the staff sign-in.
  const needsStaffSignIn = me.data === null || Boolean(me.data?.is_staff && (me.data.permissions ?? []).length === 0);
  useEffect(() => {
    if (needsStaffSignIn) router.replace(`/staff/login?next=${encodeURIComponent(pathname)}`);
  }, [needsStaffSignIn, pathname, router]);

  if (me.isLoading || needsStaffSignIn) return <div className="grid h-dvh place-items-center"><Spinner /></div>;
  if (!me.data?.is_staff)
    return (
      <div className="grid h-dvh place-items-center p-6 text-center">
        <div className="space-y-3">
          <h1 className="text-2xl">Staff access only</h1>
          <p className="text-muted-foreground">Your account doesn&apos;t have access to the admin dashboard.</p>
          <Button asChild>
            <Link href="/">Back to store</Link>
          </Button>
        </div>
      </div>
    );

  return (
    <div className="min-h-dvh bg-canvas p-0 lg:grid lg:grid-cols-[248px_1fr] lg:gap-3 lg:p-3">
      <aside className="hidden rounded-[12px] bg-background p-3 shadow-card lg:sticky lg:top-3 lg:block lg:h-[calc(100dvh-1.5rem)] lg:overflow-y-auto">
        <Link href="/admin" className="mb-4 flex items-center gap-2.5 px-3 py-2">
          <span className="grid size-8 place-items-center rounded-xl bg-primary text-[13px] font-bold text-primary-foreground">BO</span>
          <span className="text-[15px] font-bold tracking-[-0.02em]">Back office</span>
        </Link>
        <NavLinks />
      </aside>
      <div className="min-w-0 lg:overflow-hidden lg:rounded-[12px] lg:bg-background lg:shadow-card">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-border bg-background/90 px-4 backdrop-blur-xl md:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open admin menu" onClick={() => setOpen(true)}>
            <Menu />
          </Button>
          <span className="text-sm text-muted-foreground">
            {me.data.full_name || me.data.phone} · <span className="capitalize">{me.data.staff_role.replace('_', ' ') || 'staff'}</span>
          </span>
          <div className="ml-auto flex gap-1">
            <Button asChild variant="ghost" size="sm">
              <Link href="/">View store</Link>
            </Button>
            <Button variant="ghost" size="sm" onClick={() => logout.mutate(undefined, { onSuccess: () => router.replace('/staff/login') })}>
              Log out
            </Button>
          </div>
        </header>
        <main className="bg-background p-4 md:p-8">{children}</main>
      </div>
      <SideSheet open={open} onOpenChange={setOpen} title="Back office">
        <NavLinks onNavigate={() => setOpen(false)} />
      </SideSheet>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.03em] md:text-[2rem]">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex min-w-0 max-w-full flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
