'use client';

import { findElement, type DesignElement, type GraphicElement, type ImageElement, type MaskShape, type PatternElement, type PatternKind, type ShapeElement, type TextElement } from '@cal/design-core';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  FlipHorizontal2,
  FlipVertical2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/form-controls';
import { ColorSwatches, PanelSection, Slider } from '@/features/calendar-editor/components/controls';
import { useEditor } from '@/features/calendar-editor/store/editor-store';
import { cn } from '@/lib/utils';

const MASKS: { value: MaskShape; label: string }[] = [
  { value: 'rect', label: 'Rectangle' },
  { value: 'circle', label: 'Circle' },
  { value: 'ellipse', label: 'Oval' },
  { value: 'arch', label: 'Arch' },
  { value: 'hexagon', label: 'Hexagon' },
  { value: 'diamond', label: 'Diamond' },
  { value: 'star', label: 'Star' },
  { value: 'triangle', label: 'Triangle' },
];

const upd = (id: string, patch: Partial<DesignElement>, key?: string) => useEditor.getState().updateElement(id, patch, key);

export function ImageDesignerProps({ el }: { el: ImageElement }) {
  const adj = el.adjust ?? { brightness: 0, contrast: 0, saturation: 0, sepia: false };
  const setAdj = (patch: Partial<typeof adj>, key: string) => upd(el.id, { adjust: { ...adj, ...patch } } as Partial<ImageElement>, key);
  return (
    <PanelSection title="Frame & effects">
      <label className="block text-xs font-medium text-muted-foreground">
        Frame shape
        <Select className="mt-1" value={el.mask ?? 'rect'} onChange={(e) => upd(el.id, { mask: e.target.value as MaskShape } as Partial<ImageElement>)}>
          {MASKS.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </Select>
      </label>
      <div className="flex gap-2">
        <Button size="sm" variant={el.flipX ? 'default' : 'outline'} onClick={() => upd(el.id, { flipX: !el.flipX } as Partial<ImageElement>)} aria-pressed={Boolean(el.flipX)}>
          <FlipHorizontal2 /> Flip H
        </Button>
        <Button size="sm" variant={el.flipY ? 'default' : 'outline'} onClick={() => upd(el.id, { flipY: !el.flipY } as Partial<ImageElement>)} aria-pressed={Boolean(el.flipY)}>
          <FlipVertical2 /> Flip V
        </Button>
      </div>
      <Slider label="Brightness" value={adj.brightness} min={-0.5} max={0.5} step={0.02} onChange={(v) => setAdj({ brightness: v }, 'adj-b')} />
      <Slider label="Contrast" value={adj.contrast} min={-0.5} max={0.5} step={0.02} onChange={(v) => setAdj({ contrast: v }, 'adj-c')} />
      <Slider label="Saturation" value={adj.saturation} min={-1} max={1} step={0.05} onChange={(v) => setAdj({ saturation: v }, 'adj-s')} />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={adj.saturation === -1 ? 'default' : 'outline'} onClick={() => setAdj({ saturation: adj.saturation === -1 ? 0 : -1, sepia: false }, 'adj-bw')}>
          Black & white
        </Button>
        <Button size="sm" variant={adj.sepia ? 'default' : 'outline'} onClick={() => setAdj({ sepia: !adj.sepia }, 'adj-sepia')}>
          Sepia
        </Button>
        <Button size="sm" variant="ghost" onClick={() => upd(el.id, { adjust: null } as Partial<ImageElement>)}>
          Reset
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">Effects are applied identically in the print file.</p>
    </PanelSection>
  );
}

export function ShapeDesignerProps({ el }: { el: ShapeElement }) {
  return (
    <PanelSection title="Shape geometry">
      <label className="block text-xs font-medium text-muted-foreground">
        Shape
        <Select className="mt-1" value={el.shape} onChange={(e) => upd(el.id, { shape: e.target.value as ShapeElement['shape'] } as Partial<ShapeElement>)}>
          {['rect', 'ellipse', 'triangle', 'polygon', 'star', 'arrow', 'line'].map((v) => (
            <option key={v} value={v}>
              {v[0]!.toUpperCase() + v.slice(1)}
            </option>
          ))}
        </Select>
      </label>
      {(el.shape === 'polygon' || el.shape === 'star') && (
        <Slider label={el.shape === 'star' ? 'Points' : 'Sides'} value={el.sides ?? (el.shape === 'star' ? 5 : 6)} min={3} max={16} onChange={(v) => upd(el.id, { sides: v } as Partial<ShapeElement>, 'sides')} />
      )}
    </PanelSection>
  );
}

export function GraphicProps({ el }: { el: GraphicElement }) {
  const theme = useEditor((s) => s.doc?.theme);
  const palette = theme ? [theme.text, theme.accent, theme.muted, theme.background] : [];
  return (
    <PanelSection title="Graphic">
      <ColorSwatches label="Fill" value={el.fill} palette={palette} onChange={(fill) => upd(el.id, { fill } as Partial<GraphicElement>)} />
      <ColorSwatches label="Outline" value={el.stroke} palette={palette} onChange={(stroke) => upd(el.id, { stroke, strokeWidth: el.strokeWidth || 0.4 } as Partial<GraphicElement>)} />
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={() => upd(el.id, { fill: null } as Partial<GraphicElement>)}>No fill</Button>
        <Button size="sm" variant="outline" onClick={() => upd(el.id, { stroke: null, strokeWidth: 0 } as Partial<GraphicElement>)}>No outline</Button>
      </div>
      {el.stroke && <Slider label="Outline width" value={el.strokeWidth} min={0.1} max={4} step={0.1} onChange={(v) => upd(el.id, { strokeWidth: v } as Partial<GraphicElement>, 'gsw')} suffix=" mm" />}
    </PanelSection>
  );
}

export function OpacityControl({ el }: { el: DesignElement }) {
  return <Slider label="Opacity" value={el.opacity} min={0.05} max={1} step={0.05} onChange={(opacity) => upd(el.id, { opacity }, 'opacity')} />;
}

type Align = 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom' | 'dist-h' | 'dist-v';

export function alignSelection(mode: Align, toPage = false) {
  const s = useEditor.getState();
  const doc = s.doc;
  if (!doc) return;
  const els = s.selectedIds.map((id) => findElement(doc, id)?.element).filter((e): e is DesignElement => Boolean(e) && !e!.locked);
  if (!els.length) return;
  const single = els.length === 1 || toPage;
  const minX = single ? 0 : Math.min(...els.map((e) => e.x));
  const maxX = single ? doc.page.widthMm : Math.max(...els.map((e) => e.x + e.width));
  const minY = single ? 0 : Math.min(...els.map((e) => e.y));
  const maxY = single ? doc.page.heightMm : Math.max(...els.map((e) => e.y + e.height));
  const pos = new Map<string, { x?: number; y?: number }>();
  if (mode === 'dist-h' || mode === 'dist-v') {
    if (els.length < 3) return;
    const horiz = mode === 'dist-h';
    const sorted = [...els].sort((a, b) => (horiz ? a.x - b.x : a.y - b.y));
    const total = sorted.reduce((acc, e) => acc + (horiz ? e.width : e.height), 0);
    const span = horiz ? sorted[sorted.length - 1]!.x + sorted[sorted.length - 1]!.width - sorted[0]!.x : sorted[sorted.length - 1]!.y + sorted[sorted.length - 1]!.height - sorted[0]!.y;
    const gap = (span - total) / (sorted.length - 1);
    let cursor = horiz ? sorted[0]!.x : sorted[0]!.y;
    for (const e of sorted) {
      pos.set(e.id, horiz ? { x: cursor } : { y: cursor });
      cursor += (horiz ? e.width : e.height) + gap;
    }
  } else {
    for (const e of els) {
      if (mode === 'left') pos.set(e.id, { x: minX });
      if (mode === 'hcenter') pos.set(e.id, { x: (minX + maxX) / 2 - e.width / 2 });
      if (mode === 'right') pos.set(e.id, { x: maxX - e.width });
      if (mode === 'top') pos.set(e.id, { y: minY });
      if (mode === 'vcenter') pos.set(e.id, { y: (minY + maxY) / 2 - e.height / 2 });
      if (mode === 'bottom') pos.set(e.id, { y: maxY - e.height });
    }
  }
  s.commit((d) => d.pages.forEach((p) => (p.elements = p.elements.map((e) => (pos.has(e.id) ? ({ ...e, ...pos.get(e.id) } as DesignElement) : e)))));
}

export function AlignmentBar() {
  const count = useEditor((s) => s.selectedIds.length);
  const btn = 'grid size-10 place-items-center rounded-md border border-border bg-card hover:bg-secondary disabled:opacity-40';
  const items: [Align, React.ReactNode, string][] = [
    ['left', <AlignStartVertical key="l" className="size-4" />, 'Align left'],
    ['hcenter', <AlignCenterVertical key="hc" className="size-4" />, 'Align centre'],
    ['right', <AlignEndVertical key="r" className="size-4" />, 'Align right'],
    ['top', <AlignStartHorizontal key="t" className="size-4" />, 'Align top'],
    ['vcenter', <AlignCenterHorizontal key="vc" className="size-4" />, 'Align middle'],
    ['bottom', <AlignEndHorizontal key="b" className="size-4" />, 'Align bottom'],
    ['dist-h', <AlignHorizontalDistributeCenter key="dh" className="size-4" />, 'Distribute horizontally'],
    ['dist-v', <AlignVerticalDistributeCenter key="dv" className="size-4" />, 'Distribute vertically'],
  ];
  return (
    <PanelSection title={count > 1 ? `Align ${count} objects` : 'Align to page'}>
      <div className="flex flex-wrap gap-1.5">
        {items.map(([mode, icon, label]) => (
          <button key={mode} type="button" className={cn(btn)} aria-label={label} title={label} disabled={mode.startsWith('dist') && count < 3} onClick={() => alignSelection(mode)}>
            {icon}
          </button>
        ))}
      </div>
    </PanelSection>
  );
}

const PATTERN_OPTIONS: { value: PatternKind; label: string }[] = [
  { value: 'dots', label: 'Dots' },
  { value: 'grid', label: 'Grid' },
  { value: 'stripes', label: 'Stripes' },
  { value: 'diagonal', label: 'Diagonal stripes' },
  { value: 'checker', label: 'Checkerboard' },
  { value: 'crosshatch', label: 'Crosshatch' },
  { value: 'waves', label: 'Waves' },
  { value: 'chevron', label: 'Chevron' },
  { value: 'triangles', label: 'Triangles' },
  { value: 'circles', label: 'Circles' },
  { value: 'diamonds', label: 'Diamonds' },
  { value: 'halftone', label: 'Halftone' },
  { value: 'plus', label: 'Plus signs' },
  { value: 'scales', label: 'Scales' },
  { value: 'grain', label: 'Grain / texture' },
  { value: 'motif', label: 'Motif repeat' },
];

export function PatternProps({ el }: { el: PatternElement }) {
  const theme = useEditor((s) => s.doc?.theme);
  const palette = theme ? [theme.text, theme.accent, theme.muted, theme.background] : [];
  const set = (patch: Partial<PatternElement>, key?: string) => upd(el.id, patch as Partial<DesignElement>, key);
  return (
    <PanelSection title="Pattern">
      <label className="block text-xs font-medium text-muted-foreground">
        Pattern
        <Select className="mt-1" value={el.pattern} onChange={(e) => set({ pattern: e.target.value as PatternKind })} disabled={el.pattern === 'motif' && !el.motif}>
          {PATTERN_OPTIONS.filter((o) => o.value !== 'motif' || el.motif).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </label>
      <ColorSwatches label="Pattern colour" value={el.color} palette={palette} onChange={(color) => color && set({ color })} />
      <ColorSwatches label="Background" value={el.background} palette={palette} onChange={(background) => set({ background })} />
      <Button size="sm" variant="outline" onClick={() => set({ background: null })}>
        Transparent background
      </Button>
      <Slider label="Scale" value={el.scale} min={1} max={60} step={0.5} onChange={(scale) => set({ scale }, 'pat-scale')} suffix=" mm" />
      <Slider label="Spacing / size" value={el.density} min={0.05} max={1} step={0.05} onChange={(density) => set({ density }, 'pat-density')} />
      <Slider label="Angle" value={el.angle} min={-90} max={90} step={1} onChange={(angle) => set({ angle }, 'pat-angle')} suffix="°" />
      <Slider label="Line weight" value={el.lineWidth} min={0.05} max={3} step={0.05} onChange={(lineWidth) => set({ lineWidth }, 'pat-lw')} suffix=" mm" />
      {el.pattern === 'grain' && <Slider label="Texture seed" value={el.seed ?? 7} min={1} max={99} step={1} onChange={(seed) => set({ seed }, 'pat-seed')} />}
      <OpacityControl el={el} />
      <p className="text-xs text-muted-foreground">Vector pattern: prints sharp at any size and matches this preview.</p>
    </PanelSection>
  );
}

export function TextEffectsProps({ el }: { el: TextElement }) {
  const theme = useEditor((s) => s.doc?.theme);
  const palette = theme ? [theme.text, theme.accent, theme.muted, theme.background] : [];
  const set = (patch: Partial<TextElement>, key?: string) => upd(el.id, patch as Partial<DesignElement>, key);
  const outline = Boolean(el.strokeColor && (el.strokeWidth ?? 0) > 0);
  return (
    <PanelSection title="Text effects">
      <label className="flex min-h-10 items-center gap-3 text-sm">
        <input type="checkbox" className="size-5" checked={outline} onChange={(e) => set(e.target.checked ? { strokeColor: el.color, strokeWidth: 0.3 } : { strokeColor: null, strokeWidth: 0, hollow: false })} />
        Outline
      </label>
      {outline && (
        <>
          <ColorSwatches label="Outline colour" value={el.strokeColor ?? null} palette={palette} onChange={(strokeColor) => strokeColor && set({ strokeColor })} />
          <Slider label="Outline width" value={el.strokeWidth ?? 0.3} min={0.05} max={3} step={0.05} onChange={(strokeWidth) => set({ strokeWidth }, 'text-stroke')} suffix=" mm" />
          <label className="flex min-h-10 items-center gap-3 text-sm">
            <input type="checkbox" className="size-5" checked={Boolean(el.hollow)} onChange={(e) => set({ hollow: e.target.checked })} />
            Outline only (hollow letters)
          </label>
        </>
      )}
      <ColorSwatches label="Text background" value={el.backgroundColor ?? null} palette={palette} onChange={(backgroundColor) => set({ backgroundColor })} />
      {el.backgroundColor && (
        <Button size="sm" variant="outline" onClick={() => set({ backgroundColor: null })}>
          Remove background
        </Button>
      )}
    </PanelSection>
  );
}
