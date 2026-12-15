'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

/**
 * Instant click feedback for page navigation: a thin bar appears the moment an internal link is clicked
 * (before the server answers) and finishes when the new route renders.
 */
export function NavigationProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Route committed → finish the bar.
  useEffect(() => {
    setState((s) => (s === 'loading' ? 'done' : s));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), 250);
  }, [pathname, search]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a');
      if (!a || !a.href || a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return; // same page / hash link
      clearTimeout(timer.current);
      setState('loading');
      // Safety net: never leave the bar stuck (e.g. navigation cancelled).
      timer.current = setTimeout(() => setState('idle'), 15000);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  if (state === 'idle') return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px]">
      <div className={state === 'loading' ? 'nav-progress-run h-full bg-accent' : 'nav-progress-done h-full bg-accent'} />
    </div>
  );
}
