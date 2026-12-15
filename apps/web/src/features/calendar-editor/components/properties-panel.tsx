'use client';

import { findElement, MARKER_STYLES, sanitizeMarkerStyle, supportsBold, type DesignElement, type GridStyle, type ImageElement, type MarkerStyleDef, type MarkerStyleFields, type ShapeElement, type TextElement } from '@cal/design-core';
import {
  AlignCenter,
  AlignHorizontalJustifyCenter,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Copy,
  Crop,
  Eye,
  EyeOff,
  GripVertical,
  Lock,
  RotateCw,
  Trash2,
  Unlock,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/form-controls';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useEditor } from '../store/editor-store';
import { ColorSwatches, FontPicker, NumberField, PanelSection, Segmented, Slider } from './controls';
import { dpiFor } from './photos-panel';

export function useSelected(): DesignElement | null {
  return useEditor((s) => (s.doc && s.selectedId ? findElement(s.doc, s.selectedId)?.element ?? null : null));
}

function upd(id: string, patch: Partial<DesignElement>, key?: string) {
  useEditor.getState().updateElement(id, patch, key);
}

export function arrange(id: string, action: 'up' | 'down' | 'duplicate' | 'delete' | 'lock') {
  const s = useEditor.getState();
  s.commit((d) => {
    for (const page of d.pages) {
      const i = page.elements.findIndex((e) => e.id === id);
      if (i < 0) continue;
      const el = page.elements[i]!;
      if (action === 'delete') page.elements.splice(i, 1);
      else if (action === 'lock') page.elements[i] = { ...el, locked: !el.locked };
      else if (action === 'duplicate') page.elements.splice(i + 1, 0, { ...structuredClone(el), id: `${el.id.split('_')[0]}_${Math.random().toString(36).slice(2, 10)}`, x: el.x + 5, y: el.y + 5, name: el.name.startsWith('user:') ? el.name : `user:${el.name}` });
      else if (action === 'up' && i < page.elements.length - 1) page.elements.splice(i, 2, page.elements[i + 1]!, el);
      else if (action === 'down' && i > 0) page.elements.splice(i - 1, 2, el, page.elements[i - 1]!);
    }
  });
  if (action === 'delete') s.select(null);
}

function toEdge(id: string, edge: 'front' | 'back') {
  const s = useEditor.getState();
  const page = s.doc?.pages[s.pageIndex];
  if (page) s.moveLayer(id, edge === 'front' ? page.elements.length : 0);
}

export function ArrangeBar({ el }: { el: DesignElement }) {
  const doc = useEditor((s) => s.doc);
  const center = (axis: 'x' | 'y') => {
    if (!doc) return;
    if (axis === 'x') upd(el.id, { x: (doc.page.widthMm - el.width) / 2 });
    else upd(el.id, { y: (doc.page.heightMm - el.height) / 2 });
  };
  const btn = 'grid size-11 place-items-center rounded-lg border border-border bg-card hover:bg-secondary disabled:opacity-40';
  return (
    <div className="flex flex-wrap gap-1.5">
      <button type="button" className={btn} onClick={() => center('x')} aria-label="Centre horizontally" disabled={el.locked}>
        <AlignHorizontalJustifyCenter className="size-4" />
      </button>
      <button type="button" className={btn} onClick={() => center('y')} aria-label="Centre vertically" disabled={el.locked}>
        <AlignVerticalJustifyCenter className="size-4" />
      </button>
      <button type="button" className={btn} onClick={() => toEdge(el.id, 'front')} aria-label="Bring to front" title="Bring to front (Ctrl+])">
        <ArrowUpToLine className="size-4" />
      </button>
      <button type="button" className={btn} onClick={() => arrange(el.id, 'up')} aria-label="Bring forward">
        <ArrowUp className="size-4" />
      </button>
      <button type="button" className={btn} onClick={() => arrange(el.id, 'down')} aria-label="Send backward">
        <ArrowDown className="size-4" />
      </button>
      <button type="button" className={btn} onClick={() => toEdge(el.id, 'back')} aria-label="Send to back" title="Send to back (Ctrl+[)">
        <ArrowDownToLine className="size-4" />
      </button>
      <button type="button" className={btn} onClick={() => arrange(el.id, 'duplicate')} aria-label="Duplicate">
        <Copy className="size-4" />
      </button>
      <button type="button" className={btn} onClick={() => arrange(el.id, 'lock')} aria-label={el.locked ? 'Unlock' : 'Lock'} aria-pressed={el.locked}>
        {el.locked ? <Lock className="size-4" /> : <Unlock className="size-4" />}
      </button>
      <button type="button" className={cn(btn, 'text-destructive')} onClick={() => arrange(el.id, 'delete')} aria-label="Delete element">
        <Trash2 className="size-4" />
      </button>
    </div>
  );
}

export function GeometryFields({ el }: { el: DesignElement }) {
  return (
    <div className="grid grid-cols-4 gap-2">
      <NumberField label="X mm" value={el.x} onChange={(x) => upd(el.id, { x }, 'geo')} />
      <NumberField label="Y mm" value={el.y} onChange={(y) => upd(el.id, { y }, 'geo')} />
      <NumberField label="W mm" value={el.width} onChange={(width) => width >= 2 && upd(el.id, { width }, 'geo')} />
      <NumberField label="H mm" value={el.height} onChange={(height) => height >= 2 && upd(el.id, { height }, 'geo')} />
    </div>
  );
}

export function TextProperties({ el, section = 'all' }: { el: TextElement; section?: 'all' | 'content' | 'font' | 'style' }) {
  const theme = useEditor((s) => s.doc?.theme);
  const palette = theme ? [theme.text, theme.primary, theme.accent, theme.muted] : [];
  const bound = el.binding !== null;
  return (
    <div>
      {(section === 'all' || section === 'content') && (
        <PanelSection title="Text">
          {bound ? (
            <p className="rounded-lg bg-secondary p-3 text-sm text-muted-foreground">This text updates automatically ({el.binding === 'year' ? 'calendar year' : 'month name'}). Change its style below.</p>
          ) : (
            <Textarea value={el.text} maxLength={1000} rows={3} onChange={(e) => upd(el.id, { text: e.target.value }, 'text')} aria-label="Text content" data-testid="text-input" />
          )}
        </PanelSection>
      )}
      {(section === 'all' || section === 'style') && (
        <PanelSection title="Style">
          <Slider label="Size" value={el.fontSize} min={6} max={160} onChange={(fontSize) => upd(el.id, { fontSize }, 'size')} suffix=" pt" />
          <Segmented
            label="Alignment"
            value={el.align}
            onChange={(align) => upd(el.id, { align })}
            options={[
              { value: 'left', label: <AlignLeft className="size-4" />, aria: 'Align left' },
              { value: 'center', label: <AlignCenter className="size-4" />, aria: 'Align centre' },
              { value: 'right', label: <AlignRight className="size-4" />, aria: 'Align right' },
            ]}
          />
          <div className="flex gap-2">
            <Button
              variant={el.fontWeight === 'bold' ? 'default' : 'outline'}
              size="sm"
              disabled={!supportsBold(el.fontFamily)}
              onClick={() => upd(el.id, { fontWeight: el.fontWeight === 'bold' ? 'normal' : 'bold' })}
              aria-pressed={el.fontWeight === 'bold'}
            >
              Bold
            </Button>
            <Button variant={el.uppercase ? 'default' : 'outline'} size="sm" onClick={() => upd(el.id, { uppercase: !el.uppercase })} aria-pressed={el.uppercase}>
              ABC
            </Button>
          </div>
          <Slider label="Letter spacing" value={el.letterSpacing} min={-2} max={20} step={0.5} onChange={(letterSpacing) => upd(el.id, { letterSpacing }, 'ls')} />
          <Slider label="Line height" value={el.lineHeight} min={0.8} max={2.5} step={0.05} onChange={(lineHeight) => upd(el.id, { lineHeight }, 'lh')} />
          <ColorSwatches label="Colour" value={el.color} palette={palette} onChange={(color) => upd(el.id, { color })} />
        </PanelSection>
      )}
      {(section === 'all' || section === 'font') && (
        <PanelSection title="Font">
          <FontPicker value={el.fontFamily} onChange={(fontFamily) => upd(el.id, { fontFamily, fontWeight: supportsBold(fontFamily) ? el.fontWeight : 'normal' })} />
        </PanelSection>
      )}
    </div>
  );
}

export function ImageProperties({ el, onReplace }: { el: ImageElement; onReplace?: () => void }) {
  const asset = useEditor((s) => (el.assetId ? s.assets[el.assetId] : undefined));
  const cropMode = useEditor((s) => s.cropMode);
  const dpi = dpiFor(el, asset);
  return (
    <div>
      <PanelSection title="Photo">
        <div className="grid grid-cols-2 gap-2">
          {onReplace && (
            <Button variant="outline" onClick={onReplace}>
              {el.assetId ? 'Replace' : 'Add photo'}
            </Button>
          )}
          {el.assetId && (
            <Button variant={cropMode ? 'default' : 'outline'} onClick={() => useEditor.getState().setCropMode(!cropMode)} aria-pressed={cropMode}>
              <Crop /> {cropMode ? 'Done' : 'Adjust'}
            </Button>
          )}
          {el.assetId && (
            <Button variant="outline" onClick={() => upd(el.id, { crop: { ...el.crop, rotate: (((el.crop.rotate + 90) % 360) as ImageElement['crop']['rotate']), panX: 0.5, panY: 0.5 } })}>
              <RotateCw /> Rotate
            </Button>
          )}
          {el.assetId && (
            <Button variant="outline" onClick={() => upd(el.id, { assetId: null, crop: { zoom: 1, panX: 0.5, panY: 0.5, rotate: 0 } })}>
              Remove photo
            </Button>
          )}
        </div>
        {dpi !== null && (
          <p className={cn('rounded-lg px-3 py-2 text-xs', dpi < 150 ? 'bg-warning/15 text-warning' : 'bg-success/10 text-success')} role={dpi < 150 ? 'alert' : undefined}>
            {dpi < 100 ? `Low resolution (${dpi} DPI). This photo will look blurry at this size. Try a larger photo or a smaller frame.` : dpi < 150 ? `Fair quality (${dpi} DPI): may look slightly soft in print.` : `Great print quality (${dpi} DPI)`}
          </p>
        )}
        {el.assetId && (
          <>
            <Slider label="Zoom" value={el.crop.zoom} min={1} max={5} step={0.05} onChange={(zoom) => upd(el.id, { crop: { ...el.crop, zoom } }, 'zoom')} suffix="×" />
            <Slider label="Horizontal position" value={el.crop.panX} min={0} max={1} step={0.01} onChange={(panX) => upd(el.id, { crop: { ...el.crop, panX } }, 'panx')} />
            <Slider label="Vertical position" value={el.crop.panY} min={0} max={1} step={0.01} onChange={(panY) => upd(el.id, { crop: { ...el.crop, panY } }, 'pany')} />
          </>
        )}
      </PanelSection>
      <PanelSection title="Frame">
        <Slider label="Rounded corners" value={el.cornerRadius} min={0} max={40} onChange={(cornerRadius) => upd(el.id, { cornerRadius }, 'radius')} suffix=" mm" />
        <Slider label="Border" value={el.borderWidth} min={0} max={6} step={0.25} onChange={(borderWidth) => upd(el.id, { borderWidth, borderColor: el.borderColor ?? '#FFFFFF' }, 'border')} suffix=" mm" />
        {el.borderWidth > 0 && <ColorSwatches label="Border colour" value={el.borderColor} onChange={(borderColor) => upd(el.id, { borderColor })} />}
      </PanelSection>
    </div>
  );
}

type MarkerField = keyof MarkerStyleFields;
const MARKER_FIELDS: MarkerField[] = ['markerShape', 'markerScale', 'markerTextColor', 'labelFontSize', 'labelMaxLines', 'labelOverflow', 'showEventLabels', 'holidayColor', 'eventColor'];

/** Built-in + admin-managed (`marker_style` design resources) special-date treatments. */
function useMarkerStyles(): MarkerStyleDef[] {
  const q = useQuery({
    queryKey: ['studio-resources'],
    queryFn: () => api<Record<string, Array<Record<string, unknown>>>>('/studio/resources/'),
    staleTime: 5 * 60_000,
    retry: false,
  });
  const map = new Map(MARKER_STYLES.map((m) => [m.key, m]));
  for (const r of q.data?.marker_style ?? []) {
    const key = String(r.key ?? '');
    if (key) map.set(key, { key, name: String(r.name ?? key), default: Boolean(r.default), style: sanitizeMarkerStyle(r) });
  }
  return [...map.values()].sort((a, b) => Number(Boolean(b.default)) - Number(Boolean(a.default)));
}

function MarkerStylePresets({ el }: { el: Extract<DesignElement, { type: 'calendarGrid' }> }) {
  const styles = useMarkerStyles();
  const active = styles.find((m) => (Object.keys(m.style) as MarkerField[]).every((k) => (el.style[k] ?? null) === (m.style[k] ?? null)));
  const apply = (m: MarkerStyleDef) => upd(el.id, { style: { ...el.style, ...m.style } } as Partial<DesignElement>);
  const applyAll = () => {
    const pick = Object.fromEntries(MARKER_FIELDS.filter((k) => k in el.style).map((k) => [k, el.style[k]])) as MarkerStyleFields;
    const st = useEditor.getState();
    let n = 0;
    st.commit((d) => {
      for (const p of d.pages)
        for (const e of p.elements)
          if (e.type === 'calendarGrid') {
            Object.assign(e.style, pick);
            n += 1;
          }
    });
    toast.success(`Special-date style applied to ${n} calendar grid${n === 1 ? '' : 's'}`);
  };
  return (
    <div className="mb-3">
      <p className="mb-1.5 text-xs font-medium text-muted-foreground">Marker style</p>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Marker style presets">
        {styles.map((m) => (
          <button
            key={m.key}
            type="button"
            onClick={() => apply(m)}
            aria-pressed={active?.key === m.key}
            data-testid={`marker-style-${m.key}`}
            className={cn('min-h-9 rounded-full border px-3 text-xs', active?.key === m.key ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-secondary')}
          >
            {m.name}
          </button>
        ))}
      </div>
      <Button type="button" variant="outline" size="sm" className="mt-2 w-full" onClick={applyAll} data-testid="marker-apply-all">
        Apply to every month
      </Button>
    </div>
  );
}

export function GridProperties({ el }:{ el: Extract<DesignElement, { type: 'calendarGrid' }> }) {
  const theme = useEditor((s) => s.doc?.theme);
  const palette = theme ? [theme.text, theme.primary, theme.accent, theme.muted] : [];
  const style = (patch: Partial<GridStyle>, key?: string) => upd(el.id, { style: { ...el.style, ...patch } } as Partial<DesignElement>, key);
  return (
    <div>
      <PanelSection title="Calendar grid">
        <Segmented
          label="Date position"
          value={el.style.dayAlign}
          onChange={(dayAlign) => style({ dayAlign })}
          options={[
            { value: 'center', label: 'Centred' },
            { value: 'topLeft', label: 'Planner' },
          ]}
        />
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" className="size-5" checked={el.style.showEventLabels} onChange={(e) => style({ showEventLabels: e.target.checked })} />
          <span>
            Reserve name space in every month
            <span className="block text-xs text-muted-foreground">Names of holidays and personal dates always print; this keeps date numbers in the same place in months without any.</span>
          </span>
        </label>
      </PanelSection>
      <PanelSection title="Special dates">
        <MarkerStylePresets el={el} />
        <Segmented
          label="Marker shape"
          value={el.style.markerShape ?? 'circle'}
          onChange={(markerShape) => style({ markerShape })}
          options={[
            { value: 'circle', label: 'Circle' },
            { value: 'rounded', label: 'Rounded' },
            { value: 'square', label: 'Square' },
          ]}
        />
        <Slider label="Marker size" value={el.style.markerScale ?? 1} min={0.6} max={1.6} step={0.05} onChange={(markerScale) => style({ markerScale }, 'markerScale')} />
        <ColorSwatches label="Number colour on filled markers" value={el.style.markerTextColor ?? '#FFFFFF'} palette={['#FFFFFF', ...palette]} onChange={(markerTextColor) => style({ markerTextColor })} />
        {el.style.showEventLabels && (
          <>
            <Slider
              label="Label size"
              value={el.style.labelFontSize ?? Math.max(4, Math.round(el.style.fontSize * 0.42 * 2) / 2)}
              min={3}
              max={16}
              step={0.5}
              onChange={(labelFontSize) => style({ labelFontSize }, 'labelSize')}
              suffix=" pt"
            />
            <Segmented
              label="Label lines"
              value={String(el.style.labelMaxLines ?? 2)}
              onChange={(v) => style({ labelMaxLines: Number(v) })}
              options={[
                { value: '1', label: '1' },
                { value: '2', label: '2' },
                { value: '3', label: '3' },
              ]}
            />
            <Segmented
              label="Long labels"
              value={el.style.labelOverflow ?? 'shrink'}
              onChange={(labelOverflow) => style({ labelOverflow })}
              options={[
                { value: 'shrink', label: 'Shrink to fit' },
                { value: 'wrap', label: 'Keep size' },
                { value: 'ellipsis', label: 'One line' },
              ]}
            />
            <p className="text-xs text-muted-foreground">Labels are fitted the same way in the print file.</p>
          </>
        )}
      </PanelSection>
      <PanelSection title="Grid details">
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" className="size-5" checked={el.style.gridLineColor !== null} onChange={(e) => style({ gridLineColor: e.target.checked ? '#D9D2C7' : null })} />
          Show grid lines
        </label>
        <Segmented
          label="Weekday labels"
          value={el.style.headerStyle}
          onChange={(headerStyle) => style({ headerStyle })}
          options={[
            { value: 'min', label: 'M' },
            { value: 'short', label: 'Mon' },
            { value: 'long', label: 'Monday' },
          ]}
        />
        <Slider label="Date size" value={el.style.fontSize} min={6} max={40} onChange={(fontSize) => style({ fontSize }, 'gfs')} suffix=" pt" />
        <Slider label="Weekday size" value={el.style.headerFontSize} min={5} max={24} onChange={(headerFontSize) => style({ headerFontSize }, 'ghs')} suffix=" pt" />
        <ColorSwatches label="Date colour" value={el.style.textColor} palette={palette} onChange={(textColor) => style({ textColor })} />
        <ColorSwatches label="Sunday / weekend colour" value={el.style.weekendColor} palette={palette} onChange={(weekendColor) => style({ weekendColor })} />
        <ColorSwatches label="Holiday colour" value={el.style.holidayColor} palette={palette} onChange={(holidayColor) => style({ holidayColor })} />
      </PanelSection>
      <PanelSection title="Font">
        <FontPicker value={el.style.fontFamily} onChange={(fontFamily) => style({ fontFamily, fontWeight: supportsBold(fontFamily) ? el.style.fontWeight : 'normal' })} />
      </PanelSection>
    </div>
  );
}

export function ShapeProperties({ el }: { el: ShapeElement }) {
  return (
    <PanelSection title="Shape">
      {el.shape !== 'line' && <ColorSwatches label="Fill" value={el.fill} onChange={(fill) => upd(el.id, { fill })} />}
      <ColorSwatches label={el.shape === 'line' ? 'Line colour' : 'Outline'} value={el.stroke} onChange={(stroke) => upd(el.id, { stroke, strokeWidth: el.strokeWidth || 0.5 })} />
      <Slider label={el.shape === 'line' ? 'Thickness' : 'Outline width'} value={el.strokeWidth} min={0} max={5} step={0.1} onChange={(strokeWidth) => upd(el.id, { strokeWidth }, 'sw')} suffix=" mm" />
      {el.shape === 'rect' && <Slider label="Rounded corners" value={el.cornerRadius} min={0} max={50} onChange={(cornerRadius) => upd(el.id, { cornerRadius }, 'cr')} suffix=" mm" />}
      <Slider label="Opacity" value={el.opacity} min={0.1} max={1} step={0.05} onChange={(opacity) => upd(el.id, { opacity }, 'op')} />
    </PanelSection>
  );
}

export function PageProperties() {
  const doc = useEditor((s) => s.doc);
  const pageIndex = useEditor((s) => s.pageIndex);
  const page = doc?.pages[pageIndex];
  if (!doc || !page) return null;
  const palette = [doc.theme.background, doc.theme.text, doc.theme.primary, doc.theme.accent];
  return (
    <PanelSection title="Page">
      <ColorSwatches
        label="Background"
        value={page.background}
        palette={palette}
        onChange={(c) => useEditor.getState().commit((d) => void (d.pages[pageIndex]!.background = c))}
      />
      <Button
        variant="outline"
        size="sm"
        onClick={() =>
          useEditor.getState().commit((d) => {
            d.pages.forEach((p) => (p.background = page.background));
          })
        }
      >
        Use this background on every page
      </Button>
    </PanelSection>
  );
}

export function layerLabel(el: DesignElement): string {
  if (el.name && !el.name.startsWith('user:') && !['photo', 'text', 'shape', 'calendar', 'title', 'year', 'panel'].includes(el.name)) return el.name;
  switch (el.type) {
    case 'text':
      return el.binding ? (el.binding === 'year' ? 'Year' : 'Month name') : el.text.slice(0, 28) || 'Text';
    case 'image':
      return `${el.assetId ? 'Photo' : 'Empty frame'}${el.mask && el.mask !== 'rect' ? ` (${el.mask})` : ''}`;
    case 'calendarGrid':
      return 'Calendar grid';
    case 'graphic':
      return el.name.replace('user:', '') || 'Graphic';
    case 'pattern':
      return el.name.replace('user:', '') || `Pattern (${el.pattern})`;
    default:
      return el.name.startsWith('user:') ? el.name.slice(5) || `Shape (${el.shape})` : `Shape (${el.shape})`;
  }
}

export function LayersList() {
  const doc = useEditor((s) => s.doc);
  const pageIndex = useEditor((s) => s.pageIndex);
  const selectedIds = useEditor((s) => s.selectedIds);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropAt, setDropAt] = useState<number | null>(null);
  const page = doc?.pages[pageIndex];
  if (!page) return null;
  const s = useEditor.getState();
  const iconBtn = 'grid size-8 shrink-0 place-items-center rounded hover:bg-secondary';
  return (
    <PanelSection title={`Layers (${page.elements.length}) · top first`}>
      {selectedIds.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" variant="outline" onClick={() => s.groupSelection()}>Group</Button>
          <Button size="sm" variant="outline" onClick={() => s.ungroupSelection()}>Ungroup</Button>
          <Button size="sm" variant="outline" onClick={() => s.duplicateSelection()}>Duplicate</Button>
          <Button size="sm" variant="outline" onClick={() => s.deleteSelection()}>Delete</Button>
        </div>
      )}
      <p className="text-xs text-muted-foreground">Drag a layer to reorder it, or focus a layer and press Alt+↑ / Alt+↓.</p>
      <ul className="space-y-1" aria-label="Layers">
        {[...page.elements].reverse().map((el, row) => {
          // rows are listed top first; the document stores bottom first
          const index = page.elements.length - 1 - row;
          return (
          <li
            key={el.id}
            draggable={renaming !== el.id}
            onDragStart={(e) => {
              setDragId(el.id);
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/x-layer', el.id);
            }}
            onDragOver={(e) => {
              if (!dragId) return;
              e.preventDefault();
              const box = e.currentTarget.getBoundingClientRect();
              // upper half of a row = place above it (higher in the stack)
              setDropAt(e.clientY < box.top + box.height / 2 ? index + 1 : index);
            }}
            onDragEnd={() => {
              setDragId(null);
              setDropAt(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (dragId && dropAt !== null) s.moveLayer(dragId, dropAt);
              setDragId(null);
              setDropAt(null);
            }}
            onKeyDown={(e) => {
              if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
              e.preventDefault();
              e.stopPropagation(); // not a canvas nudge
              s.moveLayer(el.id, e.key === 'ArrowUp' ? index + 2 : index - 1);
            }}
            className={cn(dropAt === index + 1 && dragId !== el.id && 'border-t-2 border-accent', dropAt === index && row === page.elements.length - 1 && 'border-b-2 border-accent')}
            data-testid="layer-row"
          >
            <div className={cn('flex min-h-11 items-center gap-1 rounded-md border pl-1 pr-1 text-sm', selectedIds.includes(el.id) ? 'border-accent bg-accent/5' : 'border-border bg-card', el.hidden && 'opacity-50', dragId === el.id && 'opacity-40')}>
              <GripVertical className="size-4 shrink-0 cursor-grab text-muted-foreground" aria-hidden />
              {el.groupId && <span className="h-6 w-1 shrink-0 rounded bg-champagne" title="Grouped" aria-hidden />}
              {renaming === el.id ? (
                <input
                  autoFocus
                  defaultValue={layerLabel(el)}
                  className="min-w-0 flex-1 rounded border border-border bg-background px-1 py-1"
                  aria-label="Layer name"
                  onBlur={(e) => {
                    const v = e.target.value.trim().slice(0, 70);
                    if (v) useEditor.getState().updateElement(el.id, { name: `user:${v}` });
                    setRenaming(null);
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                />
              ) : (
                <button
                  type="button"
                  className="min-w-0 flex-1 truncate py-2 text-left"
                  onClick={(e) => useEditor.getState().select(el.id, { additive: e.shiftKey, ignoreGroup: e.altKey })}
                  onDoubleClick={() => setRenaming(el.id)}
                  title="Click to select · Shift+click to multi-select · double-click to rename"
                >
                  {layerLabel(el)}
                </button>
              )}
              <button type="button" className={iconBtn} aria-label={el.hidden ? 'Show layer' : 'Hide layer'} onClick={() => s.setHidden(el.id, !el.hidden)}>
                {el.hidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
              </button>
              <button type="button" className={iconBtn} aria-label={el.locked ? 'Unlock layer' : 'Lock layer'} onClick={() => arrange(el.id, 'lock')}>
                {el.locked ? <Lock className="size-3.5" /> : <Unlock className="size-3.5 text-muted-foreground" />}
              </button>
            </div>
          </li>
          );
        })}
      </ul>
    </PanelSection>
  );
}

export function SelectionProperties({ onReplacePhoto }: { onReplacePhoto?: () => void }) {
  const el = useSelected();
  if (!el) return null;
  return (
    <div className="divide-y divide-border">
      {el.type === 'text' && <TextProperties el={el} />}
      {el.type === 'image' && <ImageProperties el={el} onReplace={onReplacePhoto} />}
      {el.type === 'calendarGrid' && <GridProperties el={el} />}
      {el.type === 'shape' && <ShapeProperties el={el} />}
      <PanelSection title="Arrange">
        <ArrangeBar el={el} />
        <GeometryFields el={el} />
      </PanelSection>
    </div>
  );
}
