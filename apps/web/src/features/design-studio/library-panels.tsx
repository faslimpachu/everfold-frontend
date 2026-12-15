'use client';

import {
  applyFontCombo,
  applyStyle,
  COVER_LAYOUTS,
  FONT_COMBOS,
  FONT_TAGS,
  FONTS,
  FRAME_DEFS,
  GRAPHICS,
  GRID_DEFS,
  instantiateTextPreset,
  isCalendar,
  LAYOUT_LIBRARY,
  layoutStyleFor,
  makeFrame,
  makeGraphic,
  makePhotoGrid,
  makeShape,
  makeText,
  newPageId,
  PALETTES,
  relayoutPage,
  shapePolygon,
  STYLE_COLLECTIONS,
  TEXT_PRESETS,
  buildLibraryMonth,
  supportsBold,
  type DesignElement,
  type FontCombo,
  type GraphicDef,
  type PageSpec,
  type StyleCollection,
  type TextPreset,
} from '@cal/design-core';
import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Copy, Heart, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/form-controls';
import { PanelSection } from '@/features/calendar-editor/components/controls';
import { useEditor } from '@/features/calendar-editor/store/editor-store';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

/* ------------------------------------------------------------------ resources */

type ResourceMap = { graphic?: GraphicDef[]; font_combo?: FontCombo[]; text_preset?: TextPreset[]; style?: StyleCollection[] };

/** Admin-managed library (DB) merged over built-in defaults, keyed by id/key. */
export function useStudioResources() {
  const q = useQuery({ queryKey: ['studio-resources'], queryFn: () => api<ResourceMap>('/studio/resources/'), staleTime: 5 * 60_000 });
  return useMemo(() => {
    const merge = <T,>(builtin: T[], db: T[] | undefined, key: (t: T) => string) => {
      const map = new Map(builtin.map((b) => [key(b), b]));
      (db ?? []).forEach((d) => map.set(key(d), d));
      return [...map.values()];
    };
    return {
      graphics: merge(GRAPHICS, q.data?.graphic, (g) => g.key),
      combos: merge(FONT_COMBOS, q.data?.font_combo, (c) => c.id),
      presets: merge(TEXT_PRESETS, q.data?.text_preset, (p) => p.id),
      styles: merge(STYLE_COLLECTIONS, q.data?.style, (s) => s.id),
    };
  }, [q.data]);
}

function addElements(els: DesignElement[]) {
  const s = useEditor.getState();
  s.commit((d) => d.pages[s.pageIndex]?.elements.push(...els));
  s.selectMany(els.map((e) => e.id));
}

function usePage(): PageSpec | null {
  return useEditor((s) => s.doc?.page ?? null);
}

/* ------------------------------------------------------------------ text */

