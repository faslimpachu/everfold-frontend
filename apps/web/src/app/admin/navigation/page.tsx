'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/form-controls';
import { Card, Skeleton } from '@/components/ui/misc';
import { PageHeader } from '@/features/admin/shell';
import { api, errorMessage } from '@/lib/api';
import { DEFAULT_FOOTER_COLUMNS, DEFAULT_NAVIGATION, isSafeHref } from '@/lib/navigation';
import type { FooterColumn, NavLink } from '@/types/api';

type Settings = { navigation: NavLink[]; footer_columns: FooterColumn[]; header_cta_label: string; header_cta_href: string };

const move = <T,>(list: T[], from: number, to: number) => {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
};

function LinkRows({ links, onChange, label, allowDisable = true }: { links: NavLink[]; onChange: (l: NavLink[]) => void; label: string; allowDisable?: boolean }) {
  const set = (i: number, patch: Partial<NavLink>) => onChange(links.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  return (
    <div className="space-y-2">
      <ul className="space-y-2" aria-label={label}>
        {links.map((l, i) => {
          const bad = Boolean(l.href) && !isSafeHref(l.href);
          return (
            <li key={i} className="grid grid-cols-[1fr_1.4fr_auto] items-start gap-2 rounded-md border border-border bg-card p-2 sm:grid-cols-[1fr_1.4fr_auto_auto]">
              <Input value={l.label} onChange={(e) => set(i, { label: e.target.value })} placeholder="Label" aria-label={`${label} ${i + 1} label`} maxLength={40} />
              <div>
                <Input value={l.href} onChange={(e) => set(i, { href: e.target.value.trim() })} placeholder="/products or https://…" aria-label={`${label} ${i + 1} link`} aria-invalid={bad} />
                {bad && <p className="mt-1 text-xs text-destructive">Use a site path like /templates or a full https:// address. Admin and system routes are not allowed.</p>}
              </div>
              {allowDisable && (
                <label className="hidden min-h-11 items-center gap-2 px-1 text-sm sm:flex">
                  <input type="checkbox" className="size-4" checked={l.enabled !== false} onChange={(e) => set(i, { enabled: e.target.checked })} /> Show
                </label>
              )}
              <div className="flex">
                <Button type="button" size="icon-sm" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => onChange(move(links, i, i - 1))}>
                  <ArrowUp />
                </Button>
                <Button type="button" size="icon-sm" variant="ghost" aria-label="Move down" disabled={i === links.length - 1} onClick={() => onChange(move(links, i, i + 1))}>
                  <ArrowDown />
                </Button>
                <Button type="button" size="icon-sm" variant="ghost" aria-label="Remove link" onClick={() => window.confirm(`Remove "${l.label || 'this link'}"?`) && onChange(links.filter((_, j) => j !== i))}>
                  <Trash2 />
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...links, { label: '', href: '/', enabled: true }])} disabled={links.length >= 12}>
        <Plus /> Add link
      </Button>
    </div>
  );
}

export default function NavigationAdmin() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin-site-settings'], queryFn: () => api<Settings>('/admin/site-settings/') });
  const [nav, setNav] = useState<NavLink[]>([]);
  const [cols, setCols] = useState<FooterColumn[]>([]);
  const [cta, setCta] = useState({ label: '', href: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!q.data) return;
    setNav(q.data.navigation?.length ? q.data.navigation : DEFAULT_NAVIGATION);
    setCols(q.data.footer_columns?.length ? q.data.footer_columns : DEFAULT_FOOTER_COLUMNS);
    setCta({ label: q.data.header_cta_label || 'Create Your Calendar', href: q.data.header_cta_href || '/create' });
  }, [q.data]);

  const invalid =
    nav.some((l) => !l.label.trim() || !isSafeHref(l.href)) ||
    cols.some((c) => !c.title.trim() || c.links.some((l) => !l.label.trim() || !isSafeHref(l.href))) ||
    !cta.label.trim() ||
    !isSafeHref(cta.href);

  const save = async () => {
    setSaving(true);
    try {
      await api('/admin/site-settings/', { method: 'PUT', body: { navigation: nav, footer_columns: cols, header_cta_label: cta.label.trim(), header_cta_href: cta.href } });
      toast.success('Navigation saved: the storefront updates within seconds');
      void qc.invalidateQueries({ queryKey: ['admin-site-settings'] });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (!q.data) return <Skeleton className="h-96" />;
  return (
    <div className="space-y-5">
      <PageHeader
        title="Navigation"
        description="The storefront header menu, its main button and the footer link columns. Changes go live on save."
        actions={
          <>
            <Button asChild variant="outline">
              <a href="/" target="_blank" rel="noopener noreferrer">
                View store <ExternalLink />
              </a>
            </Button>
            <Button onClick={save} loading={saving} disabled={invalid} data-testid="nav-save">
              Save navigation
            </Button>
          </>
        }
      />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="space-y-4 p-5">
          <div>
            <h2 className="font-sans text-base font-semibold">Header menu</h2>
            <p className="text-sm text-muted-foreground">Up to 12 links. Untick “Show” to hide one without deleting it.</p>
          </div>
          <LinkRows links={nav} onChange={setNav} label="Header link" />
          <div className="border-t border-border pt-4">
            <h3 className="mb-2 text-sm font-semibold">Header button</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              <Input value={cta.label} onChange={(e) => setCta({ ...cta, label: e.target.value })} aria-label="Header button label" maxLength={40} />
              <Input value={cta.href} onChange={(e) => setCta({ ...cta, href: e.target.value.trim() })} aria-label="Header button link" aria-invalid={!isSafeHref(cta.href)} />
            </div>
          </div>
        </Card>
        <Card className="space-y-5 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-sans text-base font-semibold">Footer columns</h2>
              <p className="text-sm text-muted-foreground">Up to 5 columns of links.</p>
            </div>
            <Button type="button" size="sm" variant="outline" disabled={cols.length >= 5} onClick={() => setCols([...cols, { title: 'New column', links: [] }])}>
              <Plus /> Column
            </Button>
          </div>
          {cols.map((c, i) => (
            <div key={i} className="space-y-2 rounded-md border border-border p-3">
              <div className="flex gap-2">
                <Input value={c.title} onChange={(e) => setCols(cols.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} aria-label={`Footer column ${i + 1} title`} maxLength={40} />
                <Button type="button" size="icon" variant="ghost" aria-label="Remove column" onClick={() => window.confirm(`Remove the "${c.title}" column and its links?`) && setCols(cols.filter((_, j) => j !== i))}>
                  <Trash2 />
                </Button>
              </div>
              <LinkRows links={c.links} onChange={(links) => setCols(cols.map((x, j) => (j === i ? { ...x, links } : x)))} label={`${c.title} link`} allowDisable={false} />
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
