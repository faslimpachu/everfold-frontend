'use client';

import {
  applyFontCombo,
  applyTemplate,
  instantiateTextCombo,
  TEXT_COMBO_CATEGORIES,
  TEXT_COMBOS,
  type TextCombo,
  buildLibraryMonth,
  COVER_LAYOUTS,
  LAYOUT_LIBRARY,
  PLACEMENTS,
  holidayOptions,
  makeText,
  MONTH_LAYOUTS,
  newId,
  relayoutPage,
  setFamilyName,
  type DesignDocument,
  type GridStyle,
  type HolidayOptions,
  type LayoutId,
  type LayoutStyle,
  type PersonalEvent,
} from '@cal/design-core';
import { useQuery } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/form-controls';
import { Dialog } from '@/components/ui/overlays';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useHolidayCalendar } from '../holidays';
import type { TemplateDetail, TemplateSummary } from '@/types/api';
import { LazyPagePreview } from '../render/lazy-preview';
import { sampleImagesForTemplate } from '../render/samples';
import { AssetsPanel } from '@/features/design-studio/assets-panel';
import { BackgroundsPanel, FramesPanel, GraphicsPanel, GridsPanel, LayoutThumb, ShapesPanel, useStudioResources } from '@/features/design-studio/library-panels';
import { useEditor } from '../store/editor-store';
import { ColorSwatches, PanelSection, Segmented } from './controls';

function currentLayoutStyle(doc: DesignDocument): LayoutStyle {
  const grid = doc.pages.flatMap((p) => p.elements).find((e) => e.type === 'calendarGrid');
  const title = doc.pages.flatMap((p) => p.elements).find((e) => e.type === 'text' && e.binding === 'monthName');
  const photo = doc.pages.flatMap((p) => p.elements).find((e) => e.type === 'image');
  return {
    theme: doc.theme,
    grid: grid?.type === 'calendarGrid' ? ({ ...grid.style } as Partial<GridStyle>) : undefined,
    titleWeight: title?.type === 'text' ? title.fontWeight : undefined,
    titleUppercase: title?.type === 'text' ? title.uppercase : undefined,
    photoRadius: photo?.type === 'image' ? photo.cornerRadius : undefined,
  };
}

function LayoutGlyph({ id }: { id: LayoutId }) {
  const boxes: Record<string, [number, number, number, number][]> = {
    'photo-top': [[0, 0, 100, 55]],
    'photo-framed': [[8, 6, 84, 48]],
    'two-photos': [[8, 6, 40, 46], [52, 6, 40, 46]],
    'collage-3': [[8, 6, 50, 48], [62, 6, 30, 23], [62, 31, 30, 23]],
    overlay: [[0, 0, 100, 100]],
    'grid-focus': [[0, 0, 100, 30]],
    'cover-full': [[0, 0, 100, 100]],
    'cover-framed': [[8, 6, 84, 62]],
    'cover-collage': [[8, 6, 41, 32], [51, 6, 41, 32], [8, 40, 41, 32], [51, 40, 41, 32]],
  };
  const isCover = id.startsWith('cover');
  return (
    <svg viewBox="0 0 100 140" className="h-20 w-auto" aria-hidden>
      <rect width="100" height="140" fill="#fff" stroke="#E4DBCD" />
      {(boxes[id] ?? []).map(([x, y, w, h], i) => (
        <rect key={i} x={x} y={y * 1.4} width={w} height={h * 1.4} fill="#C9BBA6" />
      ))}
      {!isCover && (
        <g fill="#8A8075">
          {Array.from({ length: 20 }).map((_, i) => (
            <rect key={i} x={12 + (i % 7) * 11} y={(id === 'grid-focus' ? 60 : id === 'overlay' ? 100 : 95) + Math.floor(i / 7) * 9} width="6" height="3" />
          ))}
        </g>
      )}
      {id === 'overlay' && <rect x="8" y="86" width="84" height="46" fill="#fff" opacity="0.9" />}
    </svg>
  );
}

const PHOTO_FILTERS = [
  { id: 'all', label: 'All' },
  { id: '1', label: '1 photo' },
  { id: '2', label: '2 photos' },
  { id: '3', label: '3 photos' },
  { id: '4', label: '4+' },
] as const;

