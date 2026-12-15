'use client';

import type { DesignDocument, HolidayMark } from '@cal/design-core';
import type Konva from 'konva';
import { forwardRef } from 'react';
import { Group, Layer, Stage } from 'react-konva';
import { PageContent } from './page-content';
import { useFontsReady, usedFonts } from './use-fonts-ready';

export interface PagePreviewProps {
  doc: DesignDocument;
  pageIndex: number;
  /** CSS pixel width of the rendered page (trim size) */
  width: number;
  assetUrl?: (assetId: string) => string | null;
  holidays?: HolidayMark[];
  sampleFor?: (index: number) => string | null;
  pixelRatio?: number;
  className?: string;
}

const noAsset = () => null;


/** Static, non-interactive render of one page, thumbnails, template cards, full preview. */
const PagePreview = forwardRef<Konva.Stage, PagePreviewProps>(function PagePreview(
  { doc, pageIndex, width, assetUrl = noAsset, holidays = [], sampleFor, pixelRatio, className },
  ref,
) {
  const fontsVersion = useFontsReady(usedFonts(doc));
  const page = doc.pages[pageIndex];
  if (!page) return null;
  // Each page starts further along the sample set, so month previews don't all repeat the same photo.
  const pageSample = sampleFor ? (i: number) => sampleFor(i + pageIndex * 3) : undefined;
  const scale = width / doc.page.widthMm;
  const height = Math.round(doc.page.heightMm * scale);
  return (
    <Stage ref={ref} width={width} height={height} listening={false} pixelRatio={pixelRatio} className={className}>
      <Layer listening={false}>
        <Group scaleX={scale} scaleY={scale}>
          <PageContent key={fontsVersion} doc={doc} page={page} assetUrl={assetUrl} holidays={holidays} mode="preview" sampleFor={pageSample} />
        </Group>
      </Layer>
    </Stage>
  );
});

export default PagePreview;
