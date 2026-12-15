'use client';

import { distributePhotos, effectiveDpi, isLogoFrame, makeImage, type DesignElement, type ImageElement } from '@cal/design-core';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ImagePlus, Loader2, RotateCcw, Trash2, Wand2, X } from 'lucide-react';
import { useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { api, errorMessage } from '@/lib/api';
import type { AssetInfo } from '@/types/api';
import { useUploads } from '../hooks/use-uploads';
import { useEditor } from '../store/editor-store';
import { PanelSection } from './controls';

const FRESH_CROP = { zoom: 1, panX: 0.5, panY: 0.5, rotate: 0 };

/** The next empty frame in the same group (photo grid) after `el`, wrapping round; none when the group is full. */
function nextEmptyInGroup(elements: DesignElement[], el: ImageElement): ImageElement | undefined {
  if (!el.groupId) return undefined;
  const members = elements.filter((e): e is ImageElement => e.type === 'image' && e.groupId === el.groupId && !e.hidden);
  const i = members.findIndex((m) => m.id === el.id);
  const ordered = [...members.slice(i + 1), ...members.slice(0, Math.max(0, i))];
  return ordered.find((m) => !m.assetId);
}

/**
 * Place a photo: replace the selected frame, else fill the first empty frame on this page, else add a new frame.
 * Inside a photo grid the selection then moves to the next empty cell, so clicking photos one after another fills the grid.
 */
export function placePhoto(asset: AssetInfo) {
  const s = useEditor.getState();
  const doc = s.doc;
  if (!doc) return;
  const page = doc.pages[s.pageIndex];
  if (!page) return;
  const selected = page.elements.find((e) => e.id === s.selectedId);
  if (selected?.type === 'image') {
    s.updateElement(selected.id, { assetId: asset.id, crop: FRESH_CROP } as Partial<ImageElement>);
    const elements = useEditor.getState().doc?.pages[s.pageIndex]?.elements ?? [];
    const next = nextEmptyInGroup(elements, selected);
    if (next) {
      if (s.selectedIds.length > 1 && s.selectedIds.includes(next.id)) s.focus(next.id);
      else s.select(next.id, { ignoreGroup: true });
    }
    return;
  }
  const emptyFrames = page.elements.filter((e): e is ImageElement => e.type === 'image' && !e.assetId && !e.hidden && !e.locked);
  // a photo frame before a logo frame
  const empty = emptyFrames.find((e) => !isLogoFrame(e)) ?? emptyFrames[0];
  if (empty) {
    s.updateElement(empty.id, { assetId: asset.id, crop: FRESH_CROP } as Partial<ImageElement>);
    s.select(empty.id, { ignoreGroup: true });
    return;
  }
  addPhotoFrame(asset, doc.page.widthMm / 2, doc.page.heightMm / 2);
}

function addPhotoFrame(asset: AssetInfo, cx: number, cy: number) {
  const s = useEditor.getState();
  const doc = s.doc;
  if (!doc) return;
  const w = doc.page.widthMm * 0.5;
  const h = (w * asset.height) / asset.width;
  const el = makeImage({ name: 'user:photo', x: cx - w / 2, y: cy - h / 2, width: w, height: h, assetId: asset.id, placeholder: false });
  s.commit((d) => {
    d.pages[s.pageIndex]?.elements.push(el);
  });
  s.select(el.id);
}

/** Drop a photo at a point on the page (mm): it goes into the frame under the pointer, or becomes a new frame there. */
export function placePhotoAt(asset: AssetInfo, xMm: number, yMm: number) {
  const s = useEditor.getState();
  const page = s.doc?.pages[s.pageIndex];
  if (!page) return;
  s.addAssets([asset]);
  const target = [...page.elements]
    .reverse()
    .find((e): e is ImageElement => e.type === 'image' && !e.hidden && !e.locked && xMm >= e.x && xMm <= e.x + e.width && yMm >= e.y && yMm <= e.y + e.height);
  if (target) {
    s.updateElement(target.id, { assetId: asset.id, crop: FRESH_CROP } as Partial<ImageElement>);
    s.select(target.id, { ignoreGroup: true });
    return;
  }
  addPhotoFrame(asset, xMm, yMm);
}

/** Drag-and-drop payload for a library photo. */
export const PHOTO_DRAG_TYPE = 'application/x-everfold-photo';

export function PhotosPanel({ onPlaced }: { onPlaced?: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const assets = useEditor((s) => s.assets);
  const doc = useEditor((s) => s.doc);
  const addAssets = useEditor((s) => s.addAssets);
  const library = useQuery({ queryKey: ['assets'], queryFn: () => api<{ results: AssetInfo[] }>('/assets/') });
  const onUploaded = useCallback((asset: AssetInfo) => addAssets([asset]), [addAssets]);
  const uploads = useUploads(onUploaded);

  const all: AssetInfo[] = Object.values({ ...Object.fromEntries((library.data?.results ?? []).map((a) => [a.id, a])), ...assets }).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  const used = new Set(doc?.pages.flatMap((p) => p.elements.map((e) => (e.type === 'image' ? e.assetId : null))).filter(Boolean));

  const autofill = () => {
    if (!doc || !all.length) return;
    const unused = all.filter((a) => !used.has(a.id)).map((a) => a.id);
    const ids = unused.length ? unused : all.map((a) => a.id);
    all.forEach((a) => addAssets([a]));
    useEditor.getState().replaceDocument(distributePhotos(doc, ids, true));
    toast.success('Empty frames filled with your photos');
  };

  const remove = async (asset: AssetInfo) => {
    if (used.has(asset.id)) {
      toast.error('This photo is used in your design. Replace it first.');
      return;
    }
    try {
      await api(`/assets/${asset.id}/`, { method: 'DELETE' });
      useEditor.getState().removeAsset(asset.id);
      void library.refetch();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div>
      <PanelSection>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="sr-only"
          data-testid="photo-input"
          onChange={(e) => {
            if (e.target.files?.length) void uploads.addFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <Button className="w-full" variant="accent" onClick={() => inputRef.current?.click()}>
          <ImagePlus /> Upload photos
        </Button>
        <p className="text-xs text-muted-foreground">JPG, PNG or WebP up to 25 MB. By uploading you confirm you have the right to print these photos.</p>
        {uploads.items.length > 0 && (
          <ul className="space-y-2" aria-label="Uploads">
            {uploads.items.map((u) => (
              <li key={u.key} className="flex items-center gap-3 rounded-lg border border-border bg-card p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u.previewUrl} alt="" className="size-10 rounded object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs">{u.name}</p>
                  {u.status === 'error' ? (
                    <p className="text-xs text-destructive">{u.error}</p>
                  ) : (
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round(u.progress * 100)} aria-valuemin={0} aria-valuemax={100}>
                      <div className="h-full bg-accent transition-all" style={{ width: `${u.status === 'done' ? 100 : Math.round(u.progress * 100)}%` }} />
                    </div>
                  )}
                </div>
                {u.status === 'uploading' && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Uploading" />}
                {u.status === 'error' && (
                  <button type="button" className="grid size-10 place-items-center rounded-full hover:bg-secondary" onClick={() => uploads.retry(u.key)} aria-label="Retry upload">
                    <RotateCcw className="size-4" />
                  </button>
                )}
                {(u.status === 'error' || u.status === 'done') && (
                  <button type="button" className="grid size-10 place-items-center rounded-full hover:bg-secondary" onClick={() => uploads.dismiss(u.key)} aria-label="Dismiss">
                    <X className="size-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </PanelSection>
      <PanelSection title={`Your photos (${all.length})`}>
        {all.length > 0 && (
          <Button variant="outline" size="sm" className="w-full" onClick={autofill}>
            <Wand2 /> Auto-fill empty frames
          </Button>
        )}
        {library.isLoading && <p className="text-xs text-muted-foreground">Loading your photos…</p>}
        {all.length === 0 && !library.isLoading && <p className="text-sm text-muted-foreground">Upload photos from your phone or computer to start.</p>}
        <ul className="grid grid-cols-3 gap-2">
          {all.map((a) => (
            <li key={a.id} className="group relative">
              <button
                type="button"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData(PHOTO_DRAG_TYPE, JSON.stringify(a));
                  e.dataTransfer.effectAllowed = 'copy';
                }}
                title="Click to place, or drag onto a frame"
                className="block aspect-square w-full cursor-grab overflow-hidden rounded-lg border border-border bg-muted active:cursor-grabbing"
                onClick={() => {
                  addAssets([a]);
                  placePhoto(a);
                  onPlaced?.();
                }}
                aria-label={`Place photo ${a.filename || ''}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={a.thumbUrl} alt="" loading="lazy" className="size-full object-cover" />
              </button>
              {used.has(a.id) && <span className="absolute left-1 top-1 rounded-full bg-primary/80 px-1.5 text-[10px] text-primary-foreground">Used</span>}
              {Math.min(a.width, a.height) < 1200 && (
                <span className="absolute bottom-1 left-1 rounded-full bg-warning/90 p-0.5 text-white" title="Low resolution for large frames">
                  <AlertTriangle className="size-3" />
                </span>
              )}
              <button
                type="button"
                className="absolute right-1 top-1 grid size-8 place-items-center rounded-full bg-card/90 opacity-100 shadow sm:opacity-0 sm:group-hover:opacity-100"
                onClick={() => remove(a)}
                aria-label="Delete photo"
              >
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      </PanelSection>
    </div>
  );
}

export function dpiFor(el: ImageElement, asset: AssetInfo | undefined): number | null {
  if (!asset) return null;
  return effectiveDpi(asset.width, asset.height, el.width, el.height, el.crop);
}
