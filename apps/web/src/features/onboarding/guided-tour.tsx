'use client';

import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';

/**
 * Guided tour: a soft spotlight on one part of the page at a time, with a card that explains it.
 * Always skippable (Skip, close, Esc), remembered once finished or skipped, and replayable.
 * Steps without a visible target show as a centred card (used for welcome / overview steps).
 */
export interface TourStep {
  /** CSS selector; the first visible match is highlighted. Omit for a centred card. */
  target?: string;
  eyebrow?: string;
  title: string;
  body: React.ReactNode;
  /** Extra content under the body (e.g. a roadmap). */
  content?: React.ReactNode;
}

const STORAGE = 'everfold.tour.';

export function tourSeen(key: string): boolean {
  try {
    return Boolean(window.localStorage.getItem(STORAGE + key));
  } catch {
    return true; // storage blocked: never nag
  }
}

function markSeen(key: string, how: 'done' | 'skipped') {
  try {
    window.localStorage.setItem(STORAGE + key, how);
  } catch {
    /* ignore */
  }
}

/** Open state for a tour: starts automatically once (when `ready`), and can be replayed with start(). */
export function useTour(key: string, ready: boolean) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!ready || tourSeen(key)) return;
    const t = window.setTimeout(() => setOpen(true), 450); // let the page settle first
    return () => window.clearTimeout(t);
  }, [key, ready]);
  return { open, start: () => setOpen(true), close: () => setOpen(false) };
}

type Rect = { top: number; left: number; width: number; height: number };
const PAD = 8;

function findTarget(selector?: string): HTMLElement | null {
  if (!selector) return null;
  for (const el of Array.from(document.querySelectorAll<HTMLElement>(selector))) {
    const r = el.getBoundingClientRect();
    const style = window.getComputedStyle(el);
    if (r.width > 0 && r.height > 0 && style.visibility !== 'hidden' && style.display !== 'none') return el;
  }
  return null;
}

