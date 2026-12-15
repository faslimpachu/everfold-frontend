'use client';

import dynamic from 'next/dynamic';
import { Spinner } from '@/components/ui/misc';

/** Staff-only, code-split studio (Konva). Access is enforced by the API (templates.manage). */
export const DesignerStudioClient = dynamic(() => import('./designer-studio').then((m) => m.DesignerStudio), {
  ssr: false,
  loading: () => (
    <div className="grid h-dvh place-items-center">
      <Spinner label="Loading the studio" />
    </div>
  ),
});
