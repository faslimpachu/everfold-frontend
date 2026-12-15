'use client';

import {
  blankCalendar,
  blankDesign,
  customPageSpec,
  DESIGN_CATEGORIES,
  LAYOUT_LIBRARY,
  type DesignCategory,
  type DesignDocument,
  type PageSpec,
  type SizePreset,
} from '@cal/design-core';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, FileUp, LayoutTemplate, Copy, Square } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/form-controls';
import { PageHeader } from '@/features/admin/shell';
import { TemplateThumb } from '@/features/calendar-editor/components/design-panels';
import { FormatCardBody, formatCardClass } from '@/features/storefront/format-card';
import { api, ApiError, errorMessage, uploadWithProgress } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { DesignDetail, DesignSummary, Paginated, ProductDetail, ProductFormat, ProductSummary, TemplateDetail, TemplateSummary } from '@/types/api';

type Start = 'blank' | 'template' | 'duplicate' | 'import';

const IMPORT_ACCEPT = [
  '.svg', '.svgz', '.zip', '.pdf', '.ai',
  '.png', '.jpg', '.jpeg', '.jfif', '.webp', '.avif', '.heic', '.heif', '.gif', '.bmp', '.tif', '.tiff', '.psd', '.tga', '.ico', '.jp2',
  'image/*', 'application/pdf',
].join(',');

/** Formats the server can't decode (AVIF/HEIC) are converted to PNG in the browser when the browser can read them. */
async function browserDecodable(file: File): Promise<File> {
  if (!/\.(avif|heic|heif)$/i.test(file.name) && !/image\/(avif|heic|heif)/i.test(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.png', { type: 'image/png' });
  } catch {
    return file; // let the server try (and explain if it can't)
  }
}

/** Render an SVG to a print-resolution image in the browser, used when it's too detailed to keep fully editable. */
async function rasterizeSvg(file: File, page: PageSpec): Promise<File> {
  const text = await file.text();
  const vb = /viewBox\s*=\s*["']\s*[-\d.e]+[\s,]+[-\d.e]+[\s,]+([\d.e]+)[\s,]+([\d.e]+)/i.exec(text);
  const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    const ratio = vb ? Number(vb[1]) / Number(vb[2]) : img.naturalWidth / Math.max(1, img.naturalHeight) || 1;
    const longMm = Math.max(page.widthMm, page.heightMm) + 2 * page.bleedMm;
    let long = Math.min(8000, Math.round((longMm / 25.4) * 300));
    if (long * (long / Math.max(ratio, 1 / ratio)) > 40_000_000) long = Math.floor(Math.sqrt(40_000_000 * Math.max(ratio, 1 / ratio)));
    const w = ratio >= 1 ? long : Math.round(long * ratio);
    const h = ratio >= 1 ? Math.round(long / ratio) : long;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, w, h);
    const stem = file.name.replace(/\.[^.]+$/, '');
    let blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
    if (!blob || blob.size > 20 * 1024 * 1024) {
      // Too heavy as PNG: flatten onto white and use JPEG.
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.92));
      if (!blob) throw new Error('Could not convert this SVG.');
      return new File([blob], `${stem}.jpg`, { type: 'image/jpeg' });
    }
    return new File([blob], `${stem}.png`, { type: 'image/png' });
  } finally {
    URL.revokeObjectURL(url);
  }
}
const STEPS = ['Category', 'Type', 'Size', 'Start'];
const CAL_STEPS = ['Category', 'Format', 'Details', 'Start'];

