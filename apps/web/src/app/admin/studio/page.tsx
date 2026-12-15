'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/form-controls';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { PageHeader } from '@/features/admin/shell';
import { api, errorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';
import type { DesignSummary } from '@/types/api';

export default function StudioHome() {
  const [q, setQ] = useState('');
  const list = useQuery({ queryKey: ['studio-designs', q], queryFn: () => api<{ results: DesignSummary[] }>(`/admin/studio/designs/?q=${encodeURIComponent(q)}`) });
  return (
    <div>
      <PageHeader
        title="Creative Design Studio"
        description="Calendars, posters, invitations, cards and any custom artwork. Publish designs as versioned templates."
        actions={
          <Button asChild variant="accent">
            <Link href="/admin/studio/new" data-testid="new-design">
              <Plus /> New design
            </Link>
          </Button>
        }
      />
      <div className="relative mb-5 max-w-sm">
        <Search className="absolute left-3 top-3.5 size-4 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search designs" className="pl-9" aria-label="Search designs" />
      </div>
      {list.isLoading ? (
        <Skeleton className="h-48" />
      ) : !list.data?.results.length ? (
        <EmptyState title="No designs yet" body="Start with a blank canvas, a calendar layout, a template or an imported file." action={<Button asChild><Link href="/admin/studio/new">New design</Link></Button>} />
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.data.results.map((d) => (
            <li key={d.id} className="group min-w-0 rounded-md border border-border bg-card">
              <Link href={`/design-studio/${d.id}`} className="block">
                <div className="grid aspect-[4/3] place-items-center border-b border-border bg-secondary">
                  {d.thumbnail_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={d.thumbnail_url} alt="" className="max-h-full" />
                  ) : (
                    <span className="font-display text-3xl capitalize text-muted-foreground">{d.category}</span>
                  )}
                </div>
                <div className="p-3">
                  <p className="truncate font-medium">{d.title}</p>
                  <p className="text-xs capitalize text-muted-foreground">
                    {d.category}
                    {d.variant_name ? ` · ${d.variant_name}` : ''} · edited {formatDateTime(d.updated_at)}
                  </p>
                </div>
              </Link>
              <div className="flex gap-1 border-t border-border px-2 py-1.5">
                <Button asChild size="sm" variant="ghost">
                  <Link href={`/design-studio/${d.id}`}>Open</Link>
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    if (!window.confirm('Delete this design? Published templates are not affected.')) return;
                    try {
                      await api(`/admin/studio/designs/${d.id}/delete/`, { method: 'POST' });
                      void list.refetch();
                    } catch (err) {
                      toast.error(errorMessage(err));
                    }
                  }}
                >
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
