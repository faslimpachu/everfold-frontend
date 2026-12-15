'use client';

import { convertDocumentFormat, findElement, isCalendar, LAUNCH_FORMATS, pageLabel } from '@cal/design-core';
import { useSyncHolidays } from '@/features/calendar-editor/holidays';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  CalendarHeart,
  Check,
  CloudOff,
  Copy,
  Download,
  Eye,
  FileDown,
  Frame,
  Gem,
  Grid3x3,
  Image as ImageIcon,
  LayoutTemplate,
  Layers,
  Loader2,
  Palette,
  PanelsTopLeft,
  PictureInPicture2,
  Redo2,
  Save,
  Shapes,
  Sparkles,
  Square,
  Type,
  Undo2,
  Upload,
  Files,
  CaseSensitive,
  FilePlus2,
  RectangleVertical,
  RectangleHorizontal,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form-controls';
import { ErrorState, Spinner } from '@/components/ui/misc';
import { Dialog } from '@/components/ui/overlays';
import { DatesPanel, TemplatesPanel } from '@/features/calendar-editor/components/design-panels';
import { PhotosPanel } from '@/features/calendar-editor/components/photos-panel';
import { PreviewDialog } from '@/features/calendar-editor/components/preview-dialog';
import { ArrangeBar, GeometryFields, GridProperties, ImageProperties, LayersList, PageProperties, ShapeProperties, TextProperties } from '@/features/calendar-editor/components/properties-panel';
import { PanelSection } from '@/features/calendar-editor/components/controls';
import { clearBackup, readBackup, useAutosave } from '@/features/calendar-editor/hooks/use-autosave';
import { LazyPagePreview } from '@/features/calendar-editor/render/lazy-preview';
import { releaseImages } from '@/features/calendar-editor/render/image-cache';
import { useEditor, type SaveStatus } from '@/features/calendar-editor/store/editor-store';
import { useMediaQuery } from '@/hooks/use-media-query';
import { api, errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { DesignDetail, ProductDetail, ProductFormat } from '@/types/api';
import { AlignmentBar, GraphicProps, ImageDesignerProps, OpacityControl, PatternProps, ShapeDesignerProps, TextEffectsProps } from './designer-properties';
import {
  BackgroundsPanel,
  CalendarLayoutLibrary,
  FontLibraryPanel,
  FramesPanel,
  GraphicsPanel,
  GridsPanel,
  PagesPanel,
  addBlankPage,
  ShapesPanel,
  StylesPanel,
  TextLibraryPanel,
} from './library-panels';
import { AssetsPanel } from './assets-panel';
import { insertAsset, type CreativeAsset } from './asset-insert';
import { MockupDialog, type SceneId } from './mockup-dialog';

const EditorCanvas = dynamic(() => import('@/features/calendar-editor/components/editor-canvas'), { ssr: false, loading: () => <div className="grid h-full place-items-center"><Spinner label="Loading canvas" /></div> });

type Tab = 'assets' | 'templates' | 'layouts' | 'text' | 'fonts' | 'styles' | 'photos' | 'frames' | 'grids' | 'shapes' | 'graphics' | 'backgrounds' | 'dates' | 'layers' | 'pages';

const TABS: { key: Tab; label: string; icon: React.ReactNode; calendarOnly?: boolean }[] = [
  { key: 'assets', label: 'Assets', icon: <Gem /> },
  { key: 'templates', label: 'Templates', icon: <LayoutTemplate />, calendarOnly: true },
  { key: 'layouts', label: 'Layouts', icon: <PanelsTopLeft />, calendarOnly: true },
  { key: 'text', label: 'Text', icon: <Type /> },
  { key: 'fonts', label: 'Fonts', icon: <CaseSensitive /> },
  { key: 'styles', label: 'Styles', icon: <Palette /> },
  { key: 'photos', label: 'Uploads', icon: <ImageIcon /> },
  { key: 'frames', label: 'Frames', icon: <Frame /> },
  { key: 'grids', label: 'Grids', icon: <Grid3x3 /> },
  { key: 'shapes', label: 'Shapes', icon: <Shapes /> },
  { key: 'graphics', label: 'Graphics', icon: <Sparkles /> },
  { key: 'backgrounds', label: 'Backgrounds', icon: <Square /> },
  { key: 'dates', label: 'Dates', icon: <CalendarHeart />, calendarOnly: true },
  { key: 'layers', label: 'Layers', icon: <Layers /> },
  { key: 'pages', label: 'Pages', icon: <Files /> },
];

function SaveBadge({ status }: { status: SaveStatus }) {
  const map: Record<SaveStatus, [string, React.ReactNode]> = {
    saved: ['All changes saved', <Check key="s" className="size-3.5 text-success" />],
    dirty: ['Unsaved changes', <span key="d" className="size-2 rounded-full bg-warning" />],
    saving: ['Saving…', <Loader2 key="l" className="size-3.5 animate-spin" />],
    error: ['Save failed: retrying', <CloudOff key="e" className="size-3.5 text-destructive" />],
    offline: ['Offline: kept on this device', <CloudOff key="o" className="size-3.5 text-warning" />],
    conflict: ['Changed elsewhere', <CloudOff key="c" className="size-3.5 text-destructive" />],
  };
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground" role="status" data-testid="save-status" data-status={status}>
      {map[status][1]}
      {map[status][0]}
    </span>
  );
}

