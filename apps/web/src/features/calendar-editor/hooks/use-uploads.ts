'use client';

import { useCallback, useState } from 'react';
import { ApiError, uploadWithProgress } from '@/lib/api';
import type { AssetInfo } from '@/types/api';
import { preparePhoto } from './prepare-photo';

export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_UPLOAD_MB = 25;

export interface UploadItem {
  key: string;
  file: File;
  name: string;
  progress: number;
  status: 'queued' | 'uploading' | 'done' | 'error';
  error?: string;
  asset?: AssetInfo;
  previewUrl: string;
}

/** Client-side pre-checks only; the server re-validates every file. */
export function precheck(file: File): string | null {
  // HEIC (iPhone) is converted to JPEG in the browser before upload, when the browser can read it.
  if (!ACCEPTED_TYPES.includes(file.type) && !/image\/hei[cf]/i.test(file.type) && !/\.(jpe?g|png|webp|hei[cf])$/i.test(file.name)) return 'Use JPG, PNG or WebP photos.';
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return `Photo is larger than ${MAX_UPLOAD_MB} MB.`;
  return null;
}

const CONCURRENCY = 3;

export function useUploads(onUploaded: (asset: AssetInfo) => void) {
  const [items, setItems] = useState<UploadItem[]>([]);

  const patch = (key: string, p: Partial<UploadItem>) => setItems((list) => list.map((i) => (i.key === key ? { ...i, ...p } : i)));

  const runOne = useCallback(
    async (item: UploadItem) => {
      patch(item.key, { status: 'uploading', progress: 0, error: undefined });
      const file = await preparePhoto(item.file);
      const form = new FormData();
      form.append('file', file, file.name);
      form.append('rights_confirmed', 'true');
      try {
        const asset = await uploadWithProgress<AssetInfo>('/assets/', form, (p) => patch(item.key, { progress: p }));
        patch(item.key, { status: 'done', progress: 1, asset });
        onUploaded(asset);
      } catch (err) {
        patch(item.key, { status: 'error', error: err instanceof ApiError ? err.message : 'Upload failed' });
      }
    },
    [onUploaded],
  );

  const addFiles = useCallback(
    async (files: FileList | File[]) => {
      const fresh: UploadItem[] = Array.from(files).map((file, i) => {
        const err = precheck(file);
        return {
          key: `${Date.now()}-${i}-${file.name}`,
          file,
          name: file.name,
          progress: 0,
          status: err ? 'error' : 'queued',
          error: err ?? undefined,
          previewUrl: URL.createObjectURL(file),
        };
      });
      setItems((list) => [...list, ...fresh]);
      const queue = fresh.filter((f) => f.status === 'queued');
      const workers = Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
        while (queue.length) {
          const next = queue.shift();
          if (next) await runOne(next);
        }
      });
      await Promise.all(workers);
    },
    [runOne],
  );

  const retry = useCallback(
    (key: string) => {
      const item = items.find((i) => i.key === key);
      if (item && !precheck(item.file)) void runOne(item);
    },
    [items, runOne],
  );

  const dismiss = useCallback((key: string) => {
    setItems((list) => {
      const item = list.find((i) => i.key === key);
      if (item) URL.revokeObjectURL(item.previewUrl);
      return list.filter((i) => i.key !== key);
    });
  }, []);

  const clearDone = useCallback(() => {
    setItems((list) => {
      list.filter((i) => i.status === 'done').forEach((i) => URL.revokeObjectURL(i.previewUrl));
      return list.filter((i) => i.status !== 'done');
    });
  }, []);

  return { items, addFiles, retry, dismiss, clearDone, busy: items.some((i) => i.status === 'uploading' || i.status === 'queued') };
}
