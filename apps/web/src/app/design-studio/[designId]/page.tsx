import type { Metadata } from 'next';
import { DesignerStudioClient } from '@/features/design-studio/client';

export const metadata: Metadata = { title: 'Creative Design Studio', robots: { index: false, follow: false } };

export default async function DesignStudioPage({ params }: { params: Promise<{ designId: string }> }) {
  const { designId } = await params;
  return <DesignerStudioClient designId={designId} />;
}
