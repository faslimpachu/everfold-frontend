'use client';

import { notFound, useSearchParams } from 'next/navigation';
import { use } from 'react';
import { ResourcePage } from '@/features/admin/resource';
import { RESOURCES } from '@/features/admin/resources';

export default function AdminResourcePage({ params }: { params: Promise<{ resource: string }> }) {
  const { resource } = use(params);
  const search = useSearchParams();
  const config = RESOURCES[resource];
  if (!config) notFound();
  return <ResourcePage key={`${resource}-${search.toString()}`} config={config} filterValue={config.filterParam ? search.get(config.filterParam.name) : null} />;
}