export function TextLibraryPanel() {
  const doc = useEditor((s) => s.doc);
  const { presets, combos } = useStudioResources();
  const [comboId, setComboId] = useState(combos[0]?.id ?? '');
  if (!doc) return null;
  const combo = combos.find((c) => c.id === comboId) ?? combos[0]!;
  const add = (kind: 'heading' | 'sub' | 'body') => {
    const size = kind === 'heading' ? combo.headingSize : kind === 'sub' ? combo.subSize : combo.bodySize;
    const w = doc.page.widthMm * 0.7;
    addElements([
      makeText({
        name: 'user:text',
        x: (doc.page.widthMm - w) / 2,
        y: doc.page.heightMm * 0.4,
        width: w,
        height: size * 0.353 * 1.8,
        text: kind === 'heading' ? 'Add a heading' : kind === 'sub' ? 'ADD A SUBHEADING' : 'Add body text',
        role: kind === 'heading' ? 'title' : kind === 'body' ? 'message' : 'custom',
        fontFamily: kind === 'heading' ? combo.heading : kind === 'sub' ? combo.subheading : combo.body,
        fontWeight: kind === 'heading' ? combo.headingWeight ?? 'normal' : 'normal',
        fontSize: size,
        letterSpacing: kind === 'sub' ? combo.subSpacing : kind === 'heading' ? combo.headingSpacing : 0,
        uppercase: kind === 'sub' && combo.subUppercase,
        color: kind === 'sub' ? doc.theme.muted : doc.theme.text,
        align: 'center',
        lineHeight: combo.lineHeight,
      }),
    ]);
  };
  return (
    <div>
      <PanelSection title="Add text">
        <div className="grid gap-2">
          <button type="button" onClick={() => add('heading')} className="rounded-md border border-border bg-card px-3 py-3 text-left hover:bg-secondary" style={{ fontFamily: `'${combo.heading}'` }}>
            <span className="text-2xl">Add a heading</span>
          </button>
          <button type="button" onClick={() => add('sub')} className="rounded-md border border-border bg-card px-3 py-2.5 text-left text-xs hover:bg-secondary" style={{ fontFamily: `'${combo.subheading}'` }}>
            Add a subheading
          </button>
          <button type="button" onClick={() => add('body')} className="rounded-md border border-border bg-card px-3 py-2.5 text-left text-sm hover:bg-secondary" style={{ fontFamily: `'${combo.body}'` }}>
            Add body text
          </button>
        </div>
      </PanelSection>
      <PanelSection title="Text presets">
        <label className="block text-xs text-muted-foreground">
          Using font combination
          <select value={comboId} onChange={(e) => setComboId(e.target.value)} className="mt-1 h-9 w-full rounded border border-border bg-card px-2 text-sm">
            {combos.map((c) => (
              <option key={c.id} value={c.id}>
                {c.category}: {c.name}
              </option>
            ))}
          </select>
        </label>
        <ul className="grid gap-2">
          {presets.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => addElements(instantiateTextPreset(p, combo, doc.page, doc.theme))}
                className="w-full rounded-md border border-border bg-card px-3 py-3 text-center hover:border-foreground/40"
                data-testid={`preset-${p.id}`}
              >
                {p.items.map((it, i) => (
                  <span
                    key={i}
                    className="block truncate"
                    style={{
                      fontFamily: `'${it.font === 'head' ? combo.heading : it.font === 'sub' ? combo.subheading : it.font === 'accent' ? combo.accent ?? combo.heading : combo.body}'`,
                      fontSize: Math.min(24, Math.max(9, it.size * 0.42)),
                      letterSpacing: it.spacing ? `${it.spacing / 10}em` : undefined,
                      textTransform: it.uppercase ? '' : undefined,
                    }}
                  >
                    {it.text}
                  </span>
                ))}
                <span className="mt-1 block text-[13px] text-muted-foreground">{p.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </PanelSection>
    </div>
  );
}

/* ------------------------------------------------------------------ fonts */

const FAV_KEY = 'studio-font-favourites';
function readFavs(): string[] {
  try {
    return JSON.parse(localStorage.getItem(FAV_KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
}

export function FontLibraryPanel() {
  const selected = useEditor((s) => (s.doc && s.selectedId ? s.doc.pages[s.pageIndex]?.elements.find((e) => e.id === s.selectedId) : undefined));
  const [q, setQ] = useState('');
  const [tag, setTag] = useState<string>('all');
  const [favs, setFavs] = useState<string[]>(readFavs);
  const toggleFav = (f: string) => {
    const next = favs.includes(f) ? favs.filter((x) => x !== f) : [...favs, f];
    setFavs(next);
    try {
      localStorage.setItem(FAV_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };
  const list = FONTS.filter((f) => (tag === 'all' ? true : tag === 'favourites' ? favs.includes(f.family) : f.tags?.includes(tag))).filter((f) => f.family.toLowerCase().includes(q.toLowerCase()));
  const apply = (family: string) => {
    const s = useEditor.getState();
    const ids = s.selectedIds;
    if (!ids.length) return toast.message('Select a text layer to apply this font');
    s.commit((d) =>
      d.pages.forEach((p) =>
        p.elements.forEach((e) => {
          if (!ids.includes(e.id)) return;
          if (e.type === 'text') {
            e.fontFamily = family;
            if (!supportsBold(family)) e.fontWeight = 'normal';
          }
          if (e.type === 'calendarGrid') e.style = { ...e.style, fontFamily: family, fontWeight: supportsBold(family) ? e.style.fontWeight : 'normal' };
        }),
      ),
    );
  };
  return (
    <PanelSection title={`Fonts (${FONTS.length})`}>
      <div className="relative">
        <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search fonts" className="pl-9" aria-label="Search fonts" />
      </div>
      <div className="flex flex-wrap gap-1">
        {[{ id: 'all', label: 'All' }, { id: 'favourites', label: '★ Favourites' }, ...FONT_TAGS].map((t) => (
          <button key={t.id} type="button" onClick={() => setTag(t.id)} className={cn('rounded-lg border px-2 py-1 text-[11px]', tag === t.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card')}>
            {t.label}
          </button>
        ))}
      </div>
      {selected?.type !== 'text' && selected?.type !== 'calendarGrid' && <p className="text-xs text-muted-foreground">Select a text layer, then tap a font to apply it.</p>}
      <ul className="space-y-1">
        {list.map((f) => (
          <li key={f.family} className="flex items-center gap-1 rounded-md border border-border bg-card pr-1">
            <button type="button" onClick={() => apply(f.family)} className={cn('min-w-0 flex-1 px-3 py-2 text-left', selected?.type === 'text' && selected.fontFamily === f.family && 'text-accent')}>
              <span className="block truncate text-lg" style={{ fontFamily: `'${f.family}'` }}>
                {f.tags?.includes('malayalam') ? 'മലയാളം Aa' : f.family}
              </span>
              <span className="text-[10px] text-muted-foreground">
                {f.family} · {f.license}
                {f.files.bold ? ' · regular + bold' : ' · regular'}
                {f.complexScript ? ' · print: needs shaping' : ''}
              </span>
            </button>
            <button type="button" onClick={() => toggleFav(f.family)} className="grid size-9 place-items-center rounded hover:bg-secondary" aria-label={favs.includes(f.family) ? 'Remove favourite' : 'Add favourite'} aria-pressed={favs.includes(f.family)}>
              <Heart className={cn('size-4', favs.includes(f.family) && 'fill-accent text-accent')} />
            </button>
          </li>
        ))}
      </ul>
    </PanelSection>
  );
}

/* ------------------------------------------------------------------ styles & palettes */

export function StylesPanel() {
  const doc = useEditor((s) => s.doc);
  const { combos, styles } = useStudioResources();
  if (!doc) return null;
  const replace = useEditor.getState().replaceDocument;
  const paintSelection = (color: string) => {
    const s = useEditor.getState();
    if (!s.selectedIds.length) return toast.message('Select a layer to apply this colour (or use Backgrounds for pages)');
    s.commit((d) =>
      d.pages.forEach((p) =>
        p.elements.forEach((e) => {
          if (!s.selectedIds.includes(e.id)) return;
          if (e.type === 'text') e.color = color;
          if (e.type === 'shape' || e.type === 'graphic') e.fill = color;
          if (e.type === 'image') e.borderColor = color;
          if (e.type === 'calendarGrid') e.style = { ...e.style, textColor: color };
        }),
      ),
    );
  };
  return (
    <div>
      <PanelSection title="Style collections">
        <ul className="grid grid-cols-2 gap-2">
          {styles.map((st) => (
            <li key={st.id}>
              <button type="button" onClick={() => replace(applyStyle(doc, st))} className="w-full overflow-hidden rounded-md border border-border text-left hover:border-foreground/40">
                <span className="block px-2.5 py-3" style={{ background: st.background, color: st.text }}>
                  <span className="block text-lg leading-tight" style={{ fontFamily: `'${combos.find((c) => c.id === st.fontCombo)?.heading ?? 'serif'}'` }}>
                    Aa
                  </span>
                  <span className="mt-2 flex gap-1">
                    {[st.text, st.accent, st.muted].map((c) => (
                      <span key={c} className="size-3 rounded-full" style={{ background: c }} />
                    ))}
                  </span>
                </span>
                <span className="block border-t border-border bg-card px-2.5 py-1.5 text-xs">{st.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </PanelSection>
      <PanelSection title="Font combinations">
        <ul className="space-y-2">
          {combos.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => replace(applyFontCombo(doc, c))} className="w-full rounded-md border border-border bg-card px-3 py-2.5 text-left hover:border-foreground/40">
                <span className="block text-[13px] text-muted-foreground">{c.category}</span>
                <span className="block text-xl leading-tight" style={{ fontFamily: `'${c.heading}'`, fontWeight: c.headingWeight === 'bold' ? 700 : 400 }}>
                  {c.name}
                </span>
                <span className="block text-xs" style={{ fontFamily: `'${c.body}'` }}>
                  {c.heading} · {c.body}
                  {c.accent ? ` · ${c.accent}` : ''}: {c.usage}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </PanelSection>
      <PanelSection title="Colour palettes">
        <p className="text-xs text-muted-foreground">Tap a colour to apply it to the selected layers.</p>
        <ul className="space-y-2">
          {PALETTES.map((p) => (
            <li key={p.id}>
              <p className="mb-1 text-[11px] text-muted-foreground">
                {p.category} · {p.name}
              </p>
              <div className="flex overflow-hidden rounded-md border border-border">
                {p.colors.map((c) => (
                  <button key={c} type="button" className="h-9 flex-1" style={{ background: c }} onClick={() => paintSelection(c)} aria-label={`Apply ${c}`} title={c} />
                ))}
              </div>
            </li>
          ))}
        </ul>
      </PanelSection>
    </div>
  );
}

export function BackgroundsPanel() {
  const doc = useEditor((s) => s.doc);
  const pageIndex = useEditor((s) => s.pageIndex);
  const [custom, setCustom] = useState('#F7F3EC');
  if (!doc) return null;
  const setBg = (c: string, all = false) => useEditor.getState().commit((d) => d.pages.forEach((p, i) => (all || i === pageIndex) && (p.background = c)));
  const colors = Array.from(new Set(PALETTES.flatMap((p) => p.colors)));
  return (
    <PanelSection title="Page background">
      <div className="grid grid-cols-8 gap-1.5">
        {colors.map((c) => (
          <button key={c} type="button" className={cn('aspect-square rounded border border-border', doc.pages[pageIndex]?.background === c && 'ring-2 ring-accent ring-offset-1')} style={{ background: c }} onClick={() => setBg(c)} aria-label={`Background ${c}`} />
        ))}
      </div>
      <div className="flex items-center gap-2">
        <input type="color" value={custom} onChange={(e) => setCustom(e.target.value.toUpperCase())} className="h-10 w-12 rounded border border-border" aria-label="Custom background colour" />
        <Input value={custom} onChange={(e) => setCustom(e.target.value)} className="font-mono" aria-label="Hex colour" />
        <Button size="sm" variant="outline" onClick={() => /^#[0-9A-Fa-f]{6}$/.test(custom) && setBg(custom.toUpperCase())}>
          Apply
        </Button>
      </div>
      <Button size="sm" variant="outline" onClick={() => setBg(doc.pages[pageIndex]?.background ?? '#FFFFFF', true)}>
        Use on every page
      </Button>
    </PanelSection>
  );
}

/* ------------------------------------------------------------------ frames, grids, shapes, graphics */

function MiniShape({ poly, round, ellipse }: { poly?: number[] | null; round?: boolean; ellipse?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" className="h-12 w-12" aria-hidden>
      {poly ? <polygon points={poly.join(' ')} fill="#CDBFA8" /> : ellipse ? <ellipse cx="50" cy="50" rx="50" ry="50" fill="#CDBFA8" /> : <rect width="100" height="100" rx={round ? 14 : 0} fill="#CDBFA8" />}
    </svg>
  );
}

export function FramesPanel() {
  const page = usePage();
  if (!page) return null;
  return (
    <PanelSection title="Frames">
      <p className="text-xs text-muted-foreground">Add a frame, then drop a photo from Photos into it. Double-click to reposition the photo inside.</p>
      <ul className="grid grid-cols-3 gap-2">
        {FRAME_DEFS.map((f) => (
          <li key={f.id}>
            <button type="button" onClick={() => addElements(makeFrame(f, page))} className="flex w-full flex-col items-center gap-1 rounded-md border border-border bg-card p-2 text-[11px] hover:bg-secondary" data-testid={`frame-${f.id}`}>
              <MiniShape poly={shapePolygon(f.mask, 100, 100)} ellipse={f.mask === 'circle' || f.mask === 'ellipse'} round={Boolean(f.radius)} />
              {f.name}
            </button>
          </li>
        ))}
      </ul>
    </PanelSection>
  );
}

export function GridsPanel() {
  const page = usePage();
  const [gap, setGap] = useState(3);
  if (!page) return null;
  const area = { x: page.safeMm + 6, y: page.safeMm + 6, w: page.widthMm - 2 * (page.safeMm + 6), h: page.heightMm * 0.6 };
  return (
    <PanelSection title="Photo grids">
      <label className="block text-xs text-muted-foreground">
        Gap {gap} mm
        <input type="range" min={0} max={12} value={gap} onChange={(e) => setGap(Number(e.target.value))} className="h-9 w-full accent-[rgb(var(--accent))]" />
      </label>
      <ul className="grid grid-cols-2 gap-2">
        {GRID_DEFS.map((g) => {
          const cells =
            g.cells ?? Array.from({ length: (g.cols ?? 2) * (g.rows ?? 2) }, (_, i) => [(i % (g.cols ?? 2)) / (g.cols ?? 2), Math.floor(i / (g.cols ?? 2)) / (g.rows ?? 2), 1 / (g.cols ?? 2), 1 / (g.rows ?? 2)]);
          return (
            <li key={g.id}>
              <button type="button" onClick={() => addElements(makePhotoGrid(g, area, gap))} className="w-full rounded-md border border-border bg-card p-2 text-left text-[11px] hover:bg-secondary" data-testid={`grid-${g.id}`}>
                <svg viewBox="0 0 100 70" className="mb-1 w-full" aria-hidden>
                  {cells.map(([x, y, w, h], i) => (
                    <rect key={i} x={x! * 100 + 1.5} y={y! * 70 + 1.5} width={w! * 100 - 3} height={h! * 70 - 3} fill="#CDBFA8" />
                  ))}
                </svg>
                {g.name} <span className="text-muted-foreground">· {g.category}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </PanelSection>
  );
}

const SHAPES: { shape: 'rect' | 'ellipse' | 'line' | 'triangle' | 'polygon' | 'star' | 'arrow'; label: string; radius?: boolean; sides?: number }[] = [
  { shape: 'rect', label: 'Rectangle' },
  { shape: 'rect', label: 'Rounded', radius: true },
  { shape: 'ellipse', label: 'Circle' },
  { shape: 'triangle', label: 'Triangle' },
  { shape: 'polygon', label: 'Hexagon', sides: 6 },
  { shape: 'star', label: 'Star', sides: 5 },
  { shape: 'arrow', label: 'Arrow' },
  { shape: 'line', label: 'Line' },
];

export function ShapesPanel() {
  const doc = useEditor((s) => s.doc);
  if (!doc) return null;
  const add = (s: (typeof SHAPES)[number]) => {
    const w = doc.page.widthMm * 0.3;
    const h = s.shape === 'line' ? 4 : s.shape === 'arrow' ? w * 0.4 : w;
    addElements([
      makeShape({
        name: `user:${s.label}`,
        x: (doc.page.widthMm - w) / 2,
        y: (doc.page.heightMm - h) / 2,
        width: w,
        height: h,
        shape: s.shape,
        sides: s.sides,
        cornerRadius: s.radius ? w * 0.12 : 0,
        fill: s.shape === 'line' ? null : doc.theme.accent,
        stroke: s.shape === 'line' ? doc.theme.text : null,
        strokeWidth: s.shape === 'line' ? 0.5 : 0,
      }),
    ]);
  };
  return (
    <PanelSection title="Shapes">
      <ul className="grid grid-cols-4 gap-2">
        {SHAPES.map((s) => (
          <li key={s.label}>
            <button type="button" onClick={() => add(s)} className="flex w-full flex-col items-center gap-1 rounded-md border border-border bg-card p-2 text-[10px] hover:bg-secondary" data-testid={`shape-${s.label}`}>
              {s.shape === 'line' ? (
                <svg viewBox="0 0 100 100" className="h-10 w-10" aria-hidden>
                  <rect y="48" width="100" height="4" fill="#8A8075" />
                </svg>
              ) : (
                <MiniShape poly={shapePolygon(s.shape, 100, s.shape === 'arrow' ? 60 : 100, s.sides)} ellipse={s.shape === 'ellipse'} round={s.radius} />
              )}
              {s.label}
            </button>
          </li>
        ))}
      </ul>
    </PanelSection>
  );
}

export function GraphicsPanel({ customer = false }: { customer?: boolean } = {}) {
  const doc = useEditor((s) => s.doc);
  const { graphics } = useStudioResources();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  if (!doc) return null;
  const cats = ['All', ...Array.from(new Set(graphics.map((g) => g.category)))];
  const list = graphics.filter((g) => (cat === 'All' || g.category === cat) && g.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <PanelSection title="Graphics & illustrations">
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search graphics" aria-label="Search graphics" />
      <div className="flex flex-wrap gap-1">
        {cats.map((c) => (
          <button key={c} type="button" onClick={() => setCat(c)} className={cn('rounded-lg border px-2 py-1 text-[11px]', cat === c ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card')}>
            {c}
          </button>
        ))}
      </div>
      <ul className="grid grid-cols-3 gap-2">
        {list.map((g) => (
          <li key={g.key}>
            <button type="button" onClick={() => addElements([makeGraphic(g, doc.page, doc.theme.accent)])} className="flex w-full flex-col items-center gap-1 rounded-md border border-border bg-card p-2 text-[10px] hover:bg-secondary" title={g.name} data-testid={`graphic-${g.key}`}>
              <svg viewBox={`0 0 ${g.viewBox[0]} ${g.viewBox[1]}`} className="h-12 w-full" aria-hidden>
                <path d={g.path} fill="#2A211B" fillRule="evenodd" />
              </svg>
              <span className="truncate">{g.name}</span>
            </button>
          </li>
        ))}
      </ul>
      {!customer && <p className="text-xs text-muted-foreground">Upload your own SVG artwork via Design assets in the admin, or import an SVG as a new design.</p>}
    </PanelSection>
  );
}

/* ------------------------------------------------------------------ pages */

const MAX_PAGES = 60;

function cloneElementsWithNewIds(elements: DesignElement[]): DesignElement[] {
  const groups = new Map<string, string>();
  return elements.map((e) => {
    const copy = structuredClone(e);
    copy.id = `${e.id.split('_')[0]}_${Math.random().toString(36).slice(2, 10)}`;
    if (e.groupId) {
      if (!groups.has(e.groupId)) groups.set(e.groupId, `grp_${Math.random().toString(36).slice(2, 10)}`);
      copy.groupId = groups.get(e.groupId)!;
    }
    return copy;
  });
}

/** Add a blank page right after `afterIndex` (any design, calendars included) and open it. */
export function addBlankPage(afterIndex?: number) {
  const s = useEditor.getState();
  const doc = s.doc;
  if (!doc) return;
  if (doc.pages.length >= MAX_PAGES) {
    toast.error(`A design can have up to ${MAX_PAGES} pages.`);
    return;
  }
  const at = Math.min(doc.pages.length, (afterIndex ?? s.pageIndex) + 1);
  s.commit((d) => void d.pages.splice(at, 0, { id: newPageId(), kind: 'page', month: null, background: d.theme.background, layoutId: null, elements: [] }));
  s.setPage(at);
}

/** Copy any page (a calendar cover/month is copied as an extra free page, without its date bindings). */
export function duplicatePage(index: number) {
  const s = useEditor.getState();
  const doc = s.doc;
  const src = doc?.pages[index];
  if (!doc || !src) return;
  if (doc.pages.length >= MAX_PAGES) {
    toast.error(`A design can have up to ${MAX_PAGES} pages.`);
    return;
  }
  const fixed = src.kind !== 'page';
  const elements = cloneElementsWithNewIds(src.elements).filter((e) => !(fixed && e.type === 'calendarGrid'));
  if (fixed) for (const e of elements) if (e.type === 'text' && e.binding) e.binding = null; // keep the text, drop the month binding
  s.commit((d) => void d.pages.splice(index + 1, 0, { ...structuredClone(src), id: newPageId(), kind: 'page', month: null, layoutId: fixed ? null : src.layoutId, elements }));
  s.setPage(index + 1);
}

export function PagesPanel() {
  const doc = useEditor((s) => s.doc);
  const pageIndex = useEditor((s) => s.pageIndex);
  if (!doc) return null;
  const calendar = isCalendar(doc);
  const s = useEditor.getState();
  const label = (i: number) => (doc.pages[i]?.kind === 'cover' ? 'Cover' : doc.pages[i]?.kind === 'month' ? new Date(2027, (doc.pages[i]!.month ?? 1) - 1).toLocaleString('en', { month: 'long' }) : `Page ${i + 1}`);
  // In a calendar the cover and the twelve months are fixed; any extra page can be moved, copied or deleted.
  const editable = (i: number) => !calendar || doc.pages[i]?.kind === 'page';
  const move = (from: number, to: number) => {
    s.commit((d) => {
      const [p] = d.pages.splice(from, 1);
      if (p) d.pages.splice(to, 0, p);
    });
    s.setPage(to);
  };
  const full = doc.pages.length >= MAX_PAGES;
  return (
    <PanelSection title={`Pages (${doc.pages.length})`}>
      {calendar && <p className="text-xs text-muted-foreground">The cover and twelve months always stay. Add as many extra pages as you like (intro, photos, notes, back cover) and move them anywhere.</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" size="sm" onClick={() => addBlankPage()} disabled={full} data-testid="add-page">
          <Plus /> Blank page
        </Button>
        <Button variant="outline" size="sm" onClick={() => duplicatePage(pageIndex)} disabled={full}>
          <Copy /> Copy this page
        </Button>
      </div>
      <ul className="space-y-1">
        {doc.pages.map((p, i) => (
          <li key={p.id} className={cn('flex items-center gap-1 rounded-md border px-2', i === pageIndex ? 'border-accent bg-accent/5' : 'border-border bg-card')}>
            <button type="button" className="min-h-10 flex-1 text-left text-sm" onClick={() => s.setPage(i)}>
              {label(i)}
              {calendar && p.kind === 'page' && <span className="ml-1.5 text-[11px] text-muted-foreground">extra</span>}
            </button>
            <button type="button" className="grid size-8 place-items-center rounded hover:bg-secondary disabled:opacity-30" aria-label="Move up" disabled={i === 0 || !editable(i)} onClick={() => move(i, i - 1)}>
              <ArrowUp className="size-3.5" />
            </button>
            <button type="button" className="grid size-8 place-items-center rounded hover:bg-secondary disabled:opacity-30" aria-label="Move down" disabled={i === doc.pages.length - 1 || !editable(i)} onClick={() => move(i, i + 1)}>
              <ArrowDown className="size-3.5" />
            </button>
            <button type="button" className="grid size-8 place-items-center rounded hover:bg-secondary disabled:opacity-30" aria-label="Duplicate page" disabled={full} onClick={() => duplicatePage(i)}>
              <Copy className="size-3.5" />
            </button>
            <button
              type="button"
              className="grid size-8 place-items-center rounded hover:bg-secondary disabled:opacity-30"
              aria-label="Delete page"
              disabled={doc.pages.length === 1 || !editable(i)}
              onClick={() => {
                if (!window.confirm(`Delete ${label(i)}?`)) return;
                s.commit((d) => void d.pages.splice(i, 1));
                s.setPage(Math.max(0, Math.min(i, doc.pages.length - 2)));
              }}
            >
              <Trash2 className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>
    </PanelSection>
  );
}

/* ------------------------------------------------------------------ calendar layout library */

export function LayoutThumb({ els, page }: { els: DesignElement[]; page: PageSpec }) {
  return (
    <svg viewBox={`0 0 ${page.widthMm} ${page.heightMm}`} className="w-full" aria-hidden>
      <rect width={page.widthMm} height={page.heightMm} fill="#FFFFFF" stroke="#E4DCCF" strokeWidth={page.widthMm / 100} />
      {els.map((e) => {
        if (e.type === 'image') {
          const poly = shapePolygon(e.mask ?? 'rect', e.width, e.height);
          return poly ? (
            <polygon key={e.id} points={poly.map((v, i) => (i % 2 ? v + e.y : v + e.x)).join(' ')} fill="#CDBFA8" />
          ) : e.mask === 'circle' || e.mask === 'ellipse' ? (
            <ellipse key={e.id} cx={e.x + e.width / 2} cy={e.y + e.height / 2} rx={e.width / 2} ry={e.height / 2} fill="#CDBFA8" />
          ) : (
            <rect key={e.id} x={e.x} y={e.y} width={e.width} height={e.height} fill="#CDBFA8" transform={e.rotation ? `rotate(${e.rotation} ${e.x} ${e.y})` : undefined} />
          );
        }
        if (e.type === 'calendarGrid')
          return (
            <g key={e.id}>
              {Array.from({ length: 35 }).map((_, i) => (
                <rect key={i} x={e.x + (i % 7) * (e.width / 7) + e.width / 28} y={e.y + e.height * 0.2 + Math.floor(i / 7) * (e.height * 0.16)} width={e.width / 14} height={e.height * 0.05} fill="#8A8075" />
              ))}
            </g>
          );
        if (e.type === 'text') return <rect key={e.id} x={e.x} y={e.y + e.height * 0.25} width={e.width * (e.binding === 'year' ? 0.4 : 0.6)} height={e.height * 0.4} fill="#2A211B" opacity={0.7} />;
        if (e.type === 'shape') return <rect key={e.id} x={e.x} y={e.y} width={e.width} height={e.height} fill={e.fill ?? 'none'} stroke={e.stroke ?? 'none'} opacity={0.9} transform={e.rotation ? `rotate(${e.rotation} ${e.x} ${e.y})` : undefined} />;
        return null;
      })}
    </svg>
  );
}

export function CalendarLayoutLibrary() {
  const doc = useEditor((s) => s.doc);
  const pageIndex = useEditor((s) => s.pageIndex);
  const [filter, setFilter] = useState('all');
  const page = doc?.pages[pageIndex];
  const thumbs = useMemo(() => (doc ? LAYOUT_LIBRARY.map((l) => ({ l, els: buildLibraryMonth(l.id, doc.page, 1, { theme: doc.theme }) })) : []), [doc?.page, doc?.theme]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!doc || !page) return null;
  const style = layoutStyleFor({ theme: doc.theme });
  const apply = (id: string, all: boolean) => {
    useEditor.getState().commit((d) => {
      d.pages = d.pages.map((p, i) => ((all ? p.kind === 'month' : i === pageIndex) ? relayoutPage(p, id, d.page, style, d.meta.familyName) : p));
    });
  };
  if (page.kind === 'cover')
    return (
      <PanelSection title="Cover layouts">
        <div className="grid grid-cols-3 gap-2">
          {COVER_LAYOUTS.map((o) => (
            <Button key={o.id} variant={page.layoutId === o.id ? 'default' : 'outline'} size="sm" onClick={() => apply(o.id, false)}>
              {o.label}
            </Button>
          ))}
        </div>
      </PanelSection>
    );
  const placements = ['all', 'below', 'side', 'overlay', 'corner'];
  return (
    <PanelSection title={`Month layouts (${LAYOUT_LIBRARY.length})`}>
      <div className="flex flex-wrap gap-1">
        {placements.map((p) => (
          <button key={p} type="button" onClick={() => setFilter(p)} className={cn('rounded-lg border px-2 py-1 text-[11px] capitalize', filter === p ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card')}>
            {p}
          </button>
        ))}
      </div>
      <ul className="grid grid-cols-3 gap-2">
        {thumbs
          .filter(({ l }) => filter === 'all' || l.placement === filter)
          .map(({ l, els }) => (
            <li key={l.id}>
              <button type="button" onClick={() => apply(l.id, false)} className={cn('w-full rounded-md border p-1 text-[10px] leading-tight', page.layoutId === l.id ? 'border-accent' : 'border-border hover:border-foreground/40')} title={l.label} data-testid={`layout-${l.id}`}>
                <LayoutThumb els={els} page={doc.page} />
                <span className="mt-1 block truncate">{l.label}</span>
              </button>
            </li>
          ))}
      </ul>
      {page.layoutId && (
        <Button variant="outline" size="sm" className="w-full" onClick={() => apply(page.layoutId!, true)}>
          Apply this layout to all 12 months
        </Button>
      )}
    </PanelSection>
  );
}
