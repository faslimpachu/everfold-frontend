'use client';

/**
 * Preview renderer: draws one design page in millimetre units inside a Konva Group.
 * Mirrors the production renderer (apps/api/apps/fulfillment/renderer/pdf.py):
 * same geometry helpers, same fonts, same crop math, same calendar primitives.
 */
import {
  adjustPixel,
  computeCropRect,
  isAdjusted,
  shapePolygon,
  computeGridPrimitives,
  patternPrimitives,
  ptToMm,
  resolveText,
  fitSingleLineSize,
  SINGLE_LINE_BINDINGS,
  type CalendarGridElement,
  type DesignDocument,
  type DesignElement,
  type DesignPage,
  type GraphicElement,
  type GridPrimitive,
  type HolidayMark,
  holidayOptions,
  type ImageElement,
  type PatternElement,
  type ShapeElement,
  type TextElement,
} from '@cal/design-core';
import type Konva from 'konva';
import { memo, useMemo, useSyncExternalStore } from 'react';
import { Ellipse, Group, Image as KImage, Line, Path, Rect, Shape, Text, Circle } from 'react-konva';
import { adjustedSource, sourceSize, subscribeImages } from './image-cache';

export type RenderMode = 'edit' | 'preview';

export interface AssetLookup {
  /** asset id → editor image URL */
  (assetId: string): string | null;
}

export interface ElementEvents {
  onSelect?: (id: string, e: Konva.KonvaEventObject<Event>) => void;
  onDblTap?: (id: string) => void;
  /** A press that ended without dragging (Konva skips click after a drag). */
  onClickSelect?: (id: string, e: Konva.KonvaEventObject<Event>) => void;
  draggableId?: string | null;
  draggableIds?: string[];
  onDragEnd?: (id: string, x: number, y: number) => void;
  onDragMove?: (id: string, x: number, y: number) => void;
  cropTargetId?: string | null;
}

function useImageTick() {
  return useSyncExternalStore(subscribeImages, () => imageTick, () => 0);
}
let imageTick = 0;
subscribeImages(() => {
  imageTick++;
});

const PLACEHOLDER_FILL = '#EDE6DB';

function ImageContent({ el, assetUrl, mode, sampleUrl }: { el: ImageElement; assetUrl: string | null; mode: RenderMode; sampleUrl?: string | null }) {
  useImageTick();
  const url = assetUrl ?? sampleUrl ?? null;
  const adj = isAdjusted(el.adjust) ? el.adjust : null;
  const src = url ? adjustedSource(url, el.crop.rotate, adj, (r, g, b) => adjustPixel(r, g, b, adj!)) : null;
  const clip = (ctx: Konva.Context) => {
    const r = Math.min(el.cornerRadius, el.width / 2, el.height / 2);
    const poly = shapePolygon(el.mask ?? 'rect', el.width, el.height);
    ctx.beginPath();
    if (poly) {
      ctx.moveTo(poly[0]!, poly[1]!);
      for (let i = 2; i < poly.length; i += 2) ctx.lineTo(poly[i]!, poly[i + 1]!);
    } else if (el.mask === 'circle' || el.mask === 'ellipse') {
      ctx.ellipse(el.width / 2, el.height / 2, el.width / 2, el.height / 2, 0, 0, Math.PI * 2);
    } else if (r > 0) {
      ctx.moveTo(r, 0);
      ctx.arcTo(el.width, 0, el.width, el.height, r);
      ctx.arcTo(el.width, el.height, 0, el.height, r);
      ctx.arcTo(0, el.height, 0, 0, r);
      ctx.arcTo(0, 0, el.width, 0, r);
    } else {
      ctx.rect(0, 0, el.width, el.height);
    }
    ctx.closePath();
  };
  if (!src) {
    if (mode === 'preview' && !url) return null; // empty frames print blank
    return (
      <Group clipFunc={clip}>
        <Rect width={el.width} height={el.height} fill={PLACEHOLDER_FILL} />
        {mode === 'edit' && !url && (
          <Text
            text={'+ Add photo'}
            width={el.width}
            y={el.height / 2 - ptToMm(Math.min(14, el.width * 0.6)) / 2}
            align="center"
            fontSize={ptToMm(Math.min(14, el.width * 0.6))}
            fontFamily="Inter"
            fill="#8A8075"
            listening={false}
          />
        )}
      </Group>
    );
  }
  const size = sourceSize(src);
  const crop = computeCropRect(size.width, size.height, el.width, el.height, el.crop);
  return (
    <Group clipFunc={clip}>
      <KImage
        image={src}
        width={el.width}
        height={el.height}
        crop={{ x: crop.x, y: crop.y, width: crop.width, height: crop.height }}
        scaleX={el.flipX ? -1 : 1}
        scaleY={el.flipY ? -1 : 1}
        x={el.flipX ? el.width : 0}
        y={el.flipY ? el.height : 0}
      />
      {el.borderColor && el.borderWidth > 0 && (
        <Rect width={el.width} height={el.height} stroke={el.borderColor} strokeWidth={el.borderWidth} cornerRadius={el.cornerRadius} listening={false} />
      )}
    </Group>
  );
}