export function LayoutsPanel() {
  const doc = useEditor((s) => s.doc);
  const pageIndex = useEditor((s) => s.pageIndex);
  const [photos, setPhotos] = useState<(typeof PHOTO_FILTERS)[number]['id']>('all');
  const [placement, setPlacement] = useState<string>('all');
  const page = doc?.pages[pageIndex];
  const thumbs = useMemo(
    () => (doc ? LAYOUT_LIBRARY.map((l) => ({ l, els: buildLibraryMonth(l.id, doc.page, 1, { theme: doc.theme }) })) : []),
    [doc?.page, doc?.theme], // eslint-disable-line react-hooks/exhaustive-deps
  );
  if (!doc || !page) return null;
  const apply = (layout: LayoutId | string, allMonths = false) => {
    const style = currentLayoutStyle(doc);
    useEditor.getState().commit((d) => {
      d.pages = d.pages.map((p, i) =>
        (allMonths ? p.kind === 'month' : i === pageIndex) ? relayoutPage(p, layout, d.page, style, d.meta.familyName) : p,
      );
    });
    useEditor.getState().select(null);
    toast.success(allMonths ? 'Layout used for all 12 months' : 'Layout changed. Your photos were kept', { duration: 1800 });
  };
  if (page.kind === 'cover')
    return (
      <PanelSection title="Cover layout">
        <div className="grid grid-cols-3 gap-2">
          {COVER_LAYOUTS.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => apply(o.id)}
              className={cn('flex flex-col items-center gap-1 rounded-lg border p-2 text-xs', page.layoutId === o.id ? 'border-accent bg-accent/5' : 'border-border bg-card hover:bg-secondary')}
              aria-pressed={page.layoutId === o.id}
            >
              <LayoutGlyph id={o.id} />
              {o.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">Open a month page to see all {LAYOUT_LIBRARY.length + MONTH_LAYOUTS.length} month layouts.</p>
      </PanelSection>
    );
  const shown = thumbs.filter(({ l }) => (photos === 'all' || (photos === '4' ? l.photos >= 4 : l.photos === Number(photos))) && (placement === 'all' || l.placement === placement));
  const chip = (on: boolean) => cn('shrink-0 rounded-full border px-3 py-1.5 text-xs transition-colors', on ? 'border-foreground bg-foreground text-background' : 'border-border bg-card hover:border-foreground/40');
  return (
    <div>
      <PanelSection title={`Modern layouts (${LAYOUT_LIBRARY.length})`}>
        <p className="-mt-1 text-xs text-muted-foreground">Tap a layout to try it on this month. Your photos move into the new frames; Undo brings the old one back.</p>
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5" role="group" aria-label="Number of photos">
          {PHOTO_FILTERS.map((f) => (
            <button key={f.id} type="button" className={chip(photos === f.id)} aria-pressed={photos === f.id} onClick={() => setPhotos(f.id)}>
              {f.label}
            </button>
          ))}
        </div>
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5" role="group" aria-label="Calendar position">
          {[{ id: 'all', label: 'Any position' }, ...PLACEMENTS].map((p) => (
            <button key={p.id} type="button" className={chip(placement === p.id)} aria-pressed={placement === p.id} onClick={() => setPlacement(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
        <ul className="grid grid-cols-3 gap-2" data-testid="modern-layouts">
          {shown.map(({ l, els }) => (
            <li key={l.id}>
              <button
                type="button"
                onClick={() => apply(l.id)}
                className={cn('w-full rounded-lg border p-1 text-[10.5px] leading-tight transition-colors', page.layoutId === l.id ? 'border-accent ring-1 ring-accent' : 'border-border hover:border-foreground/40')}
                aria-pressed={page.layoutId === l.id}
                title={l.label}
                data-testid={`layout-${l.id}`}
              >
                <LayoutThumb els={els} page={doc.page} />
                <span className="mt-1 block truncate text-muted-foreground">{l.label.split(' · ')[0]}</span>
              </button>
            </li>
          ))}
        </ul>
        {!shown.length && <p className="text-xs text-muted-foreground">No layout matches both filters.</p>}
      </PanelSection>
      <PanelSection title="Classic layouts">
        <div className="grid grid-cols-3 gap-2">
          {MONTH_LAYOUTS.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => apply(o.id)}
              className={cn('flex flex-col items-center gap-1 rounded-lg border p-2 text-xs', page.layoutId === o.id ? 'border-accent bg-accent/5' : 'border-border bg-card hover:bg-secondary')}
              aria-pressed={page.layoutId === o.id}
            >
              <LayoutGlyph id={o.id} />
              {o.label}
            </button>
          ))}
        </div>
      </PanelSection>
      {page.layoutId && (
        <div className="sticky bottom-0 bg-card pb-2 pt-1">
          <Button variant="outline" size="sm" className="w-full" onClick={() => apply(page.layoutId as LayoutId, true)}>
            Use this layout for all 12 months
          </Button>
        </div>
      )}
    </div>
  );
}

const TEXT_PRESETS = [
  { label: 'Heading', size: 32, role: 'title' as const, heading: true },
  { label: 'Subheading', size: 18, role: 'custom' as const, heading: true },
  { label: 'Body text', size: 12, role: 'message' as const, heading: false },
  { label: 'Quote', size: 16, role: 'quote' as const, heading: true },
];

export function TextPanel({ onAdded }: { onAdded?: () => void }) {
  const doc = useEditor((s) => s.doc);
  const pageIndex = useEditor((s) => s.pageIndex);
  const [name, setName] = useState(doc?.meta.familyName ?? '');
  const [cat, setCat] = useState<string>('All');
  const { combos: pairings } = useStudioResources();
  if (!doc) return null;
  const add = (preset: (typeof TEXT_PRESETS)[number]) => {
    const w = doc.page.widthMm * 0.6;
    const el = makeText({
      name: 'user:text',
      x: (doc.page.widthMm - w) / 2,
      y: doc.page.heightMm * 0.4,
      width: w,
      height: (preset.size * 25.4) / 72 * 1.6,
      text: preset.label === 'Quote' ? '“Every day is a gift.”' : preset.label,
      role: preset.role,
      fontFamily: preset.heading ? doc.theme.headingFont : doc.theme.bodyFont,
      fontSize: preset.size,
      color: doc.theme.text,
      align: 'center',
    });
    useEditor.getState().commit((d) => {
      d.pages[pageIndex]?.elements.push(el);
    });
    useEditor.getState().select(el.id);
    onAdded?.();
  };
  const addCombo = (combo: TextCombo) => {
    const els = instantiateTextCombo(combo, doc.page, doc.theme);
    useEditor.getState().commit((d) => {
      d.pages[pageIndex]?.elements.push(...els);
    });
    useEditor.getState().selectMany(els.map((e) => e.id));
    toast.success(`${combo.name} added. Double-tap any line to change the words`, { duration: 2200 });
    onAdded?.();
  };
  const combos = TEXT_COMBOS.filter((c) => cat === 'All' || c.category === cat);
  return (
    <div>
      <PanelSection title="Your name">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            useEditor.getState().replaceDocument(setFamilyName(doc, name.trim()));
            toast.success('Name updated on the cover');
          }}
        >
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. The Menon Family" maxLength={80} aria-label="Family or personal name" />
          <Button type="submit" variant="outline">
            Apply
          </Button>
        </form>
      </PanelSection>
      <PanelSection title="Add text">
        <div className="grid grid-cols-2 gap-2">
          {TEXT_PRESETS.map((p) => (
            <button key={p.label} type="button" onClick={() => add(p)} className="flex min-h-14 items-center justify-center rounded-lg border border-border bg-card px-2 hover:bg-secondary">
              <span style={{ fontFamily: `'${p.heading ? doc.theme.headingFont : doc.theme.bodyFont}'`, fontSize: Math.min(22, 10 + p.size / 3) }}>{p.label}</span>
            </button>
          ))}
        </div>
      </PanelSection>
      <PanelSection title={`Font combinations (${TEXT_COMBOS.length})`}>
        <p className="-mt-1 text-xs text-muted-foreground">Ready-made titles with fonts that go together. Every line stays editable: words, font, size and colour.</p>
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5" role="group" aria-label="Combination style">
          {['All', ...TEXT_COMBO_CATEGORIES].map((c) => (
            <button key={c} type="button" onClick={() => setCat(c)} aria-pressed={cat === c} className={cn('shrink-0 rounded-full border px-3 py-1.5 text-xs', cat === c ? 'border-foreground bg-foreground text-background' : 'border-border bg-card hover:border-foreground/40')}>
              {c}
            </button>
          ))}
        </div>
        <ul className="grid grid-cols-2 gap-2" data-testid="text-combos">
          {combos.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => addCombo(c)}
                className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-0.5 overflow-hidden rounded-lg border border-border bg-card px-2 py-2 transition-colors hover:border-foreground/40"
                title={`${c.name} · ${Array.from(new Set(c.lines.map((l) => l.font))).join(' + ')}`}
                data-testid={`combo-${c.id}`}
              >
                {c.lines
                  .filter((l) => l.text.trim())
                  .map((l, i) => (
                    <span
                      key={i}
                      className="block w-full truncate leading-tight"
                      style={{
                        fontFamily: `'${l.font}'`,
                        fontSize: Math.min(26, Math.max(8, l.size * 0.36)),
                        fontWeight: l.weight === 'bold' ? 700 : 400,
                        letterSpacing: l.spacing ? `${l.spacing / 12}em` : undefined,
                        textTransform: l.uppercase ? 'uppercase' : undefined,
                        textAlign: l.align ?? 'center',
                        color: l.color === 'muted' ? doc.theme.muted : l.color === 'accent' ? doc.theme.accent : doc.theme.text,
                      }}
                    >
                      {l.text}
                    </span>
                  ))}
              </button>
            </li>
          ))}
        </ul>
      </PanelSection>
      <PanelSection title="Fonts for the whole calendar">
        <p className="-mt-1 text-xs text-muted-foreground">Changes the month names, dates and your text on every page at once.</p>
        <ul className="grid gap-1.5">
          {pairings.map((c) => {
            const on = doc.theme.headingFont === c.heading && doc.theme.bodyFont === c.body;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => {
                    useEditor.getState().replaceDocument(applyFontCombo(doc, c));
                    toast.success(`${c.name}: ${c.heading} + ${c.body}`);
                  }}
                  aria-pressed={on}
                  className={cn('flex w-full items-baseline justify-between gap-2 rounded-lg border px-3 py-2 text-left', on ? 'border-accent bg-accent/5' : 'border-border bg-card hover:bg-secondary')}
                >
                  <span className="truncate text-lg" style={{ fontFamily: `'${c.heading}'`, fontWeight: c.headingWeight === 'bold' ? 700 : 400 }}>
                    {c.name}
                  </span>
                  <span className="shrink-0 truncate text-[11px] text-muted-foreground" style={{ fontFamily: `'${c.body}'` }}>
                    {c.heading} + {c.body}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </PanelSection>
    </div>
  );
}

