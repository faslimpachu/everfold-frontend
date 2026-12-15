'use client';

import { bindingBox, findElement, panCrop, type DesignElement, type ImageElement } from '@cal/design-core';
import type Konva from 'konva';
import { Layers2, Minus, Plus, Scan } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Group, Layer, Rect, Stage, Text, Transformer } from 'react-konva';
import type { AssetInfo } from '@/types/api';
import { PageContent } from '../render/page-content';
import { PHOTO_DRAG_TYPE, placePhotoAt } from './photos-panel';
import { useFontsReady, usedFonts } from '../render/use-fonts-ready';
import { useEditor } from '../store/editor-store';

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const SNAP_MM = 2;

/** Screen-only guides; never printed. Remembered per browser. */
type GuideKey = 'trim' | 'bleed' | 'safe' | 'binding' | 'grid' | 'rulers' | 'smart';
const GUIDE_LABELS: Record<GuideKey, string> = { trim: 'Trim line', bleed: 'Bleed area', safe: 'Safe area', binding: 'Binding area', grid: 'Grid (10 mm)', rulers: 'Rulers', smart: 'Smart guides' };
const DEFAULT_GUIDES: Record<GuideKey, boolean> = { trim: true, bleed: true, safe: true, binding: true, grid: false, rulers: true, smart: true };
const GUIDES_KEY = 'everfold:canvas-guides';

function useGuideToggles() {
  const [view, setView] = useState(DEFAULT_GUIDES);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(GUIDES_KEY) ?? 'null') as Partial<Record<GuideKey, boolean>> | null;
      if (saved) setView((v) => ({ ...v, ...saved }));
    } catch {
      /* ignore unreadable preferences */
    }
  }, []);
  const toggle = useCallback((k: GuideKey) => {
    setView((v) => {
      const next = { ...v, [k]: !v[k] };
      try {
        localStorage.setItem(GUIDES_KEY, JSON.stringify(next));
      } catch {
        /* storage full or blocked: the toggle still works for this session */
      }
      return next;
    });
  }, []);
  return [view, toggle] as const;
}

function distance(a: Touch, b: Touch) {
  return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
}

