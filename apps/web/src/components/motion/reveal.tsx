'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { useInView, useReducedMotion } from '@/hooks/use-in-view';
import { cn } from '@/lib/utils';

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/**
 * Gentle reveal on scroll (CSS transition, no animation library).
 * - Server HTML is always fully visible (no-JS readers, crawlers and the LCP element are never hidden).
 * - After hydration, only blocks that start below the fold are armed; they fade/slide 16px in once.
 * - prefers-reduced-motion: no movement at all.
 */
export function Reveal({ children, className, delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const [armed, setArmed] = useState(false);
  const inView = useInView(ref, { once: true, margin: '0px 0px -12% 0px' });

  useLayoutEffect(() => {
    if (reduce || !ref.current) return;
    if (ref.current.getBoundingClientRect().top > window.innerHeight) setArmed(true);
  }, [reduce]);

  const hidden = armed && !inView;
  return (
    <div
      ref={ref}
      className={cn(className, armed && !hidden && 'transition-[opacity,transform] duration-700 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)]', hidden && 'translate-y-4 opacity-0')}
      style={armed && !hidden && delay ? { transitionDelay: `${delay}s` } : undefined}
    >
      {children}
    </div>
  );
}
