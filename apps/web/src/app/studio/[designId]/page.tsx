import type { Metadata } from 'next';
import { StudioClient } from '@/features/calendar-editor/components/studio-client';

export const metadata: Metadata = { title: 'Calendar studio', robots: { index: false, follow: false } };

export default async function StudioPage({
  params,
  searchParams,
}: {
  params: Promise<{ designId: string }>;
  searchParams: Promise<{ welcome?: string; templateId?: string }>;
}) {
  const { designId } = await params;
  const { welcome, templateId } = await searchParams;
  const tid = templateId && /^\d+$/.test(templateId) ? Number(templateId) : undefined;
  return <StudioClient designId={designId} welcome={welcome === '1'} templateId={tid} />;
}
