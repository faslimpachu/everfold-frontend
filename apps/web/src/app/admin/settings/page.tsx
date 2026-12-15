'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { PhoneInput, Select } from '@/components/ui/form-controls';
import { Badge, Card, Skeleton } from '@/components/ui/misc';
import { ResourceForm, type FieldDef } from '@/features/admin/resource';
import { PageHeader } from '@/features/admin/shell';
import { hasPerm, useMe } from '@/hooks/use-session';
import { api, errorMessage } from '@/lib/api';

const SITE_FIELDS: FieldDef[] = [
  { name: 'brand_name', label: 'Brand name' },
  { name: 'tagline', label: 'Tagline' },
  { name: 'logo', label: 'Logo', type: 'image' },
  { name: 'favicon', label: 'Favicon', type: 'image' },
  { name: 'primary_color', label: 'Primary colour', type: 'color' },
  { name: 'accent_color', label: 'Accent colour', type: 'color' },
  { name: 'background_color', label: 'Background colour', type: 'color' },
  { name: 'support_email', label: 'Support email' },
  { name: 'support_phone', label: 'Support phone', type: 'phone' },
  { name: 'whatsapp_number', label: 'WhatsApp number', type: 'phone' },
  { name: 'business_address', label: 'Business address (for invoices)', type: 'textarea' },
  { name: 'gstin', label: 'GSTIN' },
  { name: 'legal_name', label: 'Legal business name (shown as the seller on the policy pages)' },
  { name: 'grievance_officer_name', label: 'Grievance Officer name (required on the policy pages)' },
  { name: 'grievance_officer_email', label: 'Grievance Officer email (leave blank to use the support email)' },
  { name: 'social_links', label: 'Social links (JSON)', type: 'json', defaultValue: {} },
  { name: 'announcement', label: 'Announcement bar text' },
  { name: 'footer_text', label: 'Footer text', type: 'textarea' },
  { name: 'seo_title', label: 'Default SEO title (homepage, max 70 characters)' },
  { name: 'seo_description', label: 'Default SEO description (max 170 characters)', type: 'textarea' },
  { name: 'og_image', label: 'Social sharing image (1200×630)', type: 'image' },
  { name: 'city', label: 'Business city (e.g. Kannur): used in search results and for jurisdiction in the terms' },
  { name: 'region', label: 'State (e.g. Kerala)' },
  { name: 'postal_code', label: 'PIN code' },
  { name: 'service_area', label: 'Service area (e.g. Delivering across India)' },
  { name: 'google_business_url', label: 'Google Business Profile link (only if the business has one)' },
  { name: 'google_site_verification', label: 'Google Search Console verification token (HTML tag content value)' },
  { name: 'price_note', label: 'Price note' },
  { name: 'rights_declaration', label: 'Photo rights declaration (shown at checkout)', type: 'textarea' },
  { name: 'photo_retention_note', label: 'Photo retention policy', type: 'textarea' },
];

function SiteSettingsForm() {
  const settings = useQuery({ queryKey: ['admin-site-settings'], queryFn: () => api<Record<string, unknown>>('/admin/site-settings/') });
  if (!settings.data) return <Skeleton className="h-48" />;
  const missing = (settings.data.policy_details_missing as string[] | undefined) ?? [];
  return (
    <>
      {missing.length > 0 && (
        <div role="status" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-900" data-testid="policy-details-missing">
          <p className="font-medium">The policy pages need these seller details</p>
          <p className="mt-1">
            {missing.join(', ')}. Indian e-commerce rules require them to be shown. Until they are filled in, the lines that use them are
            left out of the policy pages.
          </p>
        </div>
      )}
      <ResourceForm
        config={{ key: 'site', title: 'Site', endpoint: '/admin/site-settings/', fields: SITE_FIELDS, singleton: true }}
        initial={{ ...settings.data, id: 0 }}
        onDone={() => void settings.refetch()}
      />
    </>
  );
}

function StaffManager() {
  const staff = useQuery({ queryKey: ['admin-staff'], queryFn: () => api<{ roles: { value: string; label: string }[]; results: { id: number; phone: string; full_name: string; staff_role: string }[] }>('/admin/staff/') });
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('order_manager');
  const save = async (p: string, r: string) => {
    try {
      await api('/admin/staff/', { method: 'POST', body: { phone: p, staff_role: r } });
      toast.success('Staff updated');
      void staff.refetch();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };
  return (
    <Card className="space-y-3 p-5">
      <h2 className="font-sans text-base font-semibold">Staff & roles</h2>
      <ul className="divide-y divide-border text-sm">
        {staff.data?.results.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span>
              {s.full_name || s.phone} <span className="text-muted-foreground">{s.phone}</span>
            </span>
            <span className="flex gap-2">
              <Badge>{s.staff_role || 'none'}</Badge>
              <Button size="sm" variant="ghost" onClick={() => window.confirm('Remove staff access?') && save(s.phone, '')}>
                Remove
              </Button>
            </span>
          </li>
        ))}
      </ul>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void save(phone, role);
        }}
      >
        <div className="w-52">
          <PhoneInput value={phone} onChange={(e) => setPhone(e.target.value)} aria-label="Staff mobile" required />
        </div>
        <Select value={role} onChange={(e) => setRole(e.target.value)} className="w-48" aria-label="Role">
          {staff.data?.roles.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </Select>
        <Button type="submit">Grant access</Button>
      </form>
      <p className="text-xs text-muted-foreground">Staff log in with OTP on their own phone. Changing a role signs them out.</p>
    </Card>
  );
}

export default function SettingsPage() {
  const { data: me } = useMe();
  const integrations = useQuery({ queryKey: ['admin-integrations'], queryFn: () => api<Record<string, { provider: string; configured: boolean; mode: string } | string | boolean>>('/admin/integrations/') });
  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        actions={
          <>
            <Button asChild variant="outline"><Link href="/admin/shipping-rates">Shipping rates</Link></Button>
            <Button asChild variant="outline"><Link href="/admin/notification-templates">Notification templates</Link></Button>
            <Button asChild variant="outline"><Link href="/admin/discounts">Automatic discounts</Link></Button>
          </>
        }
      />
      <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <Card className="p-5">
          <h2 className="mb-3 font-sans text-base font-semibold">Brand & site identity</h2>
          <SiteSettingsForm />
        </Card>
        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="mb-3 font-sans text-base font-semibold">Integration status</h2>
            <ul className="space-y-2 text-sm">
              {integrations.data &&
                Object.entries(integrations.data)
                  .filter(([, v]) => typeof v === 'object')
                  .map(([k, v]) => {
                    const i = v as { provider: string; configured: boolean; mode?: string; eager?: boolean };
                    return (
                      <li key={k} className="flex justify-between gap-2">
                        <span className="capitalize">{k}</span>
                        <span className="text-muted-foreground">
                          {i.provider ?? (i.eager ? 'eager (no worker)' : 'worker')} {i.mode && <Badge variant={i.mode === 'live' ? 'success' : i.mode === 'test' ? 'warning' : 'destructive'}>{i.mode}</Badge>}
                        </span>
                      </li>
                    );
                  })}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">Credentials are configured as server environment variables (see docs/integrations.md), never in the browser.</p>
          </Card>
          {hasPerm(me, 'staff.manage') && <StaffManager />}
        </div>
      </div>
    </div>
  );
}
