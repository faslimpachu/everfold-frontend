import { cn } from '@/lib/utils';

const STEPS = ['Cart', 'Details', 'Payment'] as const;

/** Three-step progress for cart → checkout → payment as a pill segmented control. */
export function CheckoutSteps({ current }: { current: 0 | 1 | 2 }) {
  return (
    <ol className="flex w-fit items-center gap-1 rounded-full bg-secondary p-1 text-[13px] font-semibold" aria-label="Checkout progress">
      {STEPS.map((label, i) => (
        <li key={label} className="flex items-center" aria-current={i === current ? 'step' : undefined}>
          <span
            className={cn(
              'flex h-9 items-center gap-2 rounded-full px-3.5',
              i === current ? 'bg-primary text-primary-foreground' : i < current ? 'text-foreground' : 'text-muted-foreground',
            )}
          >
            <span className={cn('grid size-5 place-items-center rounded-full text-[11px] tabular-nums', i === current ? 'bg-white/20' : i < current ? 'bg-success text-white' : 'bg-background')}>
              {i < current ? '✓' : i + 1}
            </span>
            {label}
          </span>
        </li>
      ))}
    </ol>
  );
}