const ELEMENT_TABS = [
  { id: 'assets', label: 'Design assets' },
  { id: 'graphics', label: 'Graphics' },
  { id: 'shapes', label: 'Shapes' },
  { id: 'frames', label: 'Photo frames' },
  { id: 'grids', label: 'Photo grids' },
  { id: 'backgrounds', label: 'Backgrounds' },
] as const;

export function ElementsPanel({ onAdded: _onAdded }: { onAdded?: () => void }) {
  const doc = useEditor((s) => s.doc);
  const [tab, setTab] = useState<(typeof ELEMENT_TABS)[number]['id']>('assets');
  if (!doc) return null;
  return (
    <div>
      <div className="no-scrollbar sticky top-0 z-10 -mx-1 flex gap-1.5 overflow-x-auto bg-card px-1 pb-2 pt-1" role="tablist" aria-label="Element types">
        {ELEMENT_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn('shrink-0 rounded-full border px-3 py-1.5 text-xs', tab === t.id ? 'border-foreground bg-foreground text-background' : 'border-border bg-card hover:border-foreground/40')}
            data-testid={`elements-tab-${t.id}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'assets' && (
        <div className="-mx-3">
          <AssetsPanel customer />
        </div>
      )}
      {tab === 'graphics' && <GraphicsPanel customer />}
      {tab === 'shapes' && <ShapesPanel />}
      {tab === 'frames' && <FramesPanel />}
      {tab === 'grids' && <GridsPanel />}
      {tab === 'backgrounds' && <BackgroundsPanel />}
    </div>
  );
}

const EVENT_KINDS: { value: PersonalEvent['kind']; label: string }[] = [
  { value: 'birthday', label: 'Birthday' },
  { value: 'anniversary', label: 'Anniversary' },
  { value: 'wedding', label: 'Wedding' },
  { value: 'family', label: 'Family event' },
  { value: 'business', label: 'Business' },
  { value: 'reminder', label: 'Reminder' },
];

export function EventEditor({ event, onSave, onCancel, palette }: { event: PersonalEvent; onSave: (e: PersonalEvent) => void; onCancel: () => void; palette: string[] }) {
  const [draft, setDraft] = useState(event);
  const [error, setError] = useState('');
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!draft.title.trim()) return setError('Give this date a name');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) return setError('Pick a date');
        onSave({ ...draft, title: draft.title.trim() });
      }}
    >
      <Field label="Name" htmlFor="ev-title" error={error}>
        <Input id="ev-title" value={draft.title} maxLength={60} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="e.g. Amma's birthday" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date" htmlFor="ev-date">
          <Input id="ev-date" type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
        </Field>
        <Field label="Type" htmlFor="ev-kind">
          <Select id="ev-kind" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as PersonalEvent['kind'] })}>
            {EVENT_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Note (optional)" htmlFor="ev-desc">
        <Input id="ev-desc" value={draft.description} maxLength={200} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
      </Field>
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" className="size-5" checked={draft.recurring} onChange={(e) => setDraft({ ...draft, recurring: e.target.checked })} />
        Repeats every year (birthdays, anniversaries)
      </label>
      <Segmented
        label="Highlight style"
        value={draft.marker}
        onChange={(marker) => setDraft({ ...draft, marker })}
        options={[
          { value: 'soft', label: 'Soft' },
          { value: 'fill', label: 'Filled' },
          { value: 'circle', label: 'Ring' },
          { value: 'dot', label: 'Dot' },
        ]}
      />
      <ColorSwatches label="Highlight colour" value={draft.color} onChange={(color) => setDraft({ ...draft, color })} palette={palette} />
      <div className="flex gap-2">
        <Button type="submit" className="flex-1">
          Save date
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function newEvent(doc: DesignDocument): PersonalEvent {
  return { id: newId('ev'), title: '', date: `${doc.calendar.year}-01-01`, description: '', kind: 'birthday', color: '#182B3A', marker: 'soft', recurring: true };
}

export function DatesPanel() {
  const doc = useEditor((s) => s.doc);
  const [editing, setEditing] = useState<PersonalEvent | null>(null);
  if (!doc) return null;
  const palette = ['#182B3A', doc.theme.accent, doc.theme.primary, doc.theme.text].filter((c, i, all) => all.indexOf(c) === i);
  const commit = useEditor.getState().commit;
  if (editing) {
    return (
      <PanelSection title={doc.events.some((e) => e.id === editing.id) ? 'Edit date' : 'Add a date'}>
        <EventEditor
          event={editing}
          palette={palette}
          onCancel={() => setEditing(null)}
          onSave={(ev) => {
            commit((d) => {
              const i = d.events.findIndex((x) => x.id === ev.id);
              if (i >= 0) d.events[i] = ev;
              else d.events.push(ev);
              d.events.sort((a, b) => a.date.slice(5).localeCompare(b.date.slice(5)));
            });
            setEditing(null);
          }}
        />
      </PanelSection>
    );
  }
  return (
    <div>
      <PanelSection title={`Important dates (${doc.events.length})`}>
        <Button className="w-full" variant="accent" onClick={() => setEditing(newEvent(doc))}>
          <Plus /> Add birthday or event
        </Button>
        {doc.events.length === 0 && <p className="text-sm text-muted-foreground">Birthdays, anniversaries and family events appear highlighted on the right day.</p>}
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {doc.events.map((ev) => (
            <li key={ev.id} className="flex items-center gap-3 px-3 py-2">
              <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: ev.color }} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{ev.title}</p>
                <p className="text-xs text-muted-foreground">
                  {new Date(`${ev.date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(ev.recurring ? {} : { year: 'numeric' }) })}
                  {ev.recurring ? ' · every year' : ''}
                </p>
              </div>
              <button type="button" className="grid size-10 place-items-center rounded-full hover:bg-secondary" onClick={() => setEditing(ev)} aria-label={`Edit ${ev.title}`}>
                <Pencil className="size-4" />
              </button>
              <button
                type="button"
                className="grid size-10 place-items-center rounded-full hover:bg-secondary"
                onClick={() => commit((d) => void (d.events = d.events.filter((x) => x.id !== ev.id)))}
                aria-label={`Delete ${ev.title}`}
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      </PanelSection>
      <PanelSection title="Calendar settings">
        <Segmented
          label="Week starts on"
          value={doc.calendar.weekStart}
          onChange={(v) => commit((d) => void (d.calendar.weekStart = v))}
          options={[
            { value: 1, label: 'Monday' },
            { value: 0, label: 'Sunday' },
          ]}
        />
        <Field label="Language" htmlFor="cal-locale" hint="Malayalam labels are in beta and need print verification before ordering.">
          <Select id="cal-locale" value={doc.calendar.locale} onChange={(e) => commit((d) => void (d.calendar.locale = e.target.value as 'en' | 'ml'))}>
            <option value="en">English</option>
            <option value="ml">Malayalam (beta)</option>
          </Select>
        </Field>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input
            type="checkbox"
            className="size-5"
            checked={doc.calendar.weekendDays.includes(6)}
            onChange={(e) => commit((d) => void (d.calendar.weekendDays = e.target.checked ? [0, 6] : [0]))}
          />
          Highlight Saturdays as well as Sundays
        </label>
      </PanelSection>
      <HolidaySettings />
    </div>
  );
}

