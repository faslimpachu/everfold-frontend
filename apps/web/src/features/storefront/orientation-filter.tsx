import Link from 'next/link';
import { cn } from '@/lib/utils';

export type Orientation = 'portrait' | 'landscape';

export const parseOrientation = (v: string | undefined): Orientation | undefined => (v === 'portrait' || v === 'landscape' ? v : undefined);

const OPTIONS: { key: 'all' | Orientation; short: string; label: string }[] = [
  { key: 'all', short: 'All', label: 'All formats' },
  { key: 'portrait', short: 'Portrait', label: 'A5 Portrait' },
  { key: 'landscape', short: 'Landscape', label: 'A5 Landscape' },
];

/** Tiny true-proportion page glyph (148 × 210 or 210 × 148). */
function PageGlyph({ orientation }: { orientation: 'all' | Orientation }) {
  if (orientation === 'all') {
    return (
      <span aria-hidden className="relative inline-block h-3.5 w-4">
        <span className="absolute left-0 top-0 h-3.5 w-2.5 rounded-[1.5px] border border-current" />
        <span className="absolute bottom-0 right-0 h-2.5 w-3.5 rounded-[1.5px] border border-current bg-inherit" />
      </span>
    );
  }
  return <span aria-hidden className={cn('inline-block rounded-[1.5px] border border-current', orientation === 'portrait' ? 'h-3.5 w-[10px]' : 'h-[10px] w-3.5')} />;
}

/**
 * All / Portrait / Landscape switch for listings. Links keep every other query parameter,
 * so it combines with collection and gift filters.
 */
export function OrientationFilter({ basePath, params, active }: { basePath: string; params?: Record<string, string | undefined>; active?: Orientation }) {
  const href = (key: 'all' | Orientation) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params ?? {})) if (v && k !== 'orientation') q.set(k, v);
    if (key !== 'all') q.set('orientation', key);
    const s = q.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  const current = active ?? 'all';
  return (
    <nav aria-label="Calendar orientation" className="flex items-center gap-3 pt-5">
      <span className="hidden text-[13px] text-muted-foreground sm:inline">Orientation</span>
      <ul className="inline-flex rounded-full bg-secondary p-1">
        {OPTIONS.map((o) => (
          <li key={o.key}>
            <Link
              href={href(o.key)}
              scroll={false}
              aria-current={o.key === current ? 'page' : undefined}
              data-testid={`orientation-${o.key}`}
              className={cn(
                'inline-flex h-9 min-w-[44px] items-center gap-2 rounded-full px-3 text-[13.5px] transition-colors sm:px-3.5',
                o.key === current ? 'bg-background text-foreground shadow-sm' : 'text-foreground/65 hover:text-foreground',
              )}
            >
              <PageGlyph orientation={o.key} />
              <span className="sm:hidden">{o.short}</span>
              <span className="hidden sm:inline">{o.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
