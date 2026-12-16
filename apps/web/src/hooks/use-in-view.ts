'use client';

import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react';

/**
 * Lightweight stand-ins for framer-motion's useInView / useReducedMotion, so storefront pages
 * don't ship the animation library (it stays in the editor bundles that need it).
 */
export function useInView(ref: RefObject<Element | null>, opts: { margin?: string; once?: boolean; enabled?: boolean } = {}): boolean {
  const { margin = '0px', once = false, enabled = true } = opts;
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setInView(true);
          if (once) io.disconnect();
        } else if (!once) setInView(false);
      },
      { rootMargin: margin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, margin, once, enabled]);
  return inView;
}

const QUERY = '(prefers-reduced-motion: reduce)';
const subscribe = (cb: () => void) => {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}

/*
 * First user interaction (scroll, touch, pointer move, wheel or key). Decorative work that needs the
 * heavy renderer or large API payloads (page-turning previews) waits for it, so the page loads light.
 */
let interacted = false;
const listeners = new Set<() => void>();
const EVENTS = ['pointerdown', 'pointermove', 'touchstart', 'wheel', 'scroll', 'keydown'] as const;
function markInteracted() {
  if (interacted) return;
  interacted = true;
  for (const e of EVENTS) window.removeEventListener(e, markInteracted, true);
  listeners.forEach((l) => l());
  listeners.clear();
}
const subscribeInteraction = (cb: () => void) => {
  if (interacted) return () => {};
  if (listeners.size === 0) for (const e of EVENTS) window.addEventListener(e, markInteracted, { capture: true, passive: true });
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export function useHasInteracted(): boolean {
  return useSyncExternalStore(
    subscribeInteraction,
    () => interacted,
    () => false,
  );
}
