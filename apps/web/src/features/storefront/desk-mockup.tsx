'use client';

import { useRef } from 'react';
import { FORMATS } from '@cal/design-core/formats';
import { cn } from '@/lib/utils';
import type { TemplateSummary } from '@/types/api';
import { FlipStack, pageLabel, TemplatePreview, useFlipPlayer, type FlipOptions } from './template-card';

export type PreviewTemplate = Pick<TemplateSummary, 'slug' | 'name' | 'format_code' | 'preview_image_url'> & { orientation?: 'portrait' | 'landscape' };

/** Portrait pages are drawn narrower so the whole calendar, binding to easel, fits the same frame as a landscape one. */
export function isPortraitTemplate(t: PreviewTemplate) {
  return (t.orientation ?? FORMATS[t.format_code]?.orientation) === 'portrait';
}

/**
 * A desk calendar drawn around a live render of the real template page: wire-o binding on top,
 * the printed page, and a kraft easel underneath. No stock imagery: the artwork is the template itself.
 */
export function DeskMockup({
  template,
  pageIndex = 1,
  className,
  stand = 'kraft',
  page,
}: {
  template: PreviewTemplate;
  pageIndex?: number;
  className?: string;
  stand?: 'kraft' | 'wood';
  /** Replaces the single printed page (e.g. a flipbook of every page). */
  page?: React.ReactNode;
}) {
  const portrait = isPortraitTemplate(template);
  return (
    <div className={cn('relative mx-auto', portrait ? 'w-[54%]' : 'w-[82%]', className)}>
      {/* wire-o binding */}
      <div aria-hidden className="relative z-20 mx-[6%] flex h-[clamp(6px,1.6vw,12px)] justify-between">
        {Array.from({ length: portrait ? 12 : 18 }, (_, i) => (
          <span key={i} className="h-full w-[1.4%] min-w-[2px] rounded-full bg-gradient-to-b from-[#5b5b5b] via-[#d9d9d9] to-[#3a3a3a]" />
        ))}
      </div>
      <div className="relative z-10 -mt-[0.6%] bg-white p-[2.5%] shadow-[0_34px_50px_-28px_rgb(12_12_12/0.55),0_2px_6px_rgb(12_12_12/0.08)]">
        {page ?? <TemplatePreview template={template as TemplateSummary} pageIndex={pageIndex} className="rounded-none" />}
      </div>
      {/* easel */}
      <div
        aria-hidden
        className={cn(
          'relative mx-[-5%] h-[clamp(14px,4.5vw,34px)] [clip-path:polygon(5%_0,95%_0,100%_100%,0_100%)]',
          stand === 'wood' ? 'bg-gradient-to-b from-[#8a5a36] to-[#6d4428]' : 'bg-gradient-to-b from-[#c9a97e] to-[#b48f62]',
        )}
      />
      <div aria-hidden className="mx-[-2%] h-3 rounded-[50%] bg-ink/15 blur-md" />
    </div>
  );
}

/**
 * A desk calendar that turns through every page (cover and twelve months). By default it turns by itself
 * while on screen and quickens on hover; `mode="hover"` keeps it still until hovered (for grids).
 * `indicator` adds the month name, page count and a segmented progress bar under the stand.
 */
export function DeskFlipbook({
  template,
  className,
  stand = 'kraft',
  indicator = true,
  mode = 'auto',
  startPage = 0,
  interval = 2700,
  hoverInterval = 1100,
  delay,
  priority = false,
  sizes,
}: FlipOptions & { template: PreviewTemplate; className?: string; stand?: 'kraft' | 'wood'; indicator?: boolean; priority?: boolean; sizes?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const player = useFlipPlayer(ref, template.slug, { mode, startPage, interval, hoverInterval, delay, hasPreviewImage: Boolean(template.preview_image_url) });
  const { index, count, playing, pace } = player;
  return (
    <div ref={ref} className={className} data-testid="desk-flipbook" data-page={index} data-playing={playing || undefined}>
      <DeskMockup template={template} stand={stand} className="w-full" page={<FlipStack template={template} player={player} priority={priority} sizes={sizes} />} />
      {indicator && (
        <div className="mx-auto mt-4 w-[min(260px,86%)]" aria-hidden>
          <div className="flex items-baseline justify-between text-[12px] font-medium">
            <span key={index} className="animate-[flip-label-in_400ms_ease-out] tracking-[-0.01em] text-foreground">
              {pageLabel(index)}
            </span>
            <span className="tabular-nums text-muted-foreground">
              {String(index + 1).padStart(2, '0')} <span className="text-foreground/30">/</span> {String(count).padStart(2, '0')}
            </span>
          </div>
          <div className="mt-2 flex gap-[3px]">
            {Array.from({ length: count }, (_, i) => (
              <span key={i} className="relative h-[3px] flex-1 overflow-hidden rounded-full bg-foreground/[0.12]">
                {i < index && <span className="absolute inset-0 bg-foreground/80" />}
                {i === index && (
                  <span
                    key={`${index}-${playing}-${pace}`}
                    className="absolute inset-0 origin-left bg-foreground"
                    style={playing ? { animation: `flip-progress ${pace}ms linear forwards` } : undefined}
                  />
                )}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