function TextContent({ el, page, doc }: { el: TextElement; page: DesignPage; doc: DesignDocument }) {
  const text = resolveText(el, page, doc);
  const outline = el.strokeColor && (el.strokeWidth ?? 0) > 0;
  // Month names, years…: always one line: shrink to the box instead of breaking the word (same as the PDF).
  const singleLine = el.binding !== null && SINGLE_LINE_BINDINGS.includes(el.binding);
  const sizePt = singleLine ? fitSingleLineSize(text, el.fontFamily, el.fontWeight, el.fontSize, el.letterSpacing, el.width) : el.fontSize;
  return (
    <>
      {el.backgroundColor && <Rect width={el.width} height={el.height} fill={el.backgroundColor} listening={false} />}
      <Text
        text={text}
        width={el.width}
        fontFamily={el.fontFamily}
        fontStyle={el.fontWeight === 'bold' ? 'bold' : 'normal'}
        fontSize={ptToMm(sizePt)}
        fill={el.color}
        fillEnabled={!(el.hollow && outline)}
        stroke={outline ? el.strokeColor! : undefined}
        strokeWidth={outline ? el.strokeWidth : 0}
        fillAfterStrokeEnabled
        align={el.align}
        lineHeight={el.lineHeight}
        letterSpacing={ptToMm(el.letterSpacing)}
        wrap={singleLine ? 'none' : 'word'}
        listening={false}
      />
    </>
  );
}

/**
 * One Konva shape for the whole pattern: bounds = the element box (correct selection handles), clipped
 * drawing, and far fewer nodes than one per tile. Draws the same primitives as the PDF renderer.
 */
function PatternContent({ el }: { el: PatternElement }) {
  const prims = useMemo(
    () => patternPrimitives({ ...el, pattern: el.pattern, width: el.width, height: el.height }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [el.pattern, el.width, el.height, el.scale, el.density, el.angle, el.color, el.background, el.lineWidth, el.motif, el.seed],
  );
  const motif = useMemo(() => (el.motif && typeof Path2D !== 'undefined' ? new Path2D(el.motif.path) : null), [el.motif]);
  return (
    <Shape
      width={el.width}
      height={el.height}
      listening={false}
      perfectDrawEnabled={false}
      sceneFunc={(konvaCtx) => {
        const ctx = (konvaCtx as unknown as { _context: CanvasRenderingContext2D })._context;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, el.width, el.height);
        ctx.clip();
        for (const p of prims) {
          if (p.kind === 'rect') {
            ctx.fillStyle = p.fill;
            ctx.fillRect(p.x, p.y, p.w, p.h);
          } else if (p.kind === 'circle') {
            ctx.beginPath();
            ctx.arc(p.cx, p.cy, p.r, 0, Math.PI * 2);
            if (p.fill) {
              ctx.fillStyle = p.fill;
              ctx.fill();
            }
            if (p.stroke) {
              ctx.strokeStyle = p.stroke;
              ctx.lineWidth = p.sw;
              ctx.stroke();
            }
          } else if (p.kind === 'poly') {
            ctx.beginPath();
            ctx.moveTo(p.pts[0]!, p.pts[1]!);
            for (let i = 2; i < p.pts.length; i += 2) ctx.lineTo(p.pts[i]!, p.pts[i + 1]!);
            if (p.closed) ctx.closePath();
            if (p.fill) {
              ctx.fillStyle = p.fill;
              ctx.fill();
            }
            if (p.stroke) {
              ctx.strokeStyle = p.stroke;
              ctx.lineWidth = p.sw;
              ctx.stroke();
            }
          } else if (p.kind === 'path' && motif) {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.scale(p.sx, p.sy);
            ctx.fillStyle = p.fill;
            ctx.fill(motif, 'evenodd');
            ctx.restore();
          }
        }
        ctx.restore();
      }}
    />
  );
}

