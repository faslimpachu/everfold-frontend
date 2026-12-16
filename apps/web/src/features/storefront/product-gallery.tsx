'use client';

import { ChevronLeft, ChevronRight, Maximize2 } from 'lucide-react';
import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Dialog } from '@/components/ui/overlays';
import { cn, skipOptimise } from '@/lib/utils';
import type { ProductImage } from '@/types/api';
import { DeskMockup, type PreviewTemplate } from './desk-mockup';

export type GallerySlide =
  | { type: 'image'; image: ProductImage }
  | { type: 'design'; template: PreviewTemplate; pageIndex: number; label: string };

const KIND_LABEL: Record<string, string> = {
  mockup: 'Desk mockup',
  detail: 'Close-up',
  design: 'Design',
  lifestyle: 'On the desk',
  packaging: 'Packaging',
  month: 'Month preview',
  typography: 'Typography',
  photo: 'Photo layout',
};

function slideLabel(s: GallerySlide) {
  return s.type === 'design' ? s.label : (KIND_LABEL[s.image.kind ?? ''] ?? null);
}

/** Shared by the phone carousel and the desktop view so the first image has one srcset and one preload. */
const MAIN_SIZES = '(min-width: 1024px) 50vw, 100vw';

function SlideView({ slide, name, priority, sizes }: { slide: GallerySlide; name: string; priority?: boolean; sizes: string }) {
  if (slide.type === 'image')
    return <Image src={slide.image.url} alt={slide.image.alt_text || name} fill priority={priority} fetchPriority={priority ? 'high' : undefined} sizes={sizes} className="object-cover" unoptimized={skipOptimise(slide.image.url)} />;
  return (
    // A fixed single track: the mockup's percentage width resolves against the slide, never against its own content.
    <div className="grid h-full w-full grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] place-items-center bg-[radial-gradient(120%_80%_at_50%_110%,rgb(var(--mist))_0%,rgb(var(--secondary))_60%)] px-[6%]">
      <DeskMockup template={slide.template} pageIndex={slide.pageIndex} />
    </div>
  );
}

/**
 * Product gallery: admin photographs first, then live design previews on a desk stand.
 * Desktop: thumbnail rail + large stage (click to zoom). Mobile: swipe strip + counter. Lightbox with arrows / keys.
 */
export function ProductGallery({ slides, name }: { slides: GallerySlide[]; name: string }) {
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  const count = slides.length;
  const go = useCallback((i: number) => setActive(((i % count) + count) % count), [count]);

  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(active + 1);
      if (e.key === 'ArrowLeft') go(active - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoom, active, go]);

  if (!count) return <div className="aspect-[4/5] rounded-[22px] bg-secondary" />;
  const current = slides[active]!;

  const onScroll = () => {
    const el = strip.current;
    if (el) setActive(Math.round(el.scrollLeft / el.clientWidth));
  };

  return (
    <div>
      {/* Mobile: swipe */}
      <div className="relative md:hidden">
        <div ref={strip} onScroll={onScroll} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto rounded-[22px]" aria-label={`${name} images`}>
          {slides.map((s, i) => (
            <button key={i} type="button" onClick={() => (setActive(i), setZoom(true))} className="relative aspect-square w-full shrink-0 snap-center bg-secondary" aria-label={`Enlarge image ${i + 1}`}>
              <SlideView slide={s} name={name} priority={i === 0} sizes={MAIN_SIZES} />
            </button>
          ))}
        </div>
        {slideLabel(current) && <span className="glass-pill pointer-events-none absolute left-3 top-3">{slideLabel(current)}</span>}
        {count > 1 && (
          <p className="absolute bottom-3 right-3 rounded-full bg-background/90 px-2.5 py-1 text-[11px] font-semibold tabular-nums tracking-[0.12em]" aria-live="polite">
            {active + 1} / {count}
          </p>
        )}
      </div>

      {/* Desktop: rail + stage */}
      <div className={cn('hidden gap-4 md:grid', count > 1 ? 'md:grid-cols-[76px_1fr]' : 'md:grid-cols-1')}>
        {count > 1 && (
          <div className="no-scrollbar flex max-h-[640px] flex-col gap-3 overflow-y-auto p-1">
            {slides.map((s, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setActive(i)}
                className={cn('relative aspect-square w-full shrink-0 overflow-hidden rounded-[14px] bg-secondary transition-all', i === active ? 'ring-2 ring-foreground ring-offset-2' : 'opacity-60 hover:opacity-100')}
                aria-label={`Show ${slideLabel(s) ?? 'image'} ${i + 1}`}
                aria-pressed={i === active}
              >
                {s.type === 'image' ? (
                  <Image src={s.image.url} alt="" fill sizes="76px" className="object-cover" unoptimized={skipOptimise(s.image.url)} />
                ) : (
                  <div className="grid h-full place-items-center px-1.5">
                    <DeskMockup template={s.template} pageIndex={s.pageIndex} className="w-full" />
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
        <div className="group relative aspect-square overflow-hidden rounded-[24px] bg-secondary">
          <SlideView slide={current} name={name} priority sizes={MAIN_SIZES} />
          {slideLabel(current) && <span className="glass-pill pointer-events-none absolute left-4 top-4">{slideLabel(current)}</span>}
          <button
            type="button"
            onClick={() => setZoom(true)}
            className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-white/85 text-foreground opacity-0 backdrop-blur-md transition-opacity focus-visible:opacity-100 group-hover:opacity-100"
            aria-label="Enlarge"
          >
            <Maximize2 className="size-4" />
          </button>
          {count > 1 && (
            <div className="pointer-events-none absolute inset-x-4 bottom-4 flex justify-between opacity-0 transition-opacity group-hover:opacity-100">
              <button type="button" onClick={() => go(active - 1)} className="pointer-events-auto grid size-10 place-items-center rounded-full bg-white/85 backdrop-blur-md" aria-label="Previous image">
                <ChevronLeft className="size-4" />
              </button>
              <button type="button" onClick={() => go(active + 1)} className="pointer-events-auto grid size-10 place-items-center rounded-full bg-white/85 backdrop-blur-md" aria-label="Next image">
                <ChevronRight className="size-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      <Dialog open={zoom} onOpenChange={setZoom} title={slideLabel(current) ?? name} className="max-w-[min(1100px,calc(100vw-2rem))] p-4 md:p-6">
        <div className="relative mt-3 aspect-[4/3] max-h-[72dvh] w-full overflow-hidden rounded-[18px] bg-secondary">
          <SlideView slide={current} name={name} sizes="90vw" />
        </div>
        {count > 1 && (
          <div className="mt-4 flex items-center justify-between">
            <button type="button" onClick={() => go(active - 1)} className="grid size-11 place-items-center rounded-full border border-border hover:bg-secondary" aria-label="Previous image">
              <ChevronLeft className="size-4" />
            </button>
            <p className="text-sm tabular-nums text-muted-foreground" aria-live="polite">
              {active + 1} / {count}
            </p>
            <button type="button" onClick={() => go(active + 1)} className="grid size-11 place-items-center rounded-full border border-border hover:bg-secondary" aria-label="Next image">
              <ChevronRight className="size-4" />
            </button>
          </div>
        )}
      </Dialog>
    </div>
  );
}
