'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Star } from 'lucide-react';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useHasInteracted, useInView, useReducedMotion } from '@/hooks/use-in-view';
import { FORMATS } from '@cal/design-core/formats';
import dynamic from 'next/dynamic';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { TemplateDetail, TemplateSummary } from '@/types/api';

// The live renderer (layout engine + font metrics) is large and only draws after a client fetch, so it
// loads on demand instead of shipping with every store page. Until then the same skeleton shows.
const TemplateThumb = dynamic(() => import('@/features/calendar-editor/components/design-panels').then((m) => m.TemplateThumb), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse rounded bg-muted" />,
});

/** Height ÷ width for every known format (from the shared format table, so A5 codes stay exact). */
export const FORMAT_ASPECT: Record<string, number> = Object.fromEntries(Object.entries(FORMATS).map(([code, f]) => [code, f.heightMm / f.widthMm]));

/**
 * Template preview: the admin-uploaded preview image when there is one (fast, optimised),
 * otherwise the live render of January (each template's own composition).
 */
export function TemplatePreview({ template, className, pageIndex = 1, priority = false, sizes }: { template: TemplateSummary; className?: string; pageIndex?: number; priority?: boolean; sizes?: string }) {
  const aspect = FORMAT_ASPECT[template.format_code] ?? 1.414;
  // Live renders need the layout engine and each template's document: start them on the visitor's first
  // scroll, touch, mouse move or key press, so a page full of designs doesn't block the main thread on load.
  const engaged = useHasInteracted();
  if (template.preview_image_url && pageIndex === 1) {
    return (
      <div className={cn('relative w-full overflow-hidden rounded-[3px] bg-card', className)} style={{ aspectRatio: `1 / ${aspect}` }}>
        <Image src={template.preview_image_url} alt={`${template.name} template preview`} fill priority={priority} fetchPriority={priority ? 'high' : undefined} sizes={sizes ?? '(min-width: 1024px) 22vw, (min-width: 640px) 33vw, 50vw'} className="object-cover" />
      </div>
    );
  }
  return (
    <div className={cn('w-full overflow-hidden rounded-[3px]', className)} style={{ aspectRatio: `1 / ${aspect}` }}>
      {engaged ? <TemplateThumb slug={template.slug} aspect={aspect} pageIndex={pageIndex} /> : <div className="h-full w-full rounded bg-muted" role="img" aria-label={`${template.name} template preview`} />}
    </div>
  );
}

/* ───────────────────────── Page flip: every design turns through all its pages ───────────────────────── */

type FlipTemplate = Pick<TemplateSummary, 'slug' | 'name' | 'format_code' | 'preview_image_url'>;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function pageLabel(index: number) {
  return index === 0 ? 'Cover' : (MONTHS[index - 1] ?? `Page ${index + 1}`);
}

export type FlipOptions = {
  /** auto: turns on its own while on screen (feature spots). hover: still until hovered (cards in grids). */
  mode?: 'auto' | 'hover';
  /** Page shown at rest (1 = January, the page the design is known by). */
  startPage?: number;
  /** ms per page when turning on its own, and while hovered. */
  interval?: number;
  hoverInterval?: number;
  /** Extra wait before the first turn, so neighbouring calendars do not turn in step. */
  delay?: number;
};

export type FlipPlayer = {
  index: number;
  prev: number | null;
  count: number;
  playing: boolean;
  hovering: boolean;
  /** Current page time (ms), for the progress fill. */
  pace: number;
  animate: boolean;
  mounted: Set<number>;
};

const TURN_MS = 760;

/**
 * The timing behind a page-turning preview. Hover is read from the nearest link (the whole card), so the
 * name and price count too. On touch screens "hover" cards turn while they sit in the middle of the screen.
 * Pages are drawn only near the viewport, and dropped again when the preview is scrolled far away.
 */