function PropertiesColumn() {
  const sel = useEditor((s) => (s.doc && s.selectedId ? findElement(s.doc, s.selectedId)?.element ?? null : null));
  const count = useEditor((s) => s.selectedIds.length);
  if (!sel)
    return (
      <>
        <p className="pt-3 text-sm text-muted-foreground">Select a layer to edit it. Shift-click for multiple, ⌘/Ctrl+G to group, double-click a photo to crop.</p>
        <PageProperties />
        <LayersList />
      </>
    );
  return (
    <div className="divide-y divide-border">
      {count > 1 && <AlignmentBar />}
      {sel.type === 'text' && (
        <>
          <TextProperties el={sel} />
          <TextEffectsProps el={sel} />
        </>
      )}
      {sel.type === 'pattern' && <PatternProps el={sel} />}
      {sel.type === 'image' && (
        <>
          <ImageProperties el={sel} />
          <ImageDesignerProps el={sel} />
        </>
      )}
      {sel.type === 'calendarGrid' && <GridProperties el={sel} />}
      {sel.type === 'shape' && (
        <>
          <ShapeDesignerProps el={sel} />
          <ShapeProperties el={sel} />
        </>
      )}
      {sel.type === 'graphic' && (
        <>
          <GraphicProps el={sel} />
          <PanelSection>
            <OpacityControl el={sel} />
          </PanelSection>
        </>
      )}
      <PanelSection title="Arrange">
        <ArrangeBar el={sel} />
        <GeometryFields el={sel} />
        {sel.type !== 'shape' && sel.type !== 'graphic' && <OpacityControl el={sel} />}
      </PanelSection>
      {count === 1 && <AlignmentBar />}
    </div>
  );
}