function primitiveNode(p: GridPrimitive, i: number) {
  switch (p.kind) {
    case 'rect':
      return <Rect key={i} x={p.x} y={p.y} width={p.width} height={p.height} fill={p.fill} listening={false} />;
    case 'line':
      return <Line key={i} points={[p.x1, p.y1, p.x2, p.y2]} stroke={p.stroke} strokeWidth={p.strokeWidth} listening={false} />;
    case 'circle':
      return <Circle key={i} x={p.cx} y={p.cy} radius={p.r} fill={p.fill ?? undefined} stroke={p.stroke ?? undefined} strokeWidth={p.strokeWidth} listening={false} />;
    case 'roundRect':
      return (
        <Rect key={i} x={p.x} y={p.y} width={p.width} height={p.height} cornerRadius={p.radius} fill={p.fill ?? undefined} stroke={p.stroke ?? undefined} strokeWidth={p.strokeWidth} listening={false} />
      );
    case 'text': {
      const size = ptToMm(p.fontSizePt);
      const centerY = p.vAlign === 'middle' ? p.y + p.height / 2 : p.y + size / 2;
      return (
        <Text
          key={i}
          x={p.x}
          y={centerY - size / 2}
          width={p.width}
          text={p.text}
          align={p.align}
          fontFamily={p.fontFamily}
          fontStyle={p.fontWeight === 'bold' ? 'bold' : 'normal'}
          fontSize={size}
          lineHeight={1}
          fill={p.color}
          wrap="none"
          listening={false}
        />
      );
    }
  }
}

function GridContent({ el, doc, holidays }: { el: CalendarGridElement; doc: DesignDocument; holidays: HolidayMark[] }) {
  const prims = useMemo(
    () =>
      computeGridPrimitives(el, {
        year: doc.calendar.year,
        weekStart: doc.calendar.weekStart,
        locale: doc.calendar.locale,
        weekendDays: doc.calendar.weekendDays,
        events: doc.events,
        holidays,
        holidayDisplay: { showNames: holidayOptions(doc.calendar).showNames, highlight: holidayOptions(doc.calendar).highlight },
      }),
    [el, doc.calendar, doc.events, holidays],
  );
  return <>{prims.map(primitiveNode)}</>;
}

function GraphicContent({ el }: { el: GraphicElement }) {
  return (
    <Path
      data={el.path}
      scaleX={el.width / el.viewBox[0]}
      scaleY={el.height / el.viewBox[1]}
      fill={el.fill ?? undefined}
      stroke={el.stroke ?? undefined}
      strokeWidth={el.stroke ? (el.strokeWidth * el.viewBox[0]) / el.width : 0}
      fillRule="evenodd"
      listening={false}
    />
  );
}