export function EditorCanvas({ compact = false, designer = false }: { compact?: boolean; designer?: boolean }) {
  const doc = useEditor((s) => s.doc);
  const pageIndex = useEditor((s) => s.pageIndex);
  const selectedId = useEditor((s) => s.selectedId);
  const selectedIds = useEditor((s) => s.selectedIds);
  const [guides, setGuides] = useState<{ v: number[]; h: number[] }>({ v: [], h: [] });
  const [view, toggleGuide] = useGuideToggles();
  const [guidesOpen, setGuidesOpen] = useState(false);
  const cropMode = useEditor((s) => s.cropMode);
  const assets = useEditor((s) => s.assets);
  const holidays = useEditor((s) => s.holidays);
  const { select, setCropMode, updateElement, beginGesture, gestureUpdate, endGesture, setPage } = useEditor.getState();

  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const pressedInGroup = useRef<string | null>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const gesture = useRef<{ kind: 'pan' | 'crop' | 'pinch' | 'swipe' | null; x: number; y: number; dist: number; zoom: number; startX: number; panStart: { x: number; y: number } }>({
    kind: null,
    x: 0,
    y: 0,
    dist: 0,
    zoom: 1,
    startX: 0,
    panStart: { x: 0, y: 0 },
  });

  const fontsVersion = useFontsReady(doc ? usedFonts(doc) : []);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: Math.floor(entry.contentRect.width), height: Math.floor(entry.contentRect.height) });
    });
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  // Reset view when switching pages
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [pageIndex]);

  const page = doc?.pages[pageIndex];
  const b = doc?.page.bleedMm ?? 0;
  const W = doc?.page.widthMm ?? 1;
  const H = doc?.page.heightMm ?? 1;
  const pad = compact ? 16 : 40;
  const fit = size.width && size.height ? Math.min((size.width - pad) / (W + 2 * b), (size.height - pad) / (H + 2 * b)) : 1;
  const scale = fit * zoom;
  const originX = (size.width - (W + 2 * b) * scale) / 2 + b * scale + pan.x;
  const originY = (size.height - (H + 2 * b) * scale) / 2 + b * scale + pan.y;

  const assetUrl = useCallback((id: string) => assets[id]?.editorUrl ?? null, [assets]);
  const selected = useMemo<DesignElement | null>(() => (doc && selectedId ? findElement(doc, selectedId)?.element ?? null : null), [doc, selectedId]);

  // Attach transformer to the selected element
  useEffect(() => {
    const tr = trRef.current;
    const stage = stageRef.current;
    if (!tr || !stage) return;
    const page = doc?.pages[pageIndex];
    const ids = cropMode ? [] : selectedIds.filter((id) => page?.elements.some((e) => e.id === id && !e.locked && !e.hidden));
    tr.nodes(ids.map((id) => stage.findOne(`#${id}`)).filter((n): n is Konva.Node => Boolean(n)));
    tr.getLayer()?.batchDraw();
  }, [selected, selectedIds, cropMode, fontsVersion, scale, originX, originY, doc, pageIndex]);

  const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
  const setZoomAround = useCallback((next: number) => {
    const z = clampZoom(next);
    setZoom(z);
    if (z === 1) setPan({ x: 0, y: 0 });
  }, []);

  // Smart guides: snap edges/centres to the page, safe area and other elements
  const onDragMove = useCallback(
    (id: string, x: number, y: number) => {
      const el = doc && findElement(doc, id)?.element;
      const node = stageRef.current?.findOne(`#${id}`);
      if (!el || !node || el.rotation || useEditor.getState().selectedIds.length > 1 || !view.smart) return;
      const page = doc!.pages[pageIndex];
      const s = doc!.page.safeMm;
      const vLines = [0, W / 2, W, s, W - s];
      const hLines = [0, H / 2, H, s, H - s];
      const band = bindingBox(doc!.page);
      if (band) (doc!.page.bindingPosition === 'left' ? vLines : hLines).push(doc!.page.bindingPosition === 'left' ? band.width : band.height);
      for (const o of page?.elements ?? []) {
        if (o.id === id || o.hidden || o.rotation) continue;
        vLines.push(o.x, o.x + o.width / 2, o.x + o.width);
        hLines.push(o.y, o.y + o.height / 2, o.y + o.height);
      }
      const tol = Math.max(SNAP_MM / 2, 6 / scale);
      const snap = (pos: number, size: number, lines: number[]) => {
        for (const off of [0, size / 2, size]) {
          const hit = lines.find((l) => Math.abs(pos + off - l) < tol);
          if (hit !== undefined) return { pos: hit - off, line: hit };
        }
        return null;
      };
      const sx = snap(x, el.width, vLines);
      const sy = snap(y, el.height, hLines);
      if (sx) node.x(sx.pos);
      if (sy) node.y(sy.pos);
      setGuides({ v: sx ? [sx.line] : [], h: sy ? [sy.line] : [] });
    },
    [doc, pageIndex, W, H, scale, view.smart],
  );

  const onDragEnd = useCallback(
    (id: string, x: number, y: number) => {
      setGuides({ v: [], h: [] });
      const ids = useEditor.getState().selectedIds;
      if (ids.length > 1 && ids.includes(id)) {
        const stage = stageRef.current;
        useEditor.getState().commit((d) => {
          for (const p of d.pages)
            for (const e of p.elements) {
              const n = ids.includes(e.id) ? stage?.findOne(`#${e.id}`) : null;
              if (n) {
                e.x = Math.round(n.x() * 10) / 10;
                e.y = Math.round(n.y() * 10) / 10;
              }
            }
        });
        return;
      }
      updateElement(id, { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
    },
    [updateElement],
  );

  const onTransformEnd = useCallback(() => {
    const nodes = trRef.current?.nodes() ?? [];
    if (!nodes.length || !doc) return;
    const r = (v: number) => Math.round(v * 10) / 10;
    const updates = new Map(
      nodes.map((node) => {
        const el = findElement(doc, node.id())?.element;
        const sx = node.scaleX();
        const sy = node.scaleY();
        node.scaleX(1);
        node.scaleY(1);
        return [node.id(), el ? { x: r(node.x()), y: r(node.y()), width: Math.max(2, r(el.width * sx)), height: Math.max(2, r(el.height * sy)), rotation: r(node.rotation()) } : null] as const;
      }),
    );
    useEditor.getState().commit((d) => {
      for (const p of d.pages)
        p.elements = p.elements.map((e) => {
          const u = updates.get(e.id);
          return u ? ({ ...e, ...u } as typeof e) : e;
        });
    });
  }, [doc]);

  // --- pointer gestures on the stage: crop panning, view panning, pinch zoom, swipe pages
  const toMm = (dxPx: number) => dxPx / scale;
  const cropTarget = cropMode && selected?.type === 'image' && selected.assetId ? (selected as ImageElement) : null;
  const cropAsset = cropTarget?.assetId ? assets[cropTarget.assetId] : undefined;

  const onPointerDown = (e: Konva.KonvaEventObject<PointerEvent>) => {
    const target = e.target;
    const onBackground = target === stageRef.current || target.name() === 'page-bg' || target.name() === 'backdrop';
    const g = gesture.current;
    g.x = e.evt.clientX;
    g.y = e.evt.clientY;
    g.startX = e.evt.clientX;
    if (cropTarget) {
      g.kind = 'crop';
      beginGesture();
      return;
    }
    if (onBackground) {
      select(null);
      g.kind = zoom > 1 ? 'pan' : 'swipe';
      g.panStart = { ...pan };
    } else {
      g.kind = null;
    }
  };

  const onPointerMove = (e: Konva.KonvaEventObject<PointerEvent>) => {
    const g = gesture.current;
    if (g.kind === 'pinch') return;
    const dx = e.evt.clientX - g.x;
    const dy = e.evt.clientY - g.y;
    if (g.kind === 'crop' && cropTarget && cropAsset) {
      g.x = e.evt.clientX;
      g.y = e.evt.clientY;
      const crop = panCrop(cropTarget.crop, toMm(dx), toMm(dy), cropAsset.editorWidth, cropAsset.editorHeight, cropTarget.width, cropTarget.height);
      gestureUpdate(cropTarget.id, { crop });
    } else if (g.kind === 'pan') {
      setPan({ x: g.panStart.x + (e.evt.clientX - g.startX), y: g.panStart.y + (e.evt.clientY - g.y) });
    }
  };

  const onPointerUp = (e: Konva.KonvaEventObject<PointerEvent>) => {
    const g = gesture.current;
    if (g.kind === 'crop') endGesture();
    if (g.kind === 'swipe' && doc) {
      const dx = e.evt.clientX - g.startX;
      if (Math.abs(dx) > 70 && Math.abs(e.evt.clientY - g.y) < 60) setPage(pageIndex + (dx < 0 ? 1 : -1));
    }
    g.kind = null;
  };

  // Two-finger pinch: zoom the photo in crop mode, otherwise zoom the view
  const onTouchStart = (e: Konva.KonvaEventObject<TouchEvent>) => {
    const t = e.evt.touches;
    if (t.length === 2 && t[0] && t[1]) {
      const g = gesture.current;
      if (g.kind === 'crop') endGesture();
      g.kind = 'pinch';
      g.dist = distance(t[0], t[1]);
      g.zoom = cropTarget ? cropTarget.crop.zoom : zoom;
      if (cropTarget) beginGesture();
    }
  };
  const onTouchMove = (e: Konva.KonvaEventObject<TouchEvent>) => {
    const t = e.evt.touches;
    const g = gesture.current;
    if (g.kind !== 'pinch' || t.length !== 2 || !t[0] || !t[1]) return;
    e.evt.preventDefault();
    const ratio = distance(t[0], t[1]) / (g.dist || 1);
    if (cropTarget) gestureUpdate(cropTarget.id, { crop: { ...cropTarget.crop, zoom: Math.min(10, Math.max(1, g.zoom * ratio)) } });
    else setZoomAround(g.zoom * ratio);
  };
  const onTouchEnd = (e: Konva.KonvaEventObject<TouchEvent>) => {
    const g = gesture.current;
    if (g.kind === 'pinch' && e.evt.touches.length < 2) {
      if (cropTarget) endGesture();
      g.kind = null;
    }
  };

  const onWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    if (!e.evt.ctrlKey && !cropTarget) return;
    e.evt.preventDefault();
    const factor = e.evt.deltaY < 0 ? 1.08 : 1 / 1.08;
    if (cropTarget) updateElement(cropTarget.id, { crop: { ...cropTarget.crop, zoom: Math.min(10, Math.max(1, cropTarget.crop.zoom * factor)) } }, 'crop-zoom');
    else setZoomAround(zoom * factor);
  };

  // Keyboard shortcuts (desktop)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target as HTMLElement)?.isContentEditable) return;
      const s = useEditor.getState();
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) s.redo();
        else s.undo();
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        s.redo();
      } else if (e.key === 'Escape') {
        if (s.cropMode) s.setCropMode(false);
        else s.select(null);
      } else if (mod && e.key.toLowerCase() === 'c') {
        s.copySelection();
      } else if (mod && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        s.paste();
      } else if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        s.duplicateSelection();
      } else if (mod && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        if (e.shiftKey) s.ungroupSelection();
        else s.groupSelection();
      } else if (mod && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        const page = s.doc?.pages[s.pageIndex];
        if (page) s.selectMany(page.elements.filter((el) => !el.locked && !el.hidden).map((el) => el.id));
      } else if (e.key === ']' || e.key === '[') {
        e.preventDefault();
        s.moveSelection(e.key === ']' ? (mod ? 'front' : 'forward') : mod ? 'back' : 'backward');
      } else if (s.selectedIds.length && (e.key === 'Delete' || e.key === 'Backspace')) {
        e.preventDefault();
        s.deleteSelection();
      } else if (s.selectedId && e.key.startsWith('Arrow') && !e.altKey) {
        // Alt+arrows belong to the Layers list (reorder), never to nudging
        const el = s.doc && findElement(s.doc, s.selectedId)?.element;
        if (!el || el.locked) return;
        e.preventDefault();
        const step = e.shiftKey ? 5 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        s.updateElement(el.id, { x: el.x + dx, y: el.y + dy }, 'nudge');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!doc || !page) return <div ref={containerRef} className="h-full w-full" />;

  const s = doc.page.safeMm;
  const bind = bindingBox(doc.page);
  const rotateEnabled = selected?.type !== 'calendarGrid';
  const anchorSize = compact ? 16 : 10;

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full touch-none select-none overflow-hidden"
      data-testid="editor-canvas"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(PHOTO_DRAG_TYPE)) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
        }
      }}
      onDrop={(e) => {
        const raw = e.dataTransfer.getData(PHOTO_DRAG_TYPE);
        const box = containerRef.current?.getBoundingClientRect();
        if (!raw || !box) return;
        e.preventDefault();
        placePhotoAt(JSON.parse(raw) as AssetInfo, (e.clientX - box.left - originX) / scale, (e.clientY - box.top - originY) / scale);
      }}
    >
      {size.width > 0 && (
        <Stage
          ref={stageRef}
          width={size.width}
          height={size.height}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={onPointerUp}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          onWheel={onWheel}
        >
          <Layer>
            <Rect name="backdrop" width={size.width} height={size.height} fill="transparent" />
            <Group name="page-root" x={originX} y={originY} scaleX={scale} scaleY={scale}>
              <Rect x={-b} y={-b} width={W + 2 * b} height={H + 2 * b} fill="#000" opacity={0.08} shadowBlur={24 / scale} listening={false} />
              <PageContent
                key={fontsVersion}
                doc={doc}
                page={page}
                assetUrl={assetUrl}
                holidays={holidays}
                mode="edit"
                events={{
                  onSelect: (id, e) => {
                    e.cancelBubble = true;
                    if (cropMode && id !== selectedId) setCropMode(false);
                    const shift = (e.evt as MouseEvent).shiftKey;
                    if (!shift && selectedIds.includes(id) && selectedIds.length > 1) {
                      // Keep the group for dragging, but the pressed member becomes the target (e.g. for a photo);
                      // releasing without a drag drills into it (see onClickSelect).
                      pressedInGroup.current = id;
                      useEditor.getState().focus(id);
                      return;
                    }
                    pressedInGroup.current = null;
                    select(id, { additive: shift });
                  },
                  onClickSelect: (id) => {
                    // Second click on a member of an already-selected group (photo grid, grouped frames): select just that member.
                    if (pressedInGroup.current === id) select(id, { ignoreGroup: true });
                    pressedInGroup.current = null;
                  },
                  onDblTap: (id) => {
                    const el = findElement(doc, id)?.element;
                    if (el?.type === 'image' && el.assetId) setCropMode(true);
                  },
                  draggableId: selectedId,
                  draggableIds: selectedIds,
                  cropTargetId: cropTarget?.id ?? null,
                  onDragMove,
                  onDragEnd,
                }}
              />
              {/* Bleed shading, trim, safe area, binding band and grid (screen only, each switchable) */}
              <Group listening={false} name="guides">
                {view.grid &&
                  Array.from({ length: Math.floor(W / 10) + 1 }, (_, i) => i * 10).map((mm) => <Rect key={`gx${mm}`} x={mm} y={0} width={0.4 / scale} height={H} fill="#2F5BEA" opacity={mm % 50 === 0 ? 0.22 : 0.1} />)}
                {view.grid &&
                  Array.from({ length: Math.floor(H / 10) + 1 }, (_, i) => i * 10).map((mm) => <Rect key={`gy${mm}`} x={0} y={mm} width={W} height={0.4 / scale} fill="#2F5BEA" opacity={mm % 50 === 0 ? 0.22 : 0.1} />)}
                {view.bleed && (
                  <>
                    <Rect x={-b} y={-b} width={W + 2 * b} height={b} fill="#FFFFFF" opacity={0.55} />
                    <Rect x={-b} y={H} width={W + 2 * b} height={b} fill="#FFFFFF" opacity={0.55} />
                    <Rect x={-b} y={0} width={b} height={H} fill="#FFFFFF" opacity={0.55} />
                    <Rect x={W} y={0} width={b} height={H} fill="#FFFFFF" opacity={0.55} />
                    <Rect x={-b} y={-b} width={W + 2 * b} height={H + 2 * b} stroke="#D6336C" strokeWidth={0.6 / scale} dash={[2 / scale, 3 / scale]} opacity={0.45} />
                  </>
                )}
                {view.binding && bind && (
                  <>
                    <Rect x={bind.x} y={bind.y} width={bind.width} height={bind.height} fill="#B49A68" opacity={0.16} />
                    <Rect
                      x={doc.page.bindingPosition === 'left' ? bind.width : 0}
                      y={doc.page.bindingPosition === 'left' ? 0 : bind.height}
                      width={doc.page.bindingPosition === 'left' ? 0.6 / scale : W}
                      height={doc.page.bindingPosition === 'left' ? H : 0.6 / scale}
                      fill="#B49A68"
                      opacity={0.8}
                    />
                    <Text x={bind.x + 2} y={bind.y + 1.5} text="Binding area. Keep text and dates below" fontSize={Math.max(2.2, 10 / scale)} fill="#7A6236" fontFamily="Manrope" />
                  </>
                )}
                {view.trim && <Rect width={W} height={H} stroke="#0E1525" strokeWidth={0.6 / scale} opacity={0.35} />}
                {view.safe && <Rect x={s} y={s} width={W - 2 * s} height={H - 2 * s} stroke="#2F5BEA" strokeWidth={0.8 / scale} dash={[4 / scale, 4 / scale]} opacity={0.5} />}
                {view.smart && guides.v.map((gx, i) => (
                  <Rect key={`gv${i}`} x={gx} y={-b} width={0.6 / scale} height={H + 2 * b} fill="#D6336C" />
                ))}
                {view.smart && guides.h.map((gy, i) => (
                  <Rect key={`gh${i}`} x={-b} y={gy} width={W + 2 * b} height={0.6 / scale} fill="#D6336C" />
                ))}
                {cropTarget && (
                  <Rect x={cropTarget.x} y={cropTarget.y} width={cropTarget.width} height={cropTarget.height} rotation={cropTarget.rotation} stroke="#2F5BEA" strokeWidth={2 / scale} dash={[6 / scale, 4 / scale]} />
                )}
              </Group>
            </Group>
            <Transformer
              ref={trRef}
              rotateEnabled={rotateEnabled}
              keepRatio={false}
              anchorSize={anchorSize}
              anchorCornerRadius={anchorSize / 2}
              borderStroke="#2F5BEA"
              anchorStroke="#2F5BEA"
              anchorFill="#FFFFFF"
              rotateAnchorOffset={compact ? 28 : 22}
              enabledAnchors={['top-left', 'top-right', 'bottom-left', 'bottom-right', 'middle-left', 'middle-right', 'top-center', 'bottom-center']}
              boundBoxFunc={(oldBox, newBox) => (Math.abs(newBox.width) < 12 || Math.abs(newBox.height) < 12 ? oldBox : newBox)}
              onTransformEnd={onTransformEnd}
            />
          </Layer>
          {designer && view.rulers && (
            <Layer listening={false}>
              <Rect width={size.width} height={18} fill="#F2EDE5" />
              <Rect width={18} height={size.height} fill="#F2EDE5" />
              {Array.from({ length: Math.ceil(W / 5) + 1 }, (_, i) => i * 5).map((mm) => (
                <Rect key={`rx${mm}`} x={originX + mm * scale} y={mm % 50 === 0 ? 4 : mm % 10 === 0 ? 10 : 14} width={1} height={mm % 50 === 0 ? 14 : mm % 10 === 0 ? 8 : 4} fill="#8A8075" />
              ))}
              {Array.from({ length: Math.ceil(H / 5) + 1 }, (_, i) => i * 5).map((mm) => (
                <Rect key={`ry${mm}`} y={originY + mm * scale} x={mm % 50 === 0 ? 4 : mm % 10 === 0 ? 10 : 14} height={1} width={mm % 50 === 0 ? 14 : mm % 10 === 0 ? 8 : 4} fill="#8A8075" />
              ))}
              {Array.from({ length: Math.floor(W / 50) + 1 }, (_, i) => i * 50).map((mm) => (
                <Text key={`tx${mm}`} x={originX + mm * scale + 3} y={2} text={String(mm)} fontSize={9} fill="#5E554C" fontFamily="Manrope" />
              ))}
            </Layer>
          )}
        </Stage>
      )}
      <div className="pointer-events-none absolute right-3 top-3 flex flex-col items-end gap-1.5">
        <div className="pointer-events-auto flex flex-col overflow-hidden rounded-full border border-border bg-card/95 shadow-card">
          <button type="button" className="grid size-11 place-items-center hover:bg-secondary" aria-label="Zoom in" onClick={() => setZoomAround(zoom * 1.25)}>
            <Plus className="size-4" />
          </button>
          <button type="button" className="grid size-11 place-items-center text-[10px] font-semibold tabular-nums hover:bg-secondary" aria-label="Fit page" title="Fit page" onClick={() => setZoomAround(1)}>
            {designer ? `${Math.round(zoom * 100)}%` : <Scan className="size-4" />}
          </button>
          <button type="button" className="grid size-11 place-items-center hover:bg-secondary" aria-label="Zoom out" onClick={() => setZoomAround(zoom / 1.25)}>
            <Minus className="size-4" />
          </button>
        </div>
        <button
          type="button"
          className={`pointer-events-auto grid size-11 place-items-center rounded-full border border-border shadow-card ${guidesOpen ? 'bg-foreground text-background' : 'bg-card/95 hover:bg-secondary'}`}
          aria-label="Guides"
          aria-expanded={guidesOpen}
          title="Guides"
          data-testid="guides-toggle"
          onClick={() => setGuidesOpen((o) => !o)}
        >
          <Layers2 className="size-4" />
        </button>
        {guidesOpen && (
          <div className="pointer-events-auto w-48 rounded-xl border border-border bg-card/95 p-1.5 text-sm shadow-card backdrop-blur" role="group" aria-label="Canvas guides">
            {(Object.keys(GUIDE_LABELS) as GuideKey[])
              .filter((k) => (k === 'rulers' ? designer : k === 'binding' ? Boolean(bind) : true))
              .map((k) => (
                <label key={k} className="flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-lg px-2.5 hover:bg-secondary">
                  <input type="checkbox" className="size-4 accent-[#182B3A]" checked={view[k]} onChange={() => toggleGuide(k)} data-testid={`guide-${k}`} />
                  {GUIDE_LABELS[k]}
                </label>
              ))}
            <p className="px-2.5 pb-1 pt-1.5 text-[11px] leading-snug text-muted-foreground">Guides are never printed.</p>
          </div>
        )}
      </div>
      {cropTarget && (
        <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center">
          <span className="rounded-full bg-primary px-3 py-1.5 text-xs text-primary-foreground shadow-card">Drag to reposition · pinch to zoom</span>
        </div>
      )}
    </div>
  );
}

export default EditorCanvas;
