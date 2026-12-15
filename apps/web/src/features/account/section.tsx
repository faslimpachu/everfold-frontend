import { cn } from '@/lib/utils';

/** Account-area section: small-caps heading on a hairline, optional note and action on the right. */
export function AccountSection({ title, description, action, children, className }: { title: string; description?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('', className)}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl md:text-3xl">{title}</h2>
          {description && <p className="mt-1 max-w-lg text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Quiet empty state for account lists: headline, one line, one action. */
export function AccountEmpty({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="rounded-[12px] bg-secondary px-6 py-14 text-center">
      <p className="font-display text-3xl">{title}</p>
      <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">{body}</p>
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </div>
  );
}

export const textAction = 'inline-flex min-h-10 items-center gap-1.5 text-[13px] font-semibold underline-offset-4 hover:underline disabled:opacity-50';