function ShapeContent({ el }: { el: ShapeElement }) {
  const poly = shapePolygon(el.shape, el.width, el.height, el.sides ?? 6);
  if (poly) return <Line points={poly} closed fill={el.fill ?? undefined} stroke={el.stroke ?? undefined} strokeWidth={el.strokeWidth} />;
  if (el.shape === 'ellipse')
    return <Ellipse x={el.width / 2} y={el.height / 2} radiusX={el.width / 2} radiusY={el.height / 2} fill={el.fill ?? undefined} stroke={el.stroke ?? undefined} strokeWidth={el.strokeWidth} />;
  if (el.shape === 'line')
    return <Line points={[0, el.height / 2, el.width, el.height / 2]} stroke={el.stroke ?? el.fill ?? '#000000'} strokeWidth={Math.max(0.1, el.strokeWidth || 0.3)} />;
  return <Rect width={el.width} height={el.height} fill={el.fill ?? undefined} stroke={el.stroke ?? undefined} strokeWidth={el.strokeWidth} cornerRadius={el.cornerRadius} />;
}

export interface PageContentProps {
  doc: DesignDocument;
  page: DesignPage;
  assetUrl: (assetId: string) => string | null;
  holidays: HolidayMark[];
  mode: RenderMode;
  /** Marketing previews: fill empty frames with sample artwork */
  sampleFor?: (index: number) => string | null;
  events?: ElementEvents;
  fontsVersion?: number;
}

function ElementNode({ el, props, imageIndex }: { el: DesignElement; props: PageContentProps; imageIndex: number }) {
  const ev = props.events;
  const draggable = (ev?.draggableIds ? ev.draggableIds.includes(el.id) : ev?.draggableId === el.id) && !el.locked && ev?.cropTargetId !== el.id;
  return (
    <Group
      id={el.id}
      name="element"
      x={el.x}
      y={el.y}
      rotation={el.rotation}
      opacity={el.opacity}
      draggable={draggable}
      onMouseDown={(e) => ev?.onSelect?.(el.id, e)}
      onTouchStart={(e) => ev?.onSelect?.(el.id, e)}
      onClick={(e) => ev?.onClickSelect?.(el.id, e)}
      onTap={(e) => ev?.onClickSelect?.(el.id, e)}
      onDblClick={() => ev?.onDblTap?.(el.id)}
      onDblTap={() => ev?.onDblTap?.(el.id)}
      onDragMove={(e) => ev?.onDragMove?.(el.id, e.target.x(), e.target.y())}
      onDragEnd={(e) => ev?.onDragEnd?.(el.id, e.target.x(), e.target.y())}
    >
      {/* Hit/size box (also what the transformer measures) */}
      <Rect name="hitbox" width={el.width} height={el.height} fill="transparent" listening={Boolean(ev)} />
      {el.type === 'image' && (
        <ImageContent
          el={el}
          mode={props.mode}
          assetUrl={el.assetId ? props.assetUrl(el.assetId) : null}
          sampleUrl={!el.assetId && props.sampleFor ? props.sampleFor(imageIndex) : null}
        />
      )}
      {el.type === 'text' && <TextContent el={el} page={props.page} doc={props.doc} />}
      {el.type === 'calendarGrid' && <GridContent el={el} doc={props.doc} holidays={props.holidays} />}
      {el.type === 'shape' && <ShapeContent el={el} />}
      {el.type === 'graphic' && <GraphicContent el={el} />}
      {el.type === 'pattern' && <PatternContent el={el} />}
    </Group>
  );
}

/** All elements of a page, in document z-order. Coordinates in mm, origin at trim top-left. */
export const PageContent = memo(function PageContent(props: PageContentProps) {
  const { doc, page, mode } = props;
  const b = doc.page.bleedMm;
  let imageCounter = 0;
  return (
    <Group
      clipFunc={(ctx) => {
        ctx.rect(mode === 'preview' ? 0 : -b, mode === 'preview' ? 0 : -b, doc.page.widthMm + (mode === 'preview' ? 0 : 2 * b), doc.page.heightMm + (mode === 'preview' ? 0 : 2 * b));
      }}
    >
      <Rect x={-b} y={-b} width={doc.page.widthMm + 2 * b} height={doc.page.heightMm + 2 * b} fill={page.background} name="page-bg" />
      {page.elements.map((el) => {
        if (el.hidden) return null;
        const idx = el.type === 'image' ? imageCounter++ : -1;
        return <ElementNode key={el.id} el={el} props={props} imageIndex={idx} />;
      })}
    </Group>
  );
});
