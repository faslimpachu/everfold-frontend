'use client';

import { useRouter } from 'next/navigation';
import { use, useEffect } from 'react';
import { Spinner } from '@/components/ui/misc';
import { api } from '@/lib/api';

export default function OrderById({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  useEffect(() => {
    api<{ results: { number: string }[] }>(`/admin/orders/?id=${encodeURIComponent(id)}`).then((r) => {
      const n = r.results[0]?.number;
      router.replace(n ? `/admin/orders/${n}` : '/admin/orders');
    });
  }, [id, router]);
  return <Spinner label="Opening order" />;
}
