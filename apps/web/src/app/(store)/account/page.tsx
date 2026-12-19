'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input } from '@/components/ui/form-controls';
import { AccountSection, textAction } from '@/features/account/section';
import { useMe } from '@/hooks/use-session';
import { api, errorMessage } from '@/lib/api';
import { cn, formatDateTime } from '@/lib/utils';
import type { Me, SiteSettings } from '@/types/api';

interface Session {
  id: number;
  created_at: string;
  last_seen_at: string;
  user_agent: string;
  current: boolean;
}

/** Turn a raw user-agent into "Chrome on Android"-style text; falls back to the raw string. */
function deviceLabel(ua: string): string {
  if (!ua) return 'Unknown device';
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : null;
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : null;
  return browser && os ? `${browser} on ${os}` : ua;
}

export default function ProfilePage() {
  const qc = useQueryClient();
  const me = useMe();
  const [form, setForm] = useState({ full_name: '', email: '', whatsapp_opt_in: false, marketing_opt_in: false });
  useEffect(() => {
    if (me.data) setForm({ full_name: me.data.full_name, email: me.data.email, whatsapp_opt_in: me.data.whatsapp_opt_in, marketing_opt_in: me.data.marketing_opt_in });
  }, [me.data]);
  const save = useMutation({
    mutationFn: () => api<Me>('/auth/me/', { method: 'PATCH', body: form }),
    onSuccess: (data) => {
      qc.setQueryData(['me'], data);
      toast.success('Profile saved');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const sessions = useQuery({ queryKey: ['sessions'], queryFn: () => api<Session[]>('/auth/sessions/') });
  const site = useQuery({ queryKey: ['site'], queryFn: () => api<SiteSettings>('/site/') });
  const waOnly = site.data?.whatsapp_updates_required ?? false;
  const waOn = (site.data?.notification_channels ?? []).includes('whatsapp');
  const revoke = async (id?: number) => {
    try {
      await api(id ? `/auth/sessions/${id}/revoke/` : '/auth/sessions/revoke-all/', { method: 'POST' });
      if (!id) window.location.href = '/login';
      else void sessions.refetch();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <form
      className="space-y-12"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <AccountSection title="Details" description={`Used on your orders and confirmation emails. ${me.data?.phone ? "Your mobile number is your login and can't be changed here." : "Changing the email here doesn't change the Google account you sign in with."}`}>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Name" htmlFor="p-name">
            <Input id="p-name" value={form.full_name} maxLength={120} autoComplete="name" onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          </Field>
          <Field label="Email" htmlFor="p-email">
            <Input id="p-email" type="email" value={form.email} autoComplete="email" onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </Field>
        </div>
      </AccountSection>

      <AccountSection
        title="Notifications"
        description={waOnly ? `Order updates are sent on WhatsApp to ${me.data?.phone ?? 'the mobile number on your order'}.` : 'Order confirmations and updates are always emailed.'}
      >
        <div className="space-y-1">
          {!waOnly && waOn && (
            <Checkbox id="p-wa" checked={form.whatsapp_opt_in} onChange={(v) => setForm({ ...form, whatsapp_opt_in: v })}>
              Also send order updates on WhatsApp
            </Checkbox>
          )}
          <Checkbox id="p-mk" checked={form.marketing_opt_in} onChange={(v) => setForm({ ...form, marketing_opt_in: v })}>
            Email me about new templates and offers
          </Checkbox>
        </div>
        <Button type="submit" loading={save.isPending} className="mt-6">
          Save changes
        </Button>
      </AccountSection>

      <AccountSection
        title="Signed-in devices"
        description="Sign out anywhere you no longer use."
        action={
          <button type="button" className={cn(textAction, 'text-muted-foreground hover:text-foreground')} onClick={() => revoke()}>
            Sign out everywhere
          </button>
        }
      >
        <ul className="border-b border-border">
          {sessions.data?.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-4 border-t border-border py-4">
              <span className="min-w-0">
                <span className="flex items-center gap-2 text-sm font-medium">
                  <span className="truncate" title={s.user_agent}>
                    {deviceLabel(s.user_agent)}
                  </span>
                  {s.current && <span className="shrink-0 text-[13px] font-semibold text-success">This device</span>}
                </span>
                <span className="text-xs text-muted-foreground">Last active {formatDateTime(s.last_seen_at)}</span>
              </span>
              {!s.current && (
                <button type="button" className={cn(textAction, 'shrink-0 text-muted-foreground hover:text-destructive')} onClick={() => revoke(s.id)}>
                  Sign out
                </button>
              )}
            </li>
          ))}
        </ul>
      </AccountSection>
    </form>
  );
}
