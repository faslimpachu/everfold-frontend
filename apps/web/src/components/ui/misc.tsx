import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import * as React from 'react';
import { cn } from '@/lib/utils';

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-[20px] border border-border bg-card', className)} {...props} />;
}

const badgeVariants = cva('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] font-medium capitalize', {
  variants: {
    variant: {
      default: 'bg-muted text-foreground',
      accent: 'bg-accent/10 text-accent',
      highlight: 'bg-highlight text-foreground',
      dark: 'bg-primary text-primary-foreground',
      success: 'bg-success/10 text-success',
      warning: 'bg-warning/15 text-warning',
      destructive: 'bg-destructive/10 text-destructive',
      outline: 'border border-border bg-background',
    },
  },
  defaultVariants: { variant: 'default' },
});

export function Badge({ className, variant, ...props }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('animate-pulse rounded-xl bg-muted', className)} {...props} />;
}

export function Spinner({ className, label = 'Loading' }: { className?: string; label?: string }) {
  return (
    <span role="status" className={cn('inline-flex items-center gap-2 text-sm text-muted-foreground', className)}>
      <Loader2 className="size-4 animate-spin" aria-hidden />
      <span>{label}…</span>
    </span>
  );
}

export function EmptyState({ icon, title, body, action }: { icon?: React.ReactNode; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[20px] bg-secondary px-6 py-14 text-center">
      {icon && <div className="grid size-14 place-items-center rounded-full bg-card text-foreground [&_svg]:size-6">{icon}</div>}
      <h3 className="font-sans text-base font-semibold">{title}</h3>
      {body && <p className="max-w-sm text-sm text-muted-foreground">{body}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl border border-destructive/15 bg-destructive/5 px-6 py-10 text-center">
      <p className="text-sm text-destructive">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="min-h-11 rounded-full border border-border bg-card px-5 text-sm font-medium">
          Try again
        </button>
      )}
    </div>
  );
}

export function Separator({ className }: { className?: string }) {
  return <hr className={cn('border-border', className)} />;
}
