import { Skeleton } from '@/components/ui/misc';

/** Shown instantly while the next storefront page loads: header and footer stay, content is a light skeleton. */
export default function StoreLoading() {
  return (
    <div className="container py-6 md:py-8" role="status" aria-label="Loading">
      <Skeleton className="h-4 w-48" />
      <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:gap-14">
        <Skeleton className="aspect-[5/4] w-full rounded-[24px]" />
        <div className="space-y-4">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-12 w-4/5" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="mt-6 h-14 w-full rounded-full" />
        </div>
      </div>
    </div>
  );
}