function HolidayToggle({ id, label, hint, checked, onChange, swatch }: { id: string; label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; swatch?: { fill: string | null; text: string } }) {
  return (
    <label htmlFor={id} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-border bg-card px-3 py-2 text-sm">
      {swatch && (
        <span className="grid size-7 shrink-0 place-items-center rounded-full text-[11px] font-semibold" style={{ backgroundColor: swatch.fill ?? 'transparent', color: swatch.text }} aria-hidden>
          26
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{label}</span>
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
      <input id={id} type="checkbox" role="switch" className="size-5 accent-[rgb(var(--primary))]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

/** Government holidays: India on by default, Kerala optional. Same data the PDF prints. */
export function HolidaySettings() {
  const doc = useEditor((s) => s.doc);
  const { data, isLoading } = useHolidayCalendar(doc);
  const [showList, setShowList] = useState(false);
  if (!doc) return null;
  const commit = useEditor.getState().commit;
  const legacy = !doc.calendar.holidays && Boolean(doc.calendar.holidaySetId);
  const opts = holidayOptions(doc.calendar);
  const set = (patch: Partial<HolidayOptions>) =>
    commit((d) => {
      d.calendar.holidays = { ...holidayOptions(d.calendar), ...patch };
      d.calendar.holidaySetId = null;
    });
  const tone = (region: string) => data?.sets.find((s) => s.region === region)?.tone;
  const byMonth = new Map<number, typeof list>();
  const list = data?.holidays ?? [];
  for (const h of list) {
    const m = Number(h.date.slice(5, 7));
    byMonth.set(m, [...(byMonth.get(m) ?? []), h]);
  }
  return (
    <PanelSection title="Holiday settings">
      {legacy && <p className="text-xs text-muted-foreground">This design uses an older holiday list. Changing any option below switches it to the current government lists.</p>}
      <div className="grid gap-2">
        <HolidayToggle id="hol-india" label="Indian government holidays" hint="National and Central Government holidays" checked={!legacy && opts.india} onChange={(v) => set({ india: v })} swatch={tone('IN')} />
        <HolidayToggle id="hol-kerala" label="Kerala government holidays" hint="Vishu, Onam, Mannam Jayanthi and more" checked={!legacy && opts.kerala} onChange={(v) => set({ kerala: v })} swatch={tone('IN-KL')} />
        <HolidayToggle id="hol-restricted" label="Restricted holidays" hint="Optional central holidays (New Year, Pongal, Raksha Bandhan…)" checked={!legacy && opts.restricted} onChange={(v) => set({ restricted: v })} />
      </div>
      <div className="grid gap-1 pt-1">
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" className="size-5" checked={opts.showNames} onChange={(e) => set({ showNames: e.target.checked })} />
          Show holiday names on the calendar
        </label>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" className="size-5" checked={opts.highlight} onChange={(e) => set({ highlight: e.target.checked })} />
          Highlight holiday dates
        </label>
      </div>
      {!legacy && (
        <div className="rounded-xl bg-secondary px-3 py-2.5 text-xs text-muted-foreground">
          {isLoading ? (
            'Loading holidays…'
          ) : (
            <>
              <button type="button" className="font-medium text-foreground underline underline-offset-2" onClick={() => setShowList((v) => !v)} aria-expanded={showList}>
                {list.length} holidays in {doc.calendar.year}
              </button>{' '}
              will be printed. Personal dates always keep their own names; where a holiday and a personal date share a day, both names are shown.
              {showList && (
                <ul className="mt-2 max-h-72 space-y-2 overflow-y-auto pr-1">
                  {[...byMonth.entries()].map(([m, rows]) => (
                    <li key={m}>
                      <p className="font-medium text-foreground">{new Date(2000, m - 1, 1).toLocaleString('en-IN', { month: 'long' })}</p>
                      <ul>
                        {rows!.map((h) => (
                          <li key={`${h.date}-${h.name}`} className="flex items-center gap-2 py-0.5">
                            <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: h.tone.text }} aria-hidden />
                            <span className="w-6 tabular-nums">{Number(h.date.slice(8))}</span>
                            <span className="min-w-0 flex-1 truncate" title={h.fullName}>
                              {h.name}
                            </span>
                            <span className="shrink-0">{h.kind === 'kerala' ? 'Kerala' : h.category === 'restricted' ? 'Restricted' : 'India'}</span>
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              )}
              {data?.sets.length ? <p className="mt-2 text-[11px] leading-snug">Source: {data.sets.map((s) => s.source_note).join(' · ')}</p> : null}
            </>
          )}
        </div>
      )}
    </PanelSection>
  );
}

export function TemplatesPanel({ productSlug, variantId }: { productSlug: string; variantId: number | null }) {
  const doc = useEditor((s) => s.doc);
  const [pending, setPending] = useState<TemplateSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const templates = useQuery({
    queryKey: ['templates', productSlug, variantId],
    queryFn: () => api<TemplateSummary[]>(`/templates/?product=${productSlug}${variantId ? `&variant=${variantId}` : ''}`),
  });
  const detail = useQuery({ queryKey: ['template', pending?.slug], queryFn: () => api<TemplateDetail>(`/templates/${pending?.slug}/`), enabled: Boolean(pending) });
  if (!doc) return null;
  const confirm = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      const t = detail.data ?? (await api<TemplateDetail>(`/templates/${pending.slug}/`));
      const next = applyTemplate(doc, t.document);
      next.template = { templateId: t.id, versionId: t.current_version_id, version: t.version, slug: t.slug };
      useEditor.getState().replaceDocument(next);
      useEditor.getState().setPage(0);
      toast.success(`Switched to ${t.name}`);
      setPending(null);
    } finally {
      setBusy(false);
    }
  };
  return (
    <PanelSection title="Templates">
      {templates.isLoading && <p className="text-sm text-muted-foreground">Loading templates…</p>}
      <ul className="grid grid-cols-2 gap-3">
        {templates.data?.map((t) => (
          <li key={t.id}>
            <button type="button" onClick={() => setPending(t)} className={cn('w-full rounded-lg border p-1.5 text-left', doc.template?.slug === t.slug ? 'border-accent' : 'border-border bg-card hover:bg-secondary')}>
              <TemplateThumb slug={t.slug} aspect={doc.page.heightMm / doc.page.widthMm} />
              <span className="mt-1 block truncate px-1 text-xs font-medium">{t.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <Dialog open={Boolean(pending)} onOpenChange={(o) => !o && setPending(null)} title={`Switch to ${pending?.name ?? ''}?`} description="Your photos, dates and name are kept. Layouts, fonts and colours change to the new template.">
        <div className="flex gap-2">
          <Button onClick={confirm} loading={busy} className="flex-1">
            Switch template
          </Button>
          <Button variant="outline" onClick={() => setPending(null)}>
            Cancel
          </Button>
        </div>
      </Dialog>
    </PanelSection>
  );
}

/** Live render of a template's cover with procedural sample art. */
export function TemplateThumb({ slug, aspect, pageIndex = 0 }: { slug: string; aspect: number; pageIndex?: number }) {
  const q = useQuery({ queryKey: ['template', slug], queryFn: () => api<TemplateDetail>(`/templates/${slug}/`), staleTime: 10 * 60_000 });
  if (!q.data) return <div className="w-full animate-pulse rounded bg-muted" style={{ aspectRatio: `1 / ${aspect}` }} />;
  return <LazyPagePreview doc={q.data.document} pageIndex={pageIndex} aspect={aspect} sampleFor={sampleImagesForTemplate(q.data)} className="rounded shadow-sm" />;
}
