import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CreateShell } from '@/features/calendar-editor/quick/create-shell';
import { QuickCustomize } from '@/features/calendar-editor/quick/quick-customize';

export const metadata: Metadata = { title: 'Create your calendar', robots: { index: false } };

export default function CreatePage() {
  return (
    <Suspense fallback={<CreateShell />}>
      <QuickCustomize />
    </Suspense>
  );
}
