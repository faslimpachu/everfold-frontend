'use client';

import { COMMERCE_ENABLED } from '@/lib/features';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import type { Cart, Me } from '@/types/api';

export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        // optional=1: guests get 204 (→ null) instead of a 401 that browsers log as an error on every page
        return (await api<Me | undefined>('/auth/me/?optional=1')) ?? null;
      } catch (err) {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) return null;
        throw err;
      }
    },
    staleTime: 60_000,
  });
}

export function useCart() {
  return useQuery({ queryKey: ['cart'], queryFn: () => api<Cart>('/cart/'), enabled: COMMERCE_ENABLED });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api('/auth/logout/', { method: 'POST' }),
    onSuccess: () => {
      qc.setQueryData(['me'], null);
      qc.invalidateQueries();
    },
  });
}

export function hasPerm(me: Me | null | undefined, perm: string): boolean {
  return Boolean(me?.permissions?.includes(perm));
}
