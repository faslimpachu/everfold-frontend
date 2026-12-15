'use client';

import { useEffect, useState } from 'react';
import type { DesignDocument } from '@cal/design-core';

/** Families (and weights) a document uses, loaded before canvas text is measured. */
export function usedFonts(doc: DesignDocument): string[] {
  const set = new Set<string>([`400 ${doc.theme.headingFont}`, `400 ${doc.theme.bodyFont}`]);
  for (const page of doc.pages) {
    for (const el of page.elements) {
      if (el.type === 'text') set.add(`${el.fontWeight === 'bold' ? 700 : 400} ${el.fontFamily}`);
      if (el.type === 'calendarGrid') {
        set.add(`${el.style.fontWeight === 'bold' ? 700 : 400} ${el.style.fontFamily}`);
        set.add(`700 ${el.style.fontFamily}`);
      }
    }
  }
  return [...set];
}

/** Returns a counter that increments whenever newly requested fonts finish loading. */
export function useFontsReady(fonts: string[]): number {
  const [version, setVersion] = useState(0);
  const key = fonts.join('|');
  useEffect(() => {
    if (typeof document === 'undefined' || !('fonts' in document)) return;
    let cancelled = false;
    Promise.all(
      fonts.map((f) => {
        const [weight, ...family] = f.split(' ');
        return document.fonts.load(`${weight} 24px "${family.join(' ')}"`).catch(() => []);
      }),
    ).then(() => {
      if (!cancelled) setVersion((v) => v + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return version;
}
