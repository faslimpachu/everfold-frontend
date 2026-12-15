'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ErrorState, Skeleton } from '@/components/ui/misc';
import { AccountEmpty, AccountSection, textAction } from '@/features/account/section';
import { api, errorMessage } from '@/lib/api';
import { cn, formatDateTime } from '@/lib/utils';
import type { DesignDetail, DesignSummary } from '@/types/api';

export default function DesignsPage() {
  const router = useRouter();
  const designs = useQuery({ queryKey: ['designs'], queryFn: () => api<{ results: DesignSummary[] }>('/designs/') });
  if (designs.isLoading) return <Skeleton className="h-40" />;
  if (designs.isError) return <ErrorState message={errorMessage(designs.error)} onRetry={() => designs.refetch()} />;
  const list = designs.data?.results ?? [];

  const duplicate = async (d: DesignSummary) => {
    try {
      const copy = await api<DesignDetail>(`/designs/${d.id}/duplicate/`, { method: 'POST' });
      router.push(`/studio/${copy.id}`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };
  const remove = async (d: DesignSummary) => {
    if (!window.confirm(`Delete “${d.title}”? Orders already placed are not affected.`)) return;
    try {
      await api(`/designs/${d.id}/`, { method: 'DELETE' });
      void designs.refetch();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <AccountSection
      title="Designs"
      description="Saved automatically as you edit. Duplicate one to make a version for someone else."
      action={
        list.length > 0 ? (
          <Link href="/create" className={textAction}>
            New design
          </Link>
        ) : undefined
      }
    >
      {list.length === 0 ? (
        <AccountEmpty
          title="No saved designs"
          body="Start a calendar and it is saved here as you work, even before you order."
          action={
            <Button asChild>
              <Link href="/create">Start a design</Link>
            </Button>
          }
        />
      ) : (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6 xl:grid-cols-3">
          {list.map((d) => (
            <li key={d.id}>
              <Link href={`/studio/${d.id}`} className="rounded-[10px] group block bg-secondary px-[14%] py-[12%] transition-colors duration-500 hover:bg-champagne/50" aria-label={`Edit ${d.title}`}>
                {d.thumbnail_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={d.thumbnail_url} alt="" className="mx-auto w-full shadow-[0_10px_24px_-14px_rgba(42,33,27,0.45)] transition-transform duration-500 group-hover:-translate-y-1" />
                ) : (
                  <div className="grid aspect-[3/4] place-items-center bg-background font-display text-2xl text-muted-foreground">2027</div>
                )}
              </Link>
              <div className="mt-3 space-y-1">
                <p className="text-[13px] font-medium text-muted-foreground">
                  {d.product_name}
                  {d.variant_name && ` · ${d.variant_name}`}
                </p>
                <p className="break-words font-display text-xl leading-tight">{d.title}</p>
                <p className="text-xs text-muted-foreground">
                  <span className={cn('capitalize', d.status === 'ordered' && 'text-success')}>{d.status.replace('_', ' ')}</span> · edited {formatDateTime(d.updated_at)}
                </p>
                <div className="flex flex-wrap gap-x-4 pt-1">
                  <Link href={`/studio/${d.id}`} className={textAction}>
                    Edit
                  </Link>
                  <button type="button" className={cn(textAction, 'text-muted-foreground hover:text-foreground')} onClick={() => duplicate(d)}>
                    Duplicate
                  </button>
                  <button type="button" className={cn(textAction, 'text-muted-foreground hover:text-destructive')} onClick={() => remove(d)} aria-label={`Delete ${d.title}`}>
                    Delete
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </AccountSection>
  );
}
