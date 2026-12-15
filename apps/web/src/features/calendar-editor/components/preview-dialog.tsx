'use client';

import { pageLabel, type DesignDocument, type HolidayMark } from '@cal/design-core';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { LazyPagePreview } from '../render/lazy-preview';

/** Full-screen "what will print" preview: no guides, empty frames blank, trimmed to page size. */
export function PreviewDialog({
  open,
  onOpenChange,
  doc,
  assetUrl,
  holidays,
  startIndex = 0,
  footer,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  doc: DesignDocument;
  assetUrl: (id: string) => string | null;
  holidays: HolidayMark[];
  startIndex?: number;
  footer?: React.ReactNode;
}) {
  const [index, setIndex] = useState(startIndex);
  const [touchX, setTouchX] = useState<number | null>(null);
  useEffect(() => {
    if (open) setIndex(startIndex);
  }, [open, startIndex]);
  const count = doc.pages.length;
  const aspect = doc.page.heightMm / doc.page.widthMm;
  const page = doc.pages[index];
  const go = (d: number) => setIndex((i) => Math.max(0, Math.min(count - 1, i + d)));

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#1d1915]/95" />
        <DialogPrimitive.Content
          className="fixed inset-0 z-50 flex flex-col text-white outline-none"
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') go(1);
            if (e.key === 'ArrowLeft') go(-1);
          }}
        >
          <div className="flex items-center justify-between px-3 py-2">
            <DialogPrimitive.Title className="font-sans text-sm">
              Preview · {page ? pageLabel(page, doc.calendar.locale) : ''} ({index + 1}/{count})
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">Swipe or use arrows to see every month as it will be printed.</DialogPrimitive.Description>
            <DialogPrimitive.Close className="grid size-11 place-items-center rounded-full hover:bg-white/10" aria-label="Close preview">
              <X className="size-5" />
            </DialogPrimitive.Close>
          </div>
          <div
            className="relative flex flex-1 items-center justify-center overflow-hidden px-4"
            onTouchStart={(e) => setTouchX(e.touches[0]?.clientX ?? null)}
            onTouchEnd={(e) => {
              const x = e.changedTouches[0]?.clientX;
              if (touchX !== null && x !== undefined && Math.abs(x - touchX) > 50) go(x < touchX ? 1 : -1);
              setTouchX(null);
            }}
          >
            <div style={{ width: `min(92vw, calc((100dvh - 190px) / ${aspect}))` }} className="shadow-2xl">
              <LazyPagePreview key={index} doc={doc} pageIndex={index} aspect={aspect} assetUrl={assetUrl} holidays={holidays} />
            </div>
            <button type="button" onClick={() => go(-1)} disabled={index === 0} className="absolute left-2 grid size-12 place-items-center rounded-full bg-white/10 disabled:opacity-30" aria-label="Previous page">
              <ChevronLeft />
            </button>
            <button type="button" onClick={() => go(1)} disabled={index === count - 1} className="absolute right-2 grid size-12 place-items-center rounded-full bg-white/10 disabled:opacity-30" aria-label="Next page">
              <ChevronRight />
            </button>
          </div>
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-3 py-2">
            {doc.pages.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setIndex(i)}
                className={`min-h-10 shrink-0 rounded-full px-3 text-xs ${i === index ? 'bg-white text-black' : 'bg-white/10'}`}
              >
                {pageLabel(p, doc.calendar.locale)}
              </button>
            ))}
          </div>
          {footer && <div className="safe-bottom border-t border-white/10 px-3 pt-3">{footer}</div>}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
