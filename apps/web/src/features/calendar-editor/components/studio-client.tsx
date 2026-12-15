'use client';

import dynamic from 'next/dynamic';
import { Spinner } from '@/components/ui/misc';

/** The studio (Konva canvas) is browser-only and code-split from the storefront bundle. */
export const StudioClient = dynamic(() => import('./studio').then((m) => m.Studio), {
  ssr: false,
  loading: () => (
    <div className="grid h-dvh place-items-center">
      <Spinner label="Loading the studio" />
    </div>
  ),
});
