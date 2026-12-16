'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import type { PagePreviewProps } from './page-preview';

/** Konva is client-only and heavy: load it on demand and only render when on screen. */
const PagePreview = dynamic(() => import('./page-preview'), { ssr: false });

export function LazyPagePreview({ className, aspect, ...props }: Omit<PagePreviewProps, 'width'> & { className?: string; aspect: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const ro = new ResizeObserver(([entry]) => entry && setWidth(Math.floor(entry.contentRect.width)));
    ro.observe(node);
    // Latch: once a preview has been seen it stays rendered, so scrolling back never shows a blank plate.
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '300px' },
    );
    io.observe(node);
    return () => {
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  // The drawing is as wide as this box measures, so it must never be able to widen the box: it sits out of flow
  // (absolute). Otherwise, wherever the box's width comes from its content (a grid track, centred flex), Safari
  // re-measured, redrew wider, and grew the page without end (iPhone product pages zoomed out to a grey block).
  return (
    <div ref={ref} className={cn('relative w-full overflow-hidden bg-muted', className)} style={{ aspectRatio: `1 / ${aspect}` }}>
      {visible && width > 0 ? (
        <div className="absolute inset-0">
          <PagePreview {...props} width={width} />
        </div>
      ) : null}
    </div>
  );
}