function PublishDialog({ open, onOpenChange, designId, title, formatCode }: { open: boolean; onOpenChange: (o: boolean) => void; designId: string; title: string; formatCode: string }) {
  const router = useRouter();
  const cats = useQuery({ queryKey: ['tpl-cats'], queryFn: () => api<{ results: { id: number; name: string; slug: string }[] }>('/admin/template-categories/?page_size=100'), enabled: open });
  const templates = useQuery({
    queryKey: ['tpl-same-format', formatCode],
    queryFn: () => api<{ results: { id: number; name: string; format_code: string; current_version_number: number | null }[] }>(`/admin/templates/?page_size=100&format_code=${encodeURIComponent(formatCode)}`),
    enabled: open && formatCode !== 'CUSTOM',
  });
  const [mode, setMode] = useState<'new' | 'existing'>('new');
  const [form, setForm] = useState({ name: title, category: '', template_id: '', notes: '', live: false });
  const [busy, setBusy] = useState(false);
  const publish = async () => {
    setBusy(true);
    try {
      const res = await api<{ template_id: number; version: number }>(`/admin/studio/designs/${designId}/publish/`, {
        method: 'POST',
        body: { name: form.name, category: form.category || 'general', template_id: mode === 'existing' ? form.template_id : undefined, notes: form.notes },
      });
      if (form.live) await api(`/admin/templates/${res.template_id}/`, { method: 'PATCH', body: { is_active: true } });
      toast.success(`Published as template version ${res.version}${form.live ? ', now live for customers' : ' (draft)'}`);
      onOpenChange(false);
      router.push('/admin/templates');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Publish as template" description="Publishing creates an immutable template version. Existing customer designs and paid orders keep the version they started from.">
      <div className="space-y-3">
        <div className="flex gap-2">
          <Button size="sm" variant={mode === 'new' ? 'default' : 'outline'} onClick={() => setMode('new')}>New template</Button>
          <Button size="sm" variant={mode === 'existing' ? 'default' : 'outline'} onClick={() => setMode('existing')} disabled={!templates.data?.results.length}>
            New version of existing
          </Button>
        </div>
        {mode === 'new' ? (
          <>
            <Field label="Template name" htmlFor="pub-name">
              <Input id="pub-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="Category" htmlFor="pub-cat">
              <Select id="pub-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="">General</option>
                {cats.data?.results.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          </>
        ) : (
          <Field label="Template" htmlFor="pub-tpl">
            <Select id="pub-tpl" value={form.template_id} onChange={(e) => setForm({ ...form, template_id: e.target.value })}>
              <option value="">Choose…</option>
              {templates.data?.results.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} (v{t.current_version_number ?? 0})
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="Version notes" htmlFor="pub-notes">
          <Textarea id="pub-notes" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-5" checked={form.live} onChange={(e) => setForm({ ...form, live: e.target.checked })} />
          Make it available to customers now
        </label>
        <Button className="w-full" onClick={publish} loading={busy} disabled={mode === 'existing' && !form.template_id}>
          Publish
        </Button>
      </div>
    </Dialog>
  );
}

export function DesignerStudio({ designId }: { designId: string }) {
  const isWide = useMediaQuery('(min-width: 1024px)');
  const design = useQuery({ queryKey: ['design', designId], queryFn: () => api<DesignDetail>(`/designs/${designId}/`), staleTime: Infinity, refetchOnMount: 'always' });
  const doc = useEditor((s) => s.doc);
  const loadedId = useEditor((s) => s.designId);
  const status = useEditor((s) => s.saveStatus);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const assets = useEditor((s) => s.assets);
  const holidays = useEditor((s) => s.holidays);
  const pageIndex = useEditor((s) => s.pageIndex);
  const title = useEditor((s) => s.title);
  const { saveNow } = useAutosave();
  const [tab, setTab] = useState<Tab>('text');
  const [preview, setPreview] = useState(false);
  const [mockup, setMockup] = useState(false);
  const [mockupScene, setMockupScene] = useState<SceneId | undefined>(undefined);
  const [publish, setPublish] = useState(false);
  const [exporting, setExporting] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (!design.data || loadedId === design.data.id) return;
    useEditor.getState().init(design.data);
    const backup = readBackup(design.data.id);
    if (backup && backup.revision >= design.data.revision && JSON.stringify(backup.doc.pages) !== JSON.stringify(design.data.document.pages)) {
      if (window.confirm('Restore unsaved changes found on this device?')) useEditor.getState().replaceDocument(backup.doc);
      else clearBackup(design.data.id);
    }
    if (isCalendar(design.data.document)) setTab('layouts');
  }, [design.data, loadedId]);
  useEffect(() => () => {
    useEditor.getState().reset();
    releaseImages();
  }, []);

  useSyncHolidays(doc);

  const assetUrl = useCallback((id: string) => assets[id]?.editorUrl ?? null, [assets]);

  const run = async (label: string, fn: () => Promise<void>) => {
    setExporting(true);
    try {
      if (!(await saveNow({ force: true }))) throw new Error('Save the design first');
      await fn();
    } catch (err) {
      toast.error(`${label}: ${errorMessage(err)}`);
    } finally {
      setExporting(false);
    }
  };
  const exportPdf = () =>
    run('Export PDF', async () => {
      const res = await api<{ url: string; warnings: { message: string }[] }>(`/admin/studio/designs/${designId}/export-pdf/`, { method: 'POST' });
      window.open(res.url, '_blank', 'noopener');
      if (res.warnings.length) toast.message(`Exported with ${res.warnings.length} preflight warning(s): e.g. ${res.warnings[0]!.message}`);
    });
  const exportPng = async () => {
    const { default: Konva } = await import('konva');
    const stage = Konva.stages.find((s) => s.container().closest('[data-testid="editor-canvas"]'));
    if (!stage) return;
    const group = stage.findOne('.page-bg')?.getParent();
    const url = group?.toDataURL({ pixelRatio: 3, mimeType: 'image/png' }) ?? stage.toDataURL({ pixelRatio: 2 });
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title || 'design'}-page-${pageIndex + 1}.png`;
    a.click();
  };
  // Orientation change: a converted COPY in the other launch format; the original is never altered.
  const currentFormat = doc?.product.formatCode ?? '';
  const otherFormats = isCalendar(doc ?? ({} as never)) ? LAUNCH_FORMATS.filter((c) => c !== currentFormat && !(currentFormat === 'DESK' && c === 'A5_LANDSCAPE')) : [];
  const copyAsFormat = (code: string) =>
    run('Change format', async () => {
      const formats = await api<ProductFormat[]>('/catalog/formats/');
      const target = formats.find((f) => f.code === code);
      if (!target) throw new Error(`${code} is not a published format`);
      const slug = design.data?.product?.slug;
      const product = slug ? await api<ProductDetail>(`/catalog/products/${slug}/`).catch(() => null) : null;
      const variant = product?.variants.find((v) => v.format_code === code) ?? null;
      const { doc: converted, warnings } = convertDocumentFormat(useEditor.getState().doc!, variant?.page ?? target.page, code);
      const copyTitle = `${title || 'Design'} (${target.name})`.slice(0, 120);
      converted.meta = { ...converted.meta, title: copyTitle };
      converted.product = { ...converted.product, productId: product?.id ?? null, variantId: variant?.id ?? null };
      const created = await api<DesignDetail>('/admin/studio/designs/', {
        method: 'POST',
        body: { category: converted.category ?? 'calendar', title: copyTitle, document: converted, variant_id: variant?.id },
      });
      const review = warnings.filter((w) => w.code !== 'letterboxed');
      toast.message(`${target.name} copy created`, {
        description: review.length
          ? `${review.length} item(s) to review: e.g. ${review[0]!.message} Layouts were scaled to fit, never stretched.`
          : 'Layouts were scaled to fit, never stretched. Review each page before publishing.',
        duration: 10000,
      });
      router.push(`/design-studio/${created.id}`);
    });
  const duplicate = () =>
    run('Duplicate', async () => {
      const copy = await api<DesignDetail>(`/admin/studio/designs/${designId}/duplicate/`, { method: 'POST' });
      router.push(`/design-studio/${copy.id}`);
    });

  if (design.isError) return <div className="container max-w-md py-20"><ErrorState message={errorMessage(design.error)} onRetry={() => design.refetch()} /></div>;
  if (!doc || !design.data) return <div className="grid h-dvh place-items-center"><Spinner label="Opening design" /></div>;
  if (!isWide)
    return (
      <div className="grid h-dvh place-items-center p-6 text-center">
        <div className="max-w-sm space-y-3">
          <h1 className="font-display text-3xl">Open on a larger screen</h1>
          <p className="text-muted-foreground">The Creative Design Studio is built for tablets in landscape and desktops (1024 px+). Customers get a dedicated mobile editor.</p>
          <Button asChild variant="outline">
            <Link href="/admin/studio">Back to designs</Link>
          </Button>
        </div>
      </div>
    );

  const calendar = isCalendar(doc);
  const tabs = TABS.filter((t) => !t.calendarOnly || calendar);
  const page = doc.pages[pageIndex];
  const aspect = doc.page.heightMm / doc.page.widthMm;
  const thumbUrl = (id: string) => assets[id]?.thumbUrl ?? null;

  return (
    <div className="grid h-dvh grid-rows-[52px_1fr_92px] bg-[#EDE8E0] text-foreground">
      <header className="flex items-center gap-2 border-b border-border bg-card px-3">
        <Button asChild variant="ghost" size="icon-sm" aria-label="Back to designs">
          <Link href="/admin/studio">
            <ArrowLeft />
          </Link>
        </Button>
        <input
          value={title}
          onChange={(e) => useEditor.getState().setTitle(e.target.value)}
          className="w-64 rounded border border-transparent bg-transparent px-2 py-1 font-display text-xl hover:border-border focus:border-border"
          aria-label="Document name"
          maxLength={120}
        />
        <span className="text-xs text-muted-foreground">
          {doc.page.widthMm} × {doc.page.heightMm} mm · {design.data.category}
        </span>
        <SaveBadge status={status} />
        <div className="ml-auto flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" aria-label="Undo (Ctrl+Z)" disabled={!canUndo} onClick={() => useEditor.getState().undo()}>
            <Undo2 />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Redo (Ctrl+Shift+Z)" disabled={!canRedo} onClick={() => useEditor.getState().redo()}>
            <Redo2 />
          </Button>
          <span className="mx-1 h-6 w-px bg-border" />
          <Button variant="ghost" size="sm" onClick={() => setPreview(true)}>
            <Eye /> Preview
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setMockup(true)}>
            <PictureInPicture2 /> Mockup
          </Button>
          <div className="group relative">
            <Button variant="ghost" size="sm" loading={exporting}>
              <Download /> Export
            </Button>
            <div className="invisible absolute right-0 top-full z-50 w-56 rounded-md border border-border bg-card p-1 shadow-lift group-focus-within:visible group-hover:visible">
              <button type="button" className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm hover:bg-secondary" onClick={exportPdf} data-testid="export-pdf">
                <FileDown className="size-4" /> Print-ready PDF (all pages)
              </button>
              <button type="button" className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm hover:bg-secondary" onClick={exportPng}>
                <ImageIcon className="size-4" /> PNG of this page (preview)
              </button>
              <a className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm hover:bg-secondary" href={`/api/v1/admin/studio/designs/${designId}/package/`}>
                <Upload className="size-4" /> Template package (.zip)
              </a>
            </div>
          </div>
          <div className="group relative">
            <Button variant="ghost" size="sm" onClick={duplicate} data-testid="duplicate">
              <Copy /> Duplicate
            </Button>
            {otherFormats.length > 0 && (
              <div className="invisible absolute right-0 top-full z-50 w-64 rounded-md border border-border bg-card p-1 shadow-lift group-focus-within:visible group-hover:visible">
                <button type="button" className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm hover:bg-secondary" onClick={duplicate}>
                  <Copy className="size-4" /> Duplicate (same format)
                </button>
                {otherFormats.map((code) => (
                  <button key={code} type="button" className="flex w-full items-start gap-2 rounded px-3 py-2 text-left text-sm hover:bg-secondary" onClick={() => copyAsFormat(code)} disabled={exporting} data-testid={`copy-as-${code}`}>
                    {code === 'A5_PORTRAIT' ? <RectangleVertical className="mt-0.5 size-4" /> : <RectangleHorizontal className="mt-0.5 size-4" />}
                    <span>
                      Copy as {code === 'A5_PORTRAIT' ? 'A5 Portrait' : 'A5 Landscape'}
                      <span className="block text-xs text-muted-foreground">Scaled to fit, never stretched. This design stays as it is.</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              if (await saveNow({ force: true })) {
                await api(`/designs/${designId}/versions/`, { method: 'POST', body: { label: 'Draft' } });
                toast.success('Draft saved');
              }
            }}
          >
            <Save /> Save draft
          </Button>
          <Button variant="accent" size="sm" onClick={() => setPublish(true)} data-testid="publish">
            Publish
          </Button>
        </div>
      </header>

      <div className="grid min-h-0 grid-cols-[76px_300px_1fr_300px]">
        <nav className="no-scrollbar flex flex-col gap-0.5 overflow-y-auto border-r border-border bg-card py-2" aria-label="Studio tools">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn('mx-1.5 flex flex-col items-center gap-1 rounded-md py-2 text-[10.5px] [&_svg]:size-[18px]', tab === t.key ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground')}
              aria-pressed={tab === t.key}
              data-testid={`tab-${t.key}`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </nav>
        <aside className="min-h-0 overflow-y-auto border-r border-border bg-card px-4 py-2" aria-label="Library">
          {tab === 'assets' && <AssetsPanel onOpenMockup={(scene) => (setMockupScene(scene), setMockup(true))} />}
          {tab === 'templates' && <TemplatesPanel productSlug={design.data.product?.slug ?? ''} variantId={design.data.variant?.id ?? null} />}
          {tab === 'layouts' && <CalendarLayoutLibrary />}
          {tab === 'text' && <TextLibraryPanel />}
          {tab === 'fonts' && <FontLibraryPanel />}
          {tab === 'styles' && <StylesPanel />}
          {tab === 'photos' && <PhotosPanel />}
          {tab === 'frames' && <FramesPanel />}
          {tab === 'grids' && <GridsPanel />}
          {tab === 'shapes' && <ShapesPanel />}
          {tab === 'graphics' && <GraphicsPanel />}
          {tab === 'backgrounds' && <BackgroundsPanel />}
          {tab === 'dates' && <DatesPanel />}
          {tab === 'layers' && <LayersList />}
          {tab === 'pages' && <PagesPanel />}
        </aside>
        <main
          className="relative min-h-0"
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('application/x-everfold-asset')) {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'copy';
            }
          }}
          onDrop={async (e) => {
            const raw = e.dataTransfer.getData('application/x-everfold-asset');
            if (!raw) return;
            e.preventDefault();
            const native = e.nativeEvent;
            const asset = JSON.parse(raw) as CreativeAsset;
            // drop point → page millimetres via the canvas page group
            const { default: Konva } = await import('konva');
            const stage = Konva.stages.find((s) => s.container().closest('[data-testid="editor-canvas"]'));
            const root = stage?.findOne('.page-root');
            let at: { x: number; y: number } | undefined;
            if (stage && root) {
              stage.setPointersPositions(native);
              at = root.getRelativePointerPosition() ?? undefined;
            }
            const res = insertAsset(asset, at);
            if (res.inserted) toast.success(`${asset.name} added`);
            if (res.skipped.length) toast.message(`Skipped: ${res.skipped.join(', ')}`);
          }}
        >
          <EditorCanvas designer />
        </main>
        <aside className="min-h-0 overflow-y-auto border-l border-border bg-card px-4 py-2" aria-label="Properties">
          <PropertiesColumn />
        </aside>
      </div>

      <footer className="flex items-center gap-2 overflow-x-auto border-t border-border bg-card px-3">
        {doc.pages.map((p, i) => (
          <button
            key={p.id}
            type="button"
            onClick={() => useEditor.getState().setPage(i)}
            className={cn('shrink-0 rounded border-2 p-0.5', i === pageIndex ? 'border-accent' : 'border-transparent hover:border-border')}
            style={{ width: Math.min(54, 64 / aspect) }}
            aria-label={pageLabel(p, 'en')}
            aria-current={i === pageIndex ? 'page' : undefined}
          >
            <LazyPagePreview doc={doc} pageIndex={i} aspect={aspect} assetUrl={thumbUrl} holidays={holidays} />
            <span className="block truncate text-center text-[9px] text-muted-foreground">{p.kind === 'page' ? i + 1 : pageLabel(p, 'en').slice(0, 3)}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => addBlankPage()}
          className="grid shrink-0 place-items-center self-stretch rounded border-2 border-dashed border-border px-3 text-muted-foreground hover:border-accent hover:text-accent"
          aria-label="Add a page after the current one"
          title="Add page"
          data-testid="footer-add-page"
        >
          <FilePlus2 className="size-4" />
          <span className="text-[9px]">Add page</span>
        </button>
        <Button variant="outline" size="sm" className="shrink-0" onClick={() => setTab('pages')}>
          Manage pages
        </Button>
      </footer>

      <PreviewDialog open={preview} onOpenChange={setPreview} doc={doc} assetUrl={assetUrl} holidays={holidays} startIndex={pageIndex} />
      {mockup && page && (
        <MockupDialog open={mockup} onOpenChange={(o) => (setMockup(o), !o && setMockupScene(undefined))} doc={doc} pageIndex={pageIndex} assetUrl={assetUrl} holidays={holidays} initialScene={mockupScene} />
      )}
      <PublishDialog open={publish} onOpenChange={setPublish} designId={designId} title={title} formatCode={doc.product.formatCode} />
    </div>
  );
}
