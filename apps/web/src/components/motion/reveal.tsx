'use client';

import { motion, useInView, useReducedMotion } from 'framer-motion';
import { useLayoutEffect, useRef, useState } from 'react';

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/**
 * Gentle reveal on scroll.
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
    <motion.div
      ref={ref}
      className={className}
      initial={false}
      animate={hidden ? { opacity: 0, y: 16 } : { opacity: 1, y: 0 }}
      transition={hidden ? { duration: 0 } : { duration: 0.7, ease: EASE_OUT, delay }}
    >
      {children}
    </motion.div>
  );
}
