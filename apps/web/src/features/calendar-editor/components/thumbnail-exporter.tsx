'use client';

import type { DesignDocument, HolidayMark } from '@cal/design-core';
import type Konva from 'konva';
import { useEffect, useRef, useState } from 'react';
import { loadImage, imageFailed } from '../render/image-cache';
import PagePreview from '../render/page-preview';

const THUMB_WIDTH = 480;

function pageImageUrls(doc: DesignDocument, pageIndex: number, assetUrl: (id: string) => string | null): string[] {
  const page = doc.pages[pageIndex];
  if (!page) return [];
  return page.elements.flatMap((e) => (e.type === 'image' && e.assetId ? [assetUrl(e.assetId)] : [])).filter((u): u is string => Boolean(u));
}

/**
 * Renders each page offscreen with the preview renderer and returns JPEG blobs. These are
 * display thumbnails only (cart, account, admin review), never print files.
 */
export function ThumbnailExporter({
  doc,
  assetUrl,
  holidays,
  onDone,
}: {
  doc: DesignDocument;
  assetUrl: (id: string) => string | null;
  holidays: HolidayMark[];
  onDone: (blobs: Blob[]) => void;
}) {
  const [index, setIndex] = useState(0);
  const blobs = useRef<Blob[]>([]);
  const stageRef = useRef<Konva.Stage>(null);

  useEffect(() => {
    let cancelled = false;
    const urls = pageImageUrls(doc, index, assetUrl);
    const started = Date.now();
    const tick = async () => {
      if (cancelled) return;
      const ready = urls.every((u) => loadImage(u) || imageFailed(u));
      if (!ready && Date.now() - started < 8000) {
        setTimeout(tick, 120);
        return;
      }
      await document.fonts.ready;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const stage = stageRef.current;
      if (!stage || cancelled) return;
      stage.batchDraw();
      const blob = await new Promise<Blob | null>((resolve) =>
        stage.toBlob({ mimeType: 'image/jpeg', quality: 0.82, pixelRatio: 1, callback: (b) => resolve(b as Blob | null) }),
      );
      if (blob) blobs.current[index] = blob;
      if (index + 1 < doc.pages.length) setIndex(index + 1);
      else onDone(blobs.current.filter(Boolean));
    };
    const t = setTimeout(tick, 60);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [index]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div aria-hidden className="pointer-events-none fixed -left-[10000px] top-0 opacity-0">
      <PagePreview ref={stageRef} doc={doc} pageIndex={index} width={THUMB_WIDTH} assetUrl={assetUrl} holidays={holidays} pixelRatio={1} />
    </div>
  );
}