export default function NewDesignPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [category, setCategory] = useState<DesignCategory | null>(null);
  const [productSlug, setProductSlug] = useState<string | null>(null);
  const [variantId, setVariantId] = useState<number | null>(null);
  const [preset, setPreset] = useState<SizePreset | null>(null);
  const [custom, setCustom] = useState({ w: '210', h: '297', unit: 'mm' as 'mm' | 'in' });
  const [orientation, setOrientation] = useState<'portrait' | 'landscape' | 'square'>('portrait');
  const [start, setStart] = useState<Start>('blank');
  const [templateSlug, setTemplateSlug] = useState<string | null>(null);
  const [duplicateId, setDuplicateId] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [layoutId, setLayoutId] = useState(LAYOUT_LIBRARY[0]!.id);
  const [title, setTitle] = useState('Untitled design');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  // Calendar setup: format first, then the calendar's own settings.
  const [fmtCode, setFmtCode] = useState<string | null>(null);
  const [year, setYear] = useState(2027);
  const [weekStart, setWeekStart] = useState<0 | 1>(1);
  const [locale, setLocale] = useState<'en' | 'ml'>('en');

  const res = useQuery({ queryKey: ['studio-resources'], queryFn: () => api<{ category?: DesignCategory[] }>('/studio/resources/') });
  const categories = useMemo(() => {
    const map = new Map(DESIGN_CATEGORIES.map((c) => [c.id, c]));
    (res.data?.category ?? []).forEach((c) => map.set(c.id, c));
    return [...map.values()];
  }, [res.data]);
  const isCal = category?.id === 'calendar';
  const formats = useQuery({ queryKey: ['catalog-formats'], queryFn: () => api<ProductFormat[]>('/catalog/formats/'), enabled: isCal });
  const fmt = formats.data?.find((f) => f.code === fmtCode) ?? null;
  const products = useQuery({
    queryKey: ['products-all', fmt?.orientation ?? ''],
    queryFn: () => api<Paginated<ProductSummary>>(`/catalog/products/?page_size=50${fmt ? `&orientation=${fmt.orientation}` : ''}`),
    enabled: isCal && Boolean(fmt),
  });
  const product = useQuery({ queryKey: ['product', productSlug], queryFn: () => api<ProductDetail>(`/catalog/products/${productSlug}/`), enabled: Boolean(productSlug) });
  const variant = product.data?.variants.find((v) => v.id === variantId) ?? null;
  // The collection's variant in the chosen format (each desk product sells both A5 orientations).
  useEffect(() => {
    if (!isCal || !product.data) return;
    setVariantId(product.data.variants.find((v) => v.format_code === fmtCode)?.id ?? null);
  }, [isCal, product.data, fmtCode]);
  useEffect(() => {
    if (fmt && !fmt.supported_years.includes(year) && fmt.supported_years.length) setYear(fmt.supported_years[0]!);
  }, [fmt, year]);

  const page: PageSpec | null = useMemo(() => {
    if (isCal) return variant?.page ?? fmt?.page ?? null;
    const factor = custom.unit === 'in' ? 25.4 : 1;
    let w = preset ? preset.w : Number(custom.w) * factor;
    let h = preset ? preset.h : Number(custom.h) * factor;
    if (!Number.isFinite(w) || !Number.isFinite(h) || w < 20 || h < 20 || w > 1200 || h > 1200) return null;
    if (orientation === 'square') h = w;
    else if ((orientation === 'landscape') !== w > h && w !== h) [w, h] = [h, w];
    return customPageSpec(Math.round(w * 100) / 100, Math.round(h * 100) / 100);
  }, [isCal, variant, fmt, preset, custom, orientation]);

  const formatCode = isCal ? variant?.format_code ?? fmtCode ?? '' : '';
  const templates = useQuery({
    queryKey: ['templates-format', formatCode],
    queryFn: () => api<TemplateSummary[]>(`/templates/?format=${encodeURIComponent(formatCode)}`),
    enabled: step === 3 && isCal && Boolean(formatCode),
  });
  const existing = useQuery({ queryKey: ['studio-designs'], queryFn: () => api<{ results: DesignSummary[] }>('/admin/studio/designs/'), enabled: step === 3 });

  const canNext = [Boolean(category), isCal ? Boolean(fmt) : true, isCal ? Boolean(variantId && page && title.trim()) : Boolean(page), start === 'blank' || (start === 'template' && templateSlug) || (start === 'duplicate' && duplicateId) || (start === 'import' && file)][step];

  const create = async () => {
    if (!category || !page) return;
    setBusy(true);
    try {
      let design: DesignDetail;
      if (start === 'duplicate' && duplicateId) {
        design = await api<DesignDetail>(`/admin/studio/designs/${duplicateId}/duplicate/`, { method: 'POST' });
      } else if (start === 'import' && file) {
        if (file.size > 60 * 1024 * 1024) throw new Error('File is too large (max 60 MB).');
        const send = (upload: File) => {
          const form = new FormData();
          form.append('file', upload, upload.name);
          form.append('category', category.id);
          form.append('title', title);
          form.append('width', String(page.widthMm));
          form.append('height', String(page.heightMm));
          return uploadWithProgress<DesignDetail>('/admin/studio/import/', form, setProgress);
        };
        try {
          design = await send(await browserDecodable(file));
        } catch (err) {
          if (!(err instanceof ApiError && err.code === 'svg_too_complex')) throw err;
          setProgress(0);
          design = await send(await rasterizeSvg(file, page));
          toast.info('This SVG was too detailed to split into editable layers, so it was imported as a high-resolution image.');
        }
      } else {
        let doc: DesignDocument;
        if (start === 'template' && templateSlug) {
          doc = (await api<TemplateDetail>(`/templates/${templateSlug}/`)).document;
        } else if (isCal) {
          doc = blankCalendar(page, formatCode, layoutId, undefined, title);
        } else {
          doc = blankDesign(page, category.id, title);
        }
        doc = { ...doc, category: category.id, meta: { ...doc.meta, title } };
        if (isCal) {
          // The chosen format and calendar settings win over whatever the starting point carried.
          doc = {
            ...doc,
            page,
            product: { ...doc.product, productId: product.data?.id ?? null, variantId, formatCode },
            calendar: { ...doc.calendar, year, weekStart, locale },
          };
        }
        design = await api<DesignDetail>('/admin/studio/designs/', { method: 'POST', body: { category: category.id, title, document: doc, variant_id: isCal ? variantId : undefined } });
      }
      router.push(`/design-studio/${design.id}`);
    } catch (err) {
      toast.error(errorMessage(err));
      setBusy(false);
    }
  };

  const tile = (active: boolean) => cn('w-full rounded-md border p-4 text-left transition-colors', active ? 'border-primary bg-card ring-1 ring-primary' : 'border-border bg-card hover:border-foreground/40');

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="New design" description="Create any design: calendars use your Product Management sizes; everything else can be any size." />
      <ol className="mb-6 grid grid-cols-4 gap-2 text-xs">
        {(isCal ? CAL_STEPS : STEPS).map((s, i) => (
          <li key={s} className={cn('border-t-2 pt-2', i <= step ? 'border-primary font-semibold' : 'border-border text-muted-foreground')}>
            {i + 1}. {s}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <ul className="grid gap-3 sm:grid-cols-3">
          {categories.map((c) => (
            <li key={c.id}>
              <button type="button" className={tile(category?.id === c.id)} onClick={() => { setCategory(c); setPreset(null); setVariantId(null); }} data-testid={`cat-${c.id}`}>
                <span className="block font-display text-2xl">{c.label}</span>
                <span className="text-sm text-muted-foreground">{c.description}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {step === 1 &&
        (isCal ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Choose the format first. Every page, layout and template is built for it. Formats are managed in Catalogue → Product formats.</p>
            <div role="radiogroup" aria-label="Calendar format" className="grid max-w-2xl grid-cols-2 gap-3">
              {formats.data?.map((f) => (
                <label key={f.code} className={formatCardClass(fmtCode === f.code)} data-testid={`fmt-${f.code}`}>
                  <input type="radio" name="fmt" className="sr-only" checked={fmtCode === f.code} onChange={() => { setFmtCode(f.code); setTemplateSlug(null); }} />
                  <FormatCardBody name={f.name} widthMm={Number(f.width_mm)} heightMm={Number(f.height_mm)} imageUrl={f.preview_image_url} checked={fmtCode === f.code}
                    description={`${f.pixels.trim[0]} × ${f.pixels.trim[1]} px · ${f.dpi} DPI · bleed ${Number(f.bleed_mm)} mm · safe ${Number(f.safe_margin_mm)} mm · binding ${Number(f.binding_clearance_mm)} mm ${f.binding_position}`} />
                </label>
              ))}
              {formats.isLoading && <p className="text-sm text-muted-foreground">Loading formats…</p>}
              {formats.data?.length === 0 && <p className="text-sm text-destructive">No published formats. Publish one in Catalogue → Product formats.</p>}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">{category?.label}: choose a preset or a custom size.</p>
            <ul className="grid gap-3 sm:grid-cols-3">
              {category?.sizes.map((s) => (
                <li key={s.label}>
                  <button type="button" className={tile(preset?.label === s.label)} onClick={() => { setPreset(s); setOrientation(s.w > s.h ? 'landscape' : s.w === s.h ? 'square' : 'portrait'); }}>
                    <span className="block font-medium">{s.label}</span>
                    <span className="text-xs text-muted-foreground">
                      {s.w} × {s.h} mm
                    </span>
                  </button>
                </li>
              ))}
              <li>
                <button type="button" className={tile(preset === null)} onClick={() => setPreset(null)} data-testid="size-custom">
                  <span className="block font-medium">Custom size</span>
                  <span className="text-xs text-muted-foreground">Any width and height</span>
                </button>
              </li>
            </ul>
          </div>
        ))}

      {step === 2 && (
        <div className="grid gap-6 md:grid-cols-[1fr_280px]">
          <div className="space-y-4">
            {!isCal && preset === null && (
              <div className="grid grid-cols-3 gap-3">
                <Field label="Width" htmlFor="cw">
                  <Input id="cw" inputMode="decimal" value={custom.w} onChange={(e) => setCustom({ ...custom, w: e.target.value })} />
                </Field>
                <Field label="Height" htmlFor="ch">
                  <Input id="ch" inputMode="decimal" value={custom.h} onChange={(e) => setCustom({ ...custom, h: e.target.value })} />
                </Field>
                <Field label="Units" htmlFor="cu">
                  <select id="cu" className="h-11 w-full rounded-xl border border-border bg-card px-3" value={custom.unit} onChange={(e) => setCustom({ ...custom, unit: e.target.value as 'mm' | 'in' })}>
                    <option value="mm">mm</option>
                    <option value="in">inches</option>
                  </select>
                </Field>
              </div>
            )}
            {!isCal && (
              <div className="flex gap-2">
                {(['portrait', 'landscape', 'square'] as const).map((o) => (
                  <Button key={o} variant={orientation === o ? 'default' : 'outline'} onClick={() => setOrientation(o)} className="capitalize">
                    {o}
                  </Button>
                ))}
              </div>
            )}
            <Field label="Design name" htmlFor="dn">
              <Input id="dn" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
            </Field>
            {isCal && (
              <>
                <Field label="Collection" htmlFor="dc" hint={product.data ? `Category: ${product.data.category_name}` : 'The product this design belongs to'}>
                  <select id="dc" data-testid="cal-collection" className="h-11 w-full rounded-xl border border-border bg-card px-3" value={productSlug ?? ''} onChange={(e) => { setProductSlug(e.target.value || null); setVariantId(null); }}>
                    <option value="">Choose a collection…</option>
                    {products.data?.results.map((p) => (
                      <option key={p.id} value={p.slug}>
                        {p.name} · {p.category_name}
                      </option>
                    ))}
                  </select>
                </Field>
                {product.data && !variantId && <p className="text-sm text-destructive">{product.data.name} has no {fmt?.name} variant yet. Add one in Catalogue → Variants.</p>}
                <div className="grid grid-cols-3 gap-3">
                  <Field label="Year" htmlFor="dy">
                    <select id="dy" className="h-11 w-full rounded-xl border border-border bg-card px-3" value={year} onChange={(e) => setYear(Number(e.target.value))}>
                      {(fmt?.supported_years.length ? fmt.supported_years : [2027]).map((y) => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Week starts" htmlFor="dw">
                    <select id="dw" className="h-11 w-full rounded-xl border border-border bg-card px-3" value={weekStart} onChange={(e) => setWeekStart(Number(e.target.value) as 0 | 1)}>
                      <option value={1}>Monday</option>
                      <option value={0}>Sunday</option>
                    </select>
                  </Field>
                  <Field label="Language" htmlFor="dl">
                    <select id="dl" className="h-11 w-full rounded-xl border border-border bg-card px-3" value={locale} onChange={(e) => setLocale(e.target.value as 'en' | 'ml')}>
                      <option value="en">English</option>
                      <option value="ml">Malayalam</option>
                    </select>
                  </Field>
                </div>
                {locale === 'ml' && (
                  <p className="text-xs text-amber-700">Malayalam can be designed and previewed, but print-ready PDF export is blocked until complex-script shaping is enabled on the renderer.</p>
                )}
                <p className="text-xs text-muted-foreground">Calendars start with {fmt?.default_page_count ?? 13} pages: a cover and twelve months. Add, copy or reorder pages in the studio.</p>
              </>
            )}
          </div>
          <div className="rounded-md border border-border bg-card p-4">
            <p className="eyebrow mb-3">Canvas</p>
            {page ? (
              <>
                <div className="relative mx-auto mb-3 border border-border bg-background" style={{ width: page.heightMm > page.widthMm ? 130 : 180, aspectRatio: `${page.widthMm} / ${page.heightMm}` }}>
                  {page.bindingMm ? (
                    <div
                      className="absolute bg-[repeating-linear-gradient(45deg,rgb(180_154_104/0.25)_0_4px,transparent_4px_8px)]"
                      style={page.bindingPosition === 'left' ? { left: 0, top: 0, bottom: 0, width: `${(page.bindingMm / page.widthMm) * 100}%` } : { left: 0, right: 0, top: 0, height: `${(page.bindingMm / page.heightMm) * 100}%` }}
                      title="Binding area"
                    />
                  ) : null}
                  <div className="absolute border border-dashed border-sky-500/60" style={{ inset: `${(page.safeMm / page.heightMm) * 100}% ${(page.safeMm / page.widthMm) * 100}%` }} />
                </div>
                <p className="text-center text-sm font-medium">
                  {page.widthMm} × {page.heightMm} mm
                </p>
                <p className="text-center text-xs text-muted-foreground">
                  {(page.widthMm / 25.4).toFixed(2)} × {(page.heightMm / 25.4).toFixed(2)} in · bleed {page.bleedMm} mm · safe {page.safeMm} mm · {page.dpi} DPI
                  {page.bindingMm ? ` · binding ${page.bindingMm} mm ${page.bindingPosition ?? 'top'}` : ''}
                </p>
              </>
            ) : (
              <p className="text-sm text-destructive">Enter a size between 20 and 1200 mm.</p>
            )}
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-5">
          <ul className="grid gap-3 sm:grid-cols-4">
            {(
              [
                ['blank', 'Blank canvas', <Square key="b" />],
                ['template', 'Editable template', <LayoutTemplate key="t" />],
                ['duplicate', 'Duplicate a design', <Copy key="d" />],
                ['import', 'Import a file', <FileUp key="i" />],
              ] as [Start, string, React.ReactNode][]
            ).map(([k, label, icon]) => (
              <li key={k}>
                <button type="button" className={tile(start === k)} onClick={() => setStart(k)} data-testid={`start-${k}`} disabled={k === 'template' && !isCal}>
                  <span className="mb-2 block [&_svg]:size-5">{icon}</span>
                  <span className="font-medium">{label}</span>
                  {k === 'template' && !isCal && <span className="block text-xs text-muted-foreground">Calendar templates only for now</span>}
                </button>
              </li>
            ))}
          </ul>
          {start === 'blank' && isCal && (
            <div>
              <p className="mb-2 text-sm text-muted-foreground">Starting month layout (change any month later, {LAYOUT_LIBRARY.length} layouts available)</p>
              <select className="h-11 w-full max-w-md rounded-xl border border-border bg-card px-3" value={layoutId} onChange={(e) => setLayoutId(e.target.value)}>
                {LAYOUT_LIBRARY.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
          )}
          {start === 'template' && (
            <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {templates.data?.map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => setTemplateSlug(t.slug)} className={cn('w-full rounded-md border p-2 text-left', templateSlug === t.slug ? 'border-primary ring-1 ring-primary' : 'border-border')}>
                    <TemplateThumb slug={t.slug} aspect={page ? page.heightMm / page.widthMm : 1.4} />
                    <span className="mt-1 block text-sm">{t.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {start === 'duplicate' && (
            <ul className="max-h-80 divide-y divide-border overflow-y-auto rounded-md border border-border bg-card">
              {existing.data?.results.map((d) => (
                <li key={d.id}>
                  <button type="button" onClick={() => setDuplicateId(d.id)} className={cn('flex w-full items-center justify-between px-4 py-3 text-left text-sm', duplicateId === d.id && 'bg-secondary')}>
                    {d.title} <span className="text-xs text-muted-foreground">{d.category}</span>
                    {duplicateId === d.id && <Check className="size-4" />}
                  </button>
                </li>
              ))}
              {!existing.data?.results.length && <li className="px-4 py-3 text-sm text-muted-foreground">No studio designs yet.</li>}
            </ul>
          )}
          {start === 'import' && (
            <label
              className={cn('block cursor-pointer space-y-3 rounded-md border-2 border-dashed bg-card p-6 transition-colors', dragOver ? 'border-primary bg-secondary' : 'border-border hover:border-foreground/40')}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files?.[0]; if (f) setFile(f); }}
            >
              <span className="flex items-center gap-3">
                <FileUp className="size-6 text-muted-foreground" aria-hidden />
                <span>
                  <span className="block font-medium">{file ? file.name : 'Drop a file here or click to choose'}</span>
                  <span className="text-xs text-muted-foreground">{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : 'Up to 60 MB'}</span>
                </span>
              </span>
              <input type="file" className="sr-only" accept={IMPORT_ACCEPT} onChange={(e) => setFile(e.target.files?.[0] ?? null)} aria-label="Design file" data-testid="import-file" />
              <ul className="grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                <li><strong className="text-foreground">SVG</strong>, fully editable: every shape, colour and text becomes its own layer</li>
                <li><strong className="text-foreground">ZIP</strong>, Everfold template package (fully editable)</li>
                <li><strong className="text-foreground">PDF / AI</strong>, each page becomes a design page (print resolution)</li>
                <li><strong className="text-foreground">Images</strong>, PNG, JPG, WEBP, AVIF, HEIC, GIF, BMP, TIFF, PSD, ICO… placed as artwork</li>
              </ul>
            </label>
          )}
          {busy && start === 'import' && progress > 0 && (
            <div className="h-1.5 overflow-hidden rounded-full bg-secondary" aria-label="Upload progress">
              <div className="h-full bg-primary transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          )}
        </div>
      )}

      {/* Sticky on phones and tablets so the next step is always reachable without scrolling past long lists. */}
      <div className="sticky bottom-0 z-20 -mx-4 mt-8 flex justify-between gap-3 border-t border-border bg-background/95 px-4 py-3 safe-bottom supports-[backdrop-filter]:backdrop-blur-sm md:static md:mx-0 md:bg-transparent md:px-0 md:pb-0 md:pt-5 md:backdrop-blur-none">
        <Button variant="outline" onClick={() => (step === 0 ? router.push('/admin/studio') : setStep(step - 1))}>
          <ArrowLeft /> Back
        </Button>
        {step < 3 ? (
          <Button onClick={() => setStep(step + 1)} disabled={!canNext} data-testid="new-next">
            Continue <ArrowRight />
          </Button>
        ) : (
          <Button variant="accent" onClick={create} loading={busy} disabled={!canNext || !page} data-testid="open-studio">
            Open Design Studio
          </Button>
        )}
      </div>
    </div>
  );
}
