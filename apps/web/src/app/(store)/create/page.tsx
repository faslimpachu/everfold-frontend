import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Spinner } from '@/components/ui/misc';
import { QuickCustomize } from '@/features/calendar-editor/quick/quick-customize';

export const metadata: Metadata = { title: 'Create your calendar', robots: { index: false } };

export default function CreatePage() {
  return (
    <Suspense fallback={<div className="grid min-h-[50dvh] place-items-center"><Spinner /></div>}>
      <QuickCustomize />
    </Suspense>
  );
}
