'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { StaffLogin } from '@/features/account/staff-login';

function safeNext(value: string | null): string {
  return value && value.startsWith('/admin') && !value.startsWith('//') ? value : '/admin';
}

function StaffLoginInner() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  return (
    <section className="container flex min-h-[70vh] items-center justify-center py-16">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Back office</p>
          <h1 className="text-3xl">Staff sign in</h1>
        </div>
        <StaffLogin onSuccess={() => router.replace(next)} />
      </div>
    </section>
  );
}

export default function StaffLoginPage() {
  return (
    <Suspense>
      <StaffLoginInner />
    </Suspense>
  );
}
