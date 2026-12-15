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

  return (
    <div ref={ref} className={cn('relative w-full overflow-hidden bg-muted', className)} style={{ aspectRatio: `1 / ${aspect}` }}>
      {visible && width > 0 ? <PagePreview {...props} width={width} /> : null}
    </div>
  );
}