export function useFlipPlayer(ref: RefObject<HTMLElement | null>, slug: string, { mode = 'hover', startPage = 1, interval = 2800, hoverInterval = 1150, delay = 0, hasPreviewImage = false }: FlipOptions & { hasPreviewImage?: boolean } = {}): FlipPlayer {
  const reduce = useReducedMotion();
  // Turning pages needs the template document and the live renderer: wait for the visitor's first scroll,
  // touch, mouse move or key press so neither competes with the page load (observers start then too).
  const engaged = useHasInteracted();
  const visible = useInView(ref, { margin: '-12% 0px -12% 0px', enabled: engaged });
  const centred = useInView(ref, { margin: '-32% 0px -32% 0px', enabled: engaged });
  const near = useInView(ref, { margin: '400px 0px 400px 0px', enabled: engaged });
  const detail = useQuery({ queryKey: ['template', slug], queryFn: () => api<TemplateDetail>(`/templates/${slug}/`), staleTime: 10 * 60_000, enabled: near && engaged });
  const count = Math.max(detail.data?.document.pages.length ?? 13, 1);
  const rest = Math.min(startPage, count - 1);

  const [hovering, setHovering] = useState(false);
  const [touch, setTouch] = useState(false);
  // Other pages exist only as live renders; January has an optimised image. Load on that, so the first paint
  // never waits for the renderer, and turn to the chosen page once the visitor engages.
  const initial = hasPreviewImage ? 1 : rest;
  const [state, setState] = useState<{ index: number; prev: number | null }>({ index: initial, prev: null });
  const [mounted, setMounted] = useState<Set<number>>(() => new Set([initial]));
  const started = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia('(hover: none)');
    setTouch(mq.matches);
    const on = () => setTouch(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  useEffect(() => {
    const el = ref.current;
    const scope = (el?.closest('a, [data-flip-scope]') as HTMLElement | null) ?? el;
    if (!scope) return;
    const enter = (e: PointerEvent) => e.pointerType === 'mouse' && setHovering(true);
    const leave = () => setHovering(false);
    scope.addEventListener('pointerenter', enter);
    scope.addEventListener('pointerleave', leave);
    return () => {
      scope.removeEventListener('pointerenter', enter);
      scope.removeEventListener('pointerleave', leave);
    };
  }, [ref]);

  const playing = count > 1 && engaged && (hovering || (!reduce && (mode === 'auto' ? visible : touch && centred)));
  const pace = hovering ? hoverInterval : interval;

  useEffect(() => {
    if (!playing) {
      // A card goes back to its own page once the pointer leaves (a soft cross-fade, no turn).
      if (mode === 'hover') setState((s) => (s.index === rest ? s : { index: rest, prev: null }));
      return;
    }
    let t: number;
    const step = () => {
      if (!document.hidden) setState((s) => ({ index: (s.index + 1) % count, prev: s.index }));
      t = window.setTimeout(step, pace);
    };
    // hover answers at once; the first automatic turn waits a full page (plus any stagger)
    const first = hovering ? 380 : pace + (started.current ? 0 : delay);
    started.current = true;
    t = window.setTimeout(step, first);
    return () => window.clearTimeout(t);
  }, [playing, hovering, pace, count, delay, mode, rest]);

  // Draw the page on show and the next one ahead; far off screen, keep only the page on show.
  useEffect(() => {
    if (!near) {
      setMounted((m) => (m.size === 1 && m.has(state.index) ? m : new Set([state.index])));
      return;
    }
    const next = (state.index + 1) % count;
    const ahead = playing || hovering ? [state.index, next] : [state.index];
    setMounted((m) => (ahead.every((i) => m.has(i)) ? m : new Set([...m, ...ahead])));
  }, [near, state.index, count, playing, hovering]);

  return { ...state, count, playing, hovering, pace, animate: !reduce, mounted };
}

/**
 * The stack of pages: the page on show, and the one leaving, which lifts up over the binding while a
 * soft shadow clears off the page beneath it. Page 0's box sets the height so the frame never jumps.
 */
export function FlipStack({ template, player, className, priority = false, sizes }: { template: FlipTemplate; player: FlipPlayer; className?: string; priority?: boolean; sizes?: string }) {
  const { index, prev, count, animate, mounted } = player;
  const aspect = FORMAT_ASPECT[template.format_code] ?? 1.414;
  return (
    <div className={cn('relative [perspective:1800px]', className)} style={{ aspectRatio: `1 / ${aspect}` }}>
      {Array.from({ length: count }, (_, i) => {
        const current = i === index;
        const leaving = animate && prev !== null && i === prev && prev !== index;
        // Only layers that hold a drawn page exist (cards in long grids would otherwise carry 13 empty layers each).
        if (!current && !leaving && !mounted.has(i)) return null;
        return (
          <div
            key={i}
            aria-hidden={!current}
            className={cn(
              'absolute inset-0 bg-white [backface-visibility:hidden] [transform-origin:50%_0]',
              current ? 'z-20 opacity-100' : leaving ? 'z-30' : 'z-10 opacity-0',
              !leaving && (prev === null || !animate) && 'transition-opacity duration-500 ease-out',
            )}
            style={leaving ? { animation: `page-turn ${TURN_MS}ms cubic-bezier(0.55,0.06,0.25,1) forwards` } : undefined}
          >
            {(mounted.has(i) || current) && <TemplatePreview template={template as TemplateSummary} pageIndex={i} className="rounded-none" priority={priority && i === 1} sizes={sizes} />}
            {current && prev !== null && animate && (
              <span
                key={`shade-${prev}`}
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/25 via-black/[0.06] to-transparent"
                style={{ animation: `page-shade ${TURN_MS}ms ease-out forwards` }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Drop-in for TemplatePreview that turns through every page: on hover in grids, by itself in feature spots.
 * A small month label and a hairline progress bar appear while it turns.
 */
export function PageFlip({ template, className, label = true, ...options }: FlipOptions & { template: FlipTemplate; className?: string; label?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const player = useFlipPlayer(ref, template.slug, { ...options, hasPreviewImage: Boolean(template.preview_image_url) });
  const show = label && player.playing;
  return (
    <div ref={ref} className={cn('relative', className)} data-testid="page-flip" data-page={player.index} data-playing={player.playing || undefined}>
      <FlipStack template={template} player={player} />
      {label && (
        <div aria-hidden className={cn('pointer-events-none absolute inset-x-0 bottom-0 z-40 transition-opacity duration-300', show ? 'opacity-100' : 'opacity-0')}>
          <span className="absolute bottom-2 right-2 whitespace-nowrap rounded-full bg-foreground/85 px-2 py-[2px] text-[10px] font-medium tabular-nums tracking-[0.01em] text-white shadow-sm backdrop-blur-sm">
            {pageLabel(player.index).slice(0, 3)} <span className="text-white/60">{player.index + 1}/{player.count}</span>
          </span>
          <span className="block h-[2px] bg-black/[0.06]">
            <span className="block h-full bg-foreground/70 transition-[width] duration-500 ease-out" style={{ width: `${((player.index + 1) / player.count) * 100}%` }} />
          </span>
        </div>
      )}
    </div>
  );
}

/** The grain-gradient surfaces (globals.css), cycled so neighbouring cards never share a colour. */
export const GRAIN_SURFACES = ['bg-ember', 'bg-sun', 'bg-dusk', 'bg-flame', 'bg-peach'] as const;

/**
 * Tall strip card (marquee): the template floats on a grain gradient, with a frosted chip naming it.
 * `tone` picks the surface; dark surfaces get a dark chip.
 */
export function TemplateStripCard({ template, tone = 0 }: { template: TemplateSummary; tone?: number }) {
  const surface = GRAIN_SURFACES[tone % GRAIN_SURFACES.length]!;
  const dark = surface === 'bg-ember';
  return (
    <Link
      href={`/templates/${template.slug}`}
      className={cn('grain group relative flex h-[360px] w-[250px] shrink-0 flex-col overflow-hidden rounded-[22px] sm:h-[400px] sm:w-[280px]', surface)}
    >
      <span className={cn('m-3 inline-flex w-fit items-center gap-2 rounded-full py-1 pl-1 pr-3 text-[12.5px] backdrop-blur-md', dark ? 'bg-white/15 text-white' : 'bg-white/70 text-foreground')}>
        <span className="grid size-6 place-items-center rounded-full bg-foreground text-[10px] font-semibold text-white" aria-hidden>
          {template.name.slice(0, 1)}
        </span>
        {template.name}
      </span>
      <div className="flex flex-1 items-center justify-center px-[17%] pb-8">
        <div className="w-full rotate-[-2deg] rounded-[6px] bg-white p-[5%] shadow-float transition-transform duration-500 ease-out group-hover:rotate-0 group-hover:scale-[1.04]">
          <PageFlip template={template} />
        </div>
      </div>
    </Link>
  );
}

/** Template tile: the design on a mist plate, then name and category. */
export function TemplateCard({ template, href }: { template: TemplateSummary; href?: string }) {
  const palette = Array.from(new Set(template.palette)).slice(0, 4);
  return (
    <Link href={href ?? `/templates/${template.slug}`} className="group block">
      <div className="relative rounded-[18px] bg-foreground/[0.04] px-[14%] py-[12%] transition-colors duration-500 group-hover:bg-foreground/[0.07]">
        {template.is_featured && (
          <span className="absolute left-3 top-3 z-10 inline-flex items-center gap-1 rounded-full bg-foreground px-2.5 py-1 text-[11px] font-medium tracking-wide text-background">
            <Star className="size-3 fill-current" aria-hidden /> Editor&rsquo;s pick
          </span>
        )}
        <div className="shadow-[0_18px_36px_-20px_rgb(17_19_24/0.45)] transition-transform duration-500 ease-out group-hover:-translate-y-1.5">
          <PageFlip template={template} />
        </div>
      </div>
      <div className="flex items-start justify-between gap-3 pt-3.5">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-medium leading-tight tracking-[-0.02em]">{template.name}</p>
          <p className="mt-1 text-[13px] text-muted-foreground">{template.category.name}</p>
        </div>
        <div className="mt-1.5 flex shrink-0 -space-x-1" aria-hidden>
          {palette.map((c) => (
            <span key={c} className="size-3.5 rounded-full ring-2 ring-white" style={{ backgroundColor: c }} />
          ))}
        </div>
      </div>
    </Link>
  );
}
