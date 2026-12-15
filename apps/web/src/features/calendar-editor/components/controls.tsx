'use client';

import { FONTS, supportsBold } from '@cal/design-core';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

export const BASE_SWATCHES = ['#FFFFFF', '#FBF7F0', '#2B2620', '#000000', '#8A8075', '#C0643C', '#B8860B', '#B5475B', '#2F6F73', '#1F4E79', '#7A8B6F', '#D1495B'];

export function ColorSwatches({ value, onChange, palette = [], label }: { value: string | null; onChange: (c: string) => void; palette?: string[]; label: string }) {
  const colors = Array.from(new Set([...palette, ...BASE_SWATCHES].map((c) => c.toUpperCase())));
  return (
    <fieldset>
      <legend className="mb-2 text-xs font-medium text-muted-foreground">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {colors.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onChange(c)}
            className={cn('grid size-10 place-items-center rounded-full border border-border shadow-sm', value?.toUpperCase() === c && 'ring-2 ring-accent ring-offset-2')}
            style={{ backgroundColor: c }}
            aria-label={`Colour ${c}`}
            aria-pressed={value?.toUpperCase() === c}
          >
            {value?.toUpperCase() === c && <Check className={cn('size-4', ['#FFFFFF', '#FBF7F0'].includes(c) ? 'text-black' : 'text-white')} />}
          </button>
        ))}
        <label className="relative grid size-10 cursor-pointer place-items-center overflow-hidden rounded-full border border-dashed border-border text-[10px] text-muted-foreground">
          Custom
          <input type="color" value={value ?? '#000000'} onChange={(e) => onChange(e.target.value.toUpperCase())} className="absolute inset-0 cursor-pointer opacity-0" aria-label={`${label} custom colour`} />
        </label>
      </div>
    </fieldset>
  );
}

/** Only fonts that exist in the production renderer's registry are offered. */
const FONT_GROUPS = [
  { id: 'all', label: 'All' },
  { id: 'standard', label: 'Standard' },
  { id: 'premium', label: 'Premium' },
  { id: 'professional', label: 'Professional' },
  { id: 'creative', label: 'Creative' },
  { id: 'handwritten', label: 'Handwritten' },
  { id: 'malayalam', label: 'Malayalam' },
] as const;

/**
 * Font chooser: search plus Standard / Premium / Professional / Creative groups. Each name is shown in its
 * own face. Only fonts in the production renderer's registry are offered, so what you pick is what prints.
 */
export function FontPicker({ value, onChange }: { value: string; onChange: (family: string) => void }) {
  const [group, setGroup] = useState<(typeof FONT_GROUPS)[number]['id']>('all');
  const [q, setQ] = useState('');
  const term = q.trim().toLowerCase();
  const fonts = FONTS.filter((f) => (group === 'all' || f.tags?.includes(group)) && (!term || f.family.toLowerCase().includes(term) || f.tags?.some((t) => t.includes(term))));
  return (
    <div className="grid gap-2">
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={`Search ${FONTS.length} fonts`}
        aria-label="Search fonts"
        className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm outline-none focus:border-foreground/40"
      />
      <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5" role="group" aria-label="Font groups">
        {FONT_GROUPS.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setGroup(g.id)}
            aria-pressed={group === g.id}
            className={cn('shrink-0 rounded-full border px-3 py-1.5 text-xs', group === g.id ? 'border-foreground bg-foreground text-background' : 'border-border bg-card hover:border-foreground/40')}
          >
            {g.label}
          </button>
        ))}
      </div>
      <div role="listbox" aria-label="Font" className="grid max-h-[46vh] gap-1.5 overflow-y-auto pr-0.5">
        {fonts.map((f) => (
          <button
            key={f.family}
            type="button"
            role="option"
            aria-selected={value === f.family}
            onClick={() => onChange(f.family)}
            className={cn('flex min-h-12 shrink-0 items-center justify-between gap-2 rounded-lg border px-3 text-left', value === f.family ? 'border-accent bg-accent/5' : 'border-border bg-card hover:bg-secondary')}
          >
            <span style={{ fontFamily: `'${f.family}'` }} className="truncate text-lg">
              {f.family}
            </span>
            <span className="shrink-0 text-[10px] text-muted-foreground">{supportsBold(f.family) ? '' : 'regular only'}</span>
          </button>
        ))}
        {!fonts.length && <p className="py-3 text-center text-xs text-muted-foreground">No font matches “{q}”.</p>}
      </div>
    </div>
  );
}

export function Slider({ label, value, min, max, step = 1, onChange, suffix = '' }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; suffix?: string }) {
  return (
    <label className="block">
      <span className="mb-1 flex justify-between text-xs font-medium text-muted-foreground">
        <span>{label}</span>
        <span className="tabular-nums text-foreground">
          {Math.round(value * 100) / 100}
          {suffix}
        </span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-11 w-full accent-[rgb(var(--accent))]" />
    </label>
  );
}

export function Segmented<T extends string | number>({ options, value, onChange, label }: { options: { value: T; label: React.ReactNode; aria?: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-full border border-border bg-secondary/60 p-1">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          aria-label={o.aria}
          onClick={() => onChange(o.value)}
          className={cn('flex min-h-10 flex-1 items-center justify-center gap-1 rounded-full px-3 text-sm', value === o.value ? 'bg-card shadow-sm' : 'text-muted-foreground')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function NumberField({ label, value, onChange, step = 1 }: { label: string; value: number; onChange: (v: number) => void; step?: number }) {
  return (
    <label className="block text-xs font-medium text-muted-foreground">
      {label}
      <input
        type="number"
        inputMode="decimal"
        step={step}
        value={Math.round(value * 10) / 10}
        onChange={(e) => {
          const v = Number(e.target.value);
          if (Number.isFinite(v)) onChange(v);
        }}
        className="mt-1 h-10 w-full rounded-lg border border-border bg-card px-2 text-sm text-foreground"
      />
    </label>
  );
}

export function PanelSection({ title, children, className }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('space-y-3 py-3', className)}>
      {title && <h3 className="font-sans text-xs font-medium tracking-wide text-muted-foreground">{title}</h3>}
      {children}
    </section>
  );
}