export function GuidedTour({ tourKey, steps, open, onClose }: { tourKey: string; steps: TourStep[]; open: boolean; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [viewport, setViewport] = useState({ w: 0, h: 0 });
  const [cardH, setCardH] = useState(0);
  const cardRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const step = steps[index];
  const last = index === steps.length - 1;

  const finish = useCallback(
    (how: 'done' | 'skipped') => {
      markSeen(tourKey, how);
      onClose();
      setIndex(0);
    },
    [onClose, tourKey],
  );

  useEffect(() => {
    if (open) setIndex(0);
  }, [open]);

  // Track the highlighted element (it can move: scrolling, sheets, resizes).
  useLayoutEffect(() => {
    if (!open) return;
    let frame = 0;
    const el = findTarget(step?.target);
    el?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: 'smooth',
    });
    const tick = () => {
      const target = findTarget(step?.target);
      const r = target?.getBoundingClientRect();
      setRect((prev) => {
        if (!r) return prev === null ? prev : null;
        const next = {
          top: r.top - PAD,
          left: r.left - PAD,
          width: r.width + PAD * 2,
          height: r.height + PAD * 2,
        };
        return prev &&
          Math.abs(prev.top - next.top) < 0.5 &&
          Math.abs(prev.left - next.left) < 0.5 &&
          Math.abs(prev.width - next.width) < 0.5 &&
          Math.abs(prev.height - next.height) < 0.5
          ? prev
          : next;
      });
      setViewport((v) => (v.w === window.innerWidth && v.h === window.innerHeight ? v : { w: window.innerWidth, h: window.innerHeight }));
      const height = cardRef.current?.offsetHeight;
      if (height) setCardH((h) => (h === height ? h : height));
      frame = window.requestAnimationFrame(tick);
    };
    tick();
    return () => window.cancelAnimationFrame(frame);
  }, [open, step?.target]);

  useEffect(() => {
    if (!open) return;
    primaryRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish('skipped');
      else if (e.key === 'ArrowRight') setIndex((i) => Math.min(steps.length - 1, i + 1));
      else if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, index, finish, steps.length]);

  if (!open || !step || typeof document === 'undefined') return null;

  // Card placement: beside the highlight where there is room; docked to the bottom (or top) on small screens.
  const mobile = viewport.w < 640;
  const cardW = Math.min(380, viewport.w - 24);
  let cardStyle: React.CSSProperties;
  if (!rect) {
    const w = Math.min(460, viewport.w - 24);
    cardStyle = { width: w, left: (viewport.w - w) / 2, top: Math.max(12, (viewport.h - cardH) / 2) };
  } else if (mobile) {
    const targetLow = rect.top + rect.height / 2 > viewport.h / 2;
    cardStyle = targetLow
      ? { left: 12, right: 12, top: 'max(12px, env(safe-area-inset-top))' }
      : {
          left: 12,
          right: 12,
          bottom: 'max(12px, env(safe-area-inset-bottom))',
        };
  } else {
    const below = rect.top + rect.height + 14;
    const above = rect.top - 14 - cardH;
    const fitsBelow = below + cardH < viewport.h - 12;
    const fitsAbove = above > 12;
    const left = Math.min(Math.max(12, rect.left + rect.width / 2 - cardW / 2), viewport.w - cardW - 12);
    if (fitsBelow || fitsAbove) cardStyle = { width: cardW, left, top: fitsBelow ? below : above };
    else {
      // beside the target (tall targets like a canvas or a side rail)
      const right = rect.left + rect.width + 14;
      const leftSide = rect.left - 14 - cardW;
      const midTop = Math.min(Math.max(12, rect.top + rect.height / 2 - cardH / 2), viewport.h - cardH - 12);
      if (right + cardW < viewport.w - 12) cardStyle = { width: cardW, left: right, top: midTop };
      else if (leftSide > 12) cardStyle = { width: cardW, left: leftSide, top: midTop };
      // very large target (the canvas): float the card inside its lower-right corner
      else
        cardStyle = {
          width: cardW,
          left: Math.min(rect.left + rect.width, viewport.w) - cardW - 24,
          top: Math.min(rect.top + rect.height, viewport.h) - cardH - 24,
        };
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[200]" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-body" data-testid="guided-tour">
      {/* Dimmed page with a rounded window onto the highlighted element. Clicks on the page are held while the tour is open. */}
      {rect ? (
        <div
          aria-hidden
          className="pointer-events-none absolute rounded-2xl ring-2 ring-white/90 transition-all duration-300 ease-out motion-reduce:transition-none"
          style={{
            ...rect,
            boxShadow: '0 0 0 9999px rgba(12, 12, 12, 0.58), 0 0 0 6px rgba(252, 59, 0, 0.35)',
          }}
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-[rgba(12,12,12,0.58)] backdrop-blur-[2px] transition-opacity duration-300" />
      )}
      <div className="absolute inset-0" onClick={(e) => e.stopPropagation()} />

      <div
        ref={cardRef}
        className={cn(
          'absolute overflow-hidden rounded-[22px] bg-card text-card-foreground shadow-[0_24px_80px_-12px_rgba(0,0,0,0.45)] ring-1 ring-black/5',
          'animate-in fade-in-0 zoom-in-95 duration-300 motion-reduce:animate-none',
        )}
        style={cardStyle}
        key={index}
      >
        <div className="flex h-1 gap-1 bg-transparent px-5 pt-4" aria-hidden>
          {steps.map((_, i) => (
            <span key={i} className={cn('h-1 flex-1 rounded-full transition-colors duration-500', i <= index ? 'bg-accent' : 'bg-muted')} />
          ))}
        </div>
        <div className="px-5 pb-5 pt-5 sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">{step.eyebrow ?? `Step ${index + 1} of ${steps.length}`}</p>
            <button
              type="button"
              onClick={() => finish('skipped')}
              className="-mr-2 -mt-2 grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
              aria-label="Close the tour"
            >
              <X className="size-4" />
            </button>
          </div>
          <h2 id="tour-title" className="mt-1.5 font-display text-[22px] leading-tight sm:text-2xl">
            {step.title}
          </h2>
          <div id="tour-body" className="mt-2 text-[14px] leading-relaxed text-muted-foreground" aria-live="polite">
            {step.body}
          </div>
          {step.content && <div className="mt-4">{step.content}</div>}
          <div className="mt-5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => finish('skipped')}
              className="min-h-10 px-1 text-[13px] font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              data-testid="tour-skip"
            >
              Skip tour
            </button>
            <div className="ml-auto flex items-center gap-2">
              {index > 0 && (
                <button
                  type="button"
                  onClick={() => setIndex((i) => i - 1)}
                  className="grid size-10 place-items-center rounded-full border border-border hover:bg-secondary"
                  aria-label="Previous step"
                >
                  <ArrowLeft className="size-4" />
                </button>
              )}
              <button
                ref={primaryRef}
                type="button"
                onClick={() => (last ? finish('done') : setIndex((i) => i + 1))}
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-5 text-[14px] font-medium text-primary-foreground transition-colors hover:bg-primary/85"
                data-testid="tour-next"
              >
                {last ? 'Start creating' : index === 0 ? 'Show me' : 'Next'}
                {!last && <ArrowRight className="size-4" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** A numbered roadmap for overview steps. */
export function TourRoadmap({ items }: { items: { title: string; body: string; done?: boolean }[] }) {
  return (
    <ol className="space-y-2.5">
      {items.map((it, i) => (
        <li key={it.title} className="flex gap-3">
          <span
            className={cn(
              'grid size-7 shrink-0 place-items-center rounded-full text-[12px] font-semibold',
              it.done ? 'bg-foreground text-background' : 'bg-secondary text-foreground',
            )}
            aria-hidden
          >
            {it.done ? '✓' : i + 1}
          </span>
          <span className="min-w-0 pt-0.5">
            <span className="block text-[14px] font-medium text-foreground">{it.title}</span>
            <span className="block text-[12.5px] leading-snug text-muted-foreground">{it.body}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
