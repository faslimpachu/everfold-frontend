'use client';

import { checkDesign, pageLabel, type DesignIssue } from '@cal/design-core';
import { useSyncHolidays } from '../holidays';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CalendarHeart,
  Check,
  CloudOff,
  Eye,
  Image as ImageIcon,
  LayoutTemplate,
  Layers,
  Loader2,
  MoreHorizontal,
  Redo2,
  Save,
  Shapes,
  ShoppingBag,
  Type,
  Undo2,
  CircleHelp,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ErrorState, Spinner } from '@/components/ui/misc';
import { BottomSheet, Dialog } from '@/components/ui/overlays';
import { useMediaQuery } from '@/hooks/use-media-query';
import { api, ApiError, errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { Cart, DesignDetail } from '@/types/api';
import { clearBackup, readBackup, useAutosave } from '../hooks/use-autosave';
import { LazyPagePreview } from '../render/lazy-preview';
import { releaseImages } from '../render/image-cache';
import { useEditor, type SaveStatus } from '../store/editor-store';
import { DatesPanel, ElementsPanel, LayoutsPanel, TemplatesPanel, TextPanel } from './design-panels';
import { PhotosPanel } from './photos-panel';
import { PreviewDialog } from './preview-dialog';
import { ImageProperties, LayersList, PageProperties, SelectionProperties, TextProperties, useSelected, arrange, GridProperties, ShapeProperties } from './properties-panel';
import { ThumbnailExporter } from './thumbnail-exporter';
import { GuidedTour, useTour, type TourStep } from '@/features/onboarding/guided-tour';
import { COMMERCE_ENABLED, TOUR_ENABLED } from '@/lib/features';
import { money, track } from '@/lib/analytics';

const EditorCanvas = dynamic(() => import('./editor-canvas'), { ssr: false, loading: () => <div className="grid h-full place-items-center"><Spinner label="Loading editor" /></div> });

type PanelKey = 'templates' | 'photos' | 'layouts' | 'text' | 'elements' | 'dates' | 'layers';

const DESKTOP_TABS: { key: PanelKey; label: string; icon: React.ReactNode }[] = [
  { key: 'templates', label: 'Templates', icon: <LayoutTemplate /> },
  { key: 'photos', label: 'Photos', icon: <ImageIcon /> },
  { key: 'layouts', label: 'Layouts', icon: <Layers /> },
  { key: 'text', label: 'Text', icon: <Type /> },
  { key: 'elements', label: 'Elements', icon: <Shapes /> },
  { key: 'dates', label: 'Dates', icon: <CalendarHeart /> },
];

function SaveIndicator({ status }: { status: SaveStatus }) {
  const map: Record<SaveStatus, { label: string; icon: React.ReactNode; tone: string }> = {
    saved: { label: 'Saved', icon: <Check className="size-3.5" />, tone: 'text-success' },
    dirty: { label: 'Unsaved changes', icon: <span className="size-2 rounded-full bg-warning" />, tone: 'text-muted-foreground' },
    saving: { label: 'Saving…', icon: <Loader2 className="size-3.5 animate-spin" />, tone: 'text-muted-foreground' },
    error: { label: 'Save failed: retrying', icon: <CloudOff className="size-3.5" />, tone: 'text-destructive' },
    offline: { label: 'Offline. Saved on this device', icon: <CloudOff className="size-3.5" />, tone: 'text-warning' },
    conflict: { label: 'Changed elsewhere', icon: <CloudOff className="size-3.5" />, tone: 'text-destructive' },
  };
  const s = map[status];
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs', s.tone)} role="status" aria-live="polite" data-testid="save-status" data-status={status}>
      {s.icon}
      <span className="hidden sm:inline">{s.label}</span>
    </span>
  );
}

function PanelBody({ panel, productSlug, variantId, onDone }: { panel: PanelKey; productSlug: string; variantId: number | null; onDone?: () => void }) {
  switch (panel) {
    case 'templates':
      return <TemplatesPanel productSlug={productSlug} variantId={variantId} />;
    case 'photos':
      return <PhotosPanel onPlaced={onDone} />;
    case 'layouts':
      return <LayoutsPanel />;
    case 'text':
      return <TextPanel onAdded={onDone} />;
    case 'elements':
      return <ElementsPanel onAdded={onDone} />;
    case 'dates':
      return <DatesPanel />;
    case 'layers':
      return (
        <>
          <PageProperties />
          <LayersList />
        </>
      );
  }
}

function MonthStrip() {
  const doc = useEditor((s) => s.doc);
  const pageIndex = useEditor((s) => s.pageIndex);
  const assets = useEditor((s) => s.assets);
  const holidays = useEditor((s) => s.holidays);
  const assetUrl = useCallback((id: string) => assets[id]?.thumbUrl ?? null, [assets]);
  if (!doc) return null;
  const aspect = doc.page.heightMm / doc.page.widthMm;
  return (
    <nav aria-label="Pages" className="no-scrollbar flex gap-2 overflow-x-auto px-3 py-2">
      {doc.pages.map((p, i) => (
        <button
          key={p.id}
          type="button"
          onClick={() => useEditor.getState().setPage(i)}
          className={cn('w-16 shrink-0 rounded-md border-2 p-0.5 text-center', i === pageIndex ? 'border-accent' : 'border-transparent hover:border-border')}
          aria-current={i === pageIndex ? 'page' : undefined}
          aria-label={pageLabel(p, doc.calendar.locale)}
        >
          <LazyPagePreview doc={doc} pageIndex={i} aspect={aspect} assetUrl={assetUrl} holidays={holidays} className="rounded-sm" />
          <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">{pageLabel(p, 'en').slice(0, 3)}</span>
        </button>
      ))}
    </nav>
  );
}

function MonthChips() {
  const doc = useEditor((s) => s.doc);
  const pageIndex = useEditor((s) => s.pageIndex);
  if (!doc) return null;
  return (
    <nav aria-label="Months" className="no-scrollbar flex gap-1.5 overflow-x-auto px-3 py-1.5">
      {doc.pages.map((p, i) => (
        <button
          key={p.id}
          type="button"
          onClick={() => useEditor.getState().setPage(i)}
          ref={(node) => {
            if (node && i === pageIndex) node.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
          }}
          className={cn('min-h-10 shrink-0 rounded-full px-3.5 text-sm', i === pageIndex ? 'bg-primary text-primary-foreground' : 'bg-secondary')}
          aria-current={i === pageIndex ? 'page' : undefined}
        >
          {p.kind === 'cover' ? 'Cover' : pageLabel(p, 'en').slice(0, 3)}
        </button>
      ))}
    </nav>
  );
}

export function Studio({ designId, welcome = false, templateId }: { designId: string; welcome?: boolean; templateId?: number }) {
  const router = useRouter();
  const qc = useQueryClient();
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const design = useQuery({ queryKey: ['design', designId], queryFn: () => api<DesignDetail>(`/designs/${designId}/`), staleTime: Infinity, refetchOnMount: 'always' });
  const doc = useEditor((s) => s.doc);
  const loadedId = useEditor((s) => s.designId);
  const saveStatus = useEditor((s) => s.saveStatus);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const assets = useEditor((s) => s.assets);
  const holidays = useEditor((s) => s.holidays);
  const pageIndex = useEditor((s) => s.pageIndex);
  const title = useEditor((s) => s.title);
  const isTemplateDraft = useEditor((s) => s.isTemplateDraft);
  const selected = useSelected();
  const cropMode = useEditor((s) => s.cropMode);
  const { saveNow } = useAutosave();

  const [panel, setPanel] = useState<PanelKey>('photos');
  const [sheet, setSheet] = useState<PanelKey | 'selection' | 'text-edit' | 'text-font' | 'text-style' | 'more' | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [restore, setRestore] = useState<ReturnType<typeof readBackup>>(null);
  // Customers get a short, skippable studio tour the first time (after the first preview closes).
  const canOrder = COMMERCE_ENABLED && !isTemplateDraft;
  const tour = useTour('studio-v1', TOUR_ENABLED && Boolean(doc) && !previewOpen && !restore && !isTemplateDraft);
  const [issues, setIssues] = useState<DesignIssue[] | null>(null);
  const [exporting, setExporting] = useState(false);
  const [adding, setAdding] = useState(false);

  // Initialise the store from the server copy, and offer to restore unsaved local edits
  useEffect(() => {
    if (!design.data || loadedId === design.data.id) return;
    useEditor.getState().init(design.data);
    // Customization funnel: the studio opened a design (no design content or ids are sent).
    if (!design.data.is_template_draft) track('customization_start', { source: welcome ? 'quick_customize' : 'studio' });
    const backup = readBackup(design.data.id);
    if (backup && backup.revision >= design.data.revision && JSON.stringify(backup.doc.pages) !== JSON.stringify(design.data.document.pages)) setRestore(backup);
    else if (backup) clearBackup(design.data.id);
    if (welcome) {
      // Quick Customize: preview all months first, then adjust (only once)
      setPreviewOpen(true);
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [design.data, loadedId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => {
    useEditor.getState().reset();
    releaseImages();
  }, []);

  useSyncHolidays(doc);

  const assetUrl = useCallback((id: string) => assets[id]?.editorUrl ?? null, [assets]);

  const reloadFromServer = async () => {
    const fresh = await api<DesignDetail>(`/designs/${designId}/`);
    clearBackup(designId);
    useEditor.getState().init(fresh);
    qc.setQueryData(['design', designId], fresh);
    toast.success('Loaded the latest version');
  };

  const overwriteServer = async () => {
    const fresh = await api<DesignDetail>(`/designs/${designId}/`);
    useEditor.setState({ revision: fresh.revision, saveStatus: 'dirty' });
    await saveNow({ force: true });
  };

  const publishTemplate = async () => {
    if (!templateId) return;
    const notes = window.prompt('Version notes (what changed?)', '') ?? '';
    const ok = await saveNow({ force: true });
    if (!ok) return toast.error('Save the design first');
    try {
      const v = await api<{ version: number }>(`/admin/templates/${templateId}/versions/`, { method: 'POST', body: { design_id: designId, notes, make_current: true } });
      toast.success(`Published template version ${v.version}. New customer designs will use it; existing designs keep their version.`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const manualSave = async () => {
    const ok = await saveNow({ force: true });
    if (!ok) return toast.error('Could not save. Check your connection');
    try {
      await api(`/designs/${designId}/versions/`, { method: 'POST', body: { label: 'Saved' } });
      toast.success('Design saved');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const startAddToCart = () => {
    if (!doc) return;
    const found = checkDesign(doc, Object.fromEntries(Object.entries(assets).map(([k, a]) => [k, { width: a.width, height: a.height }])));
    if (found.length) setIssues(found);
    else void proceedAddToCart();
  };

  const proceedAddToCart = async () => {
    setIssues(null);
    setAdding(true);
    const ok = await saveNow({ force: true });
    if (!ok) {
      setAdding(false);
      return toast.error('Please wait until your design is saved');
    }
    setExporting(true);
  };

  const finishAddToCart = async (blobs: Blob[]) => {
    setExporting(false);
    try {
      const form = new FormData();
      form.append('revision', String(useEditor.getState().revision));
      blobs.forEach((b, i) => form.append(`page_${i}`, b, `page-${i}.jpg`));
      await api(`/designs/${designId}/previews/`, { method: 'POST', body: form }).catch(() => undefined); // thumbnails are best-effort
      const cart = await api<Cart>('/cart/items/', { method: 'POST', body: { design_id: designId, quantity: 1 } });
      const added = cart?.items?.find((i) => i.design.id === designId);
      if (added) {
        track('add_to_cart', {
          currency: 'INR',
          value: money(added.unit_price),
          items: [{ item_id: added.product.slug, item_name: added.product.name, item_variant: added.variant.name, price: money(added.unit_price), quantity: 1 }],
        });
      }
      await qc.invalidateQueries({ queryKey: ['cart'] });
      router.push('/cart');
    } catch (err) {
      const msg = err instanceof ApiError && err.details ? `${err.message} ${err.details.join(' ')}` : errorMessage(err);
      toast.error(msg);
    } finally {
      setAdding(false);
    }
  };

  if (design.isError) {
    return (
      <div className="container max-w-md py-20">
        <ErrorState message={design.error instanceof ApiError && design.error.status === 404 ? 'This design could not be found. It may belong to another account. Try logging in.' : errorMessage(design.error)} onRetry={() => design.refetch()} />
        <Button asChild variant="link" className="mt-4">
          <Link href="/account/designs">Go to my designs</Link>
        </Button>
      </div>
    );
  }
  if (!doc || !design.data) return <div className="grid h-dvh place-items-center"><Spinner label="Opening your design" /></div>;

  const productSlug = design.data.product?.slug ?? '';
  const variantId = design.data.variant?.id ?? null;
  const page = doc.pages[pageIndex];
  const backHref = isTemplateDraft ? '/admin/templates' : '/account/designs';

  const topActions = (
    <>
      <Button variant="ghost" size="icon-sm" onClick={() => useEditor.getState().undo()} disabled={!canUndo} aria-label="Undo">
        <Undo2 />
      </Button>
      <Button variant="ghost" size="icon-sm" onClick={() => useEditor.getState().redo()} disabled={!canRedo} aria-label="Redo">
        <Redo2 />
      </Button>
      {TOUR_ENABLED && !isTemplateDraft && (
        <Button variant="ghost" size="icon-sm" onClick={tour.start} aria-label="Show the editing tour" title="How to edit" data-testid="studio-tour-replay">
          <CircleHelp />
        </Button>
      )}
    </>
  );

  const tourSteps: TourStep[] = [
    {
      eyebrow: 'Your studio',
      title: 'Make every page yours',
      body: 'Everything on your calendar can be changed: photos, layouts, words, fonts and colours. Here is a 30-second tour. Your work saves automatically.',
    },
    {
      target: '[data-tour="studio-canvas"]',
      title: 'Edit right on the page',
      body: isDesktop
        ? 'Click a photo or text to select it. Drag to move it, use the corner handles to resize, and double-click text to type.'
        : 'Tap a photo or text to select it. Drag to move it, use the handles to resize, and tap Edit to change words. Swipe to change month.',
    },
    { target: '[data-tour="studio-pages"]', title: 'Cover and 12 months', body: 'Jump between the cover and each month here. Every page can have its own photos and layout.' },
    { target: '[data-tour="studio-photos"]', title: 'Your photos', body: 'Upload photos, then tap one to place it. Empty frames fill automatically; select a photo to replace or reposition it.' },
    { target: '[data-tour="studio-layouts"]', title: 'Layouts', body: 'Try a different layout for this month, or use one for all 12. Your photos move into the new frames.' },
    { target: '[data-tour="studio-text"]', title: 'Text and fonts', body: 'Add your name, captions and ready-made font combinations. Every line stays editable.' },
    { target: '[data-tour="studio-dates"]', title: 'Important dates', body: 'Add birthdays and anniversaries once; they appear on the right day of every month.' },
    { target: '[data-tour="studio-elements"]', title: 'Elements and more', body: 'Graphics, shapes, frames, backgrounds and design assets, plus templates and page layers.' },
    { target: '[data-tour="studio-preview"]', title: 'Preview before you order', body: 'See every page exactly as it will print, with a check for photos that might print blurry.' },
    { target: '[data-tour="studio-continue"]', title: 'Happy with it?', body: 'Continue to add your calendar to the cart. You can come back and edit until you place the order.' },
  ];

  const dialogs = (
    <>
      <GuidedTour tourKey="studio-v1" steps={tourSteps} open={tour.open} onClose={tour.close} />
      <PreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        doc={doc}
        assetUrl={assetUrl}
        holidays={holidays}
        startIndex={pageIndex}
        footer={
          canOrder ? (
            <Button variant="accent" className="w-full" onClick={() => { setPreviewOpen(false); startAddToCart(); }}>
              <ShoppingBag /> Add to cart
            </Button>
          ) : !isTemplateDraft && !COMMERCE_ENABLED ? (
            // Ordering is postponed. Phones have no room for the header note, and open on this preview.
            <p className="pb-1 text-center text-sm text-white/80" data-testid="ordering-soon-preview">
              Ordering opens soon. Your design is saved.
            </p>
          ) : null
        }
      />
      <Dialog open={Boolean(restore)} onOpenChange={(o) => !o && setRestore(null)} title="Restore unsaved changes?" description="We found edits on this device that hadn't reached our servers.">
        <div className="flex gap-2">
          <Button
            className="flex-1"
            onClick={() => {
              if (restore) useEditor.getState().replaceDocument(restore.doc);
              setRestore(null);
            }}
          >
            Restore my edits
          </Button>
          <Button variant="outline" onClick={() => { clearBackup(designId); setRestore(null); }}>
            Discard
          </Button>
        </div>
      </Dialog>
      <Dialog open={saveStatus === 'conflict'} onOpenChange={() => undefined} title="This design changed somewhere else" description="It was edited on another device or tab. Choose which version to keep.">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button className="flex-1" onClick={reloadFromServer}>
            Load the latest version
          </Button>
          <Button variant="outline" className="flex-1" onClick={overwriteServer}>
            Keep my version
          </Button>
        </div>
      </Dialog>
      <Dialog open={Boolean(issues)} onOpenChange={(o) => !o && setIssues(null)} title="Before you order" description="Please review these points.">
        <ul className="mb-4 max-h-64 space-y-2 overflow-y-auto text-sm">
          {issues?.map((i, n) => (
            <li key={n} className={cn('rounded-lg px-3 py-2', i.level === 'error' ? 'bg-destructive/10 text-destructive' : 'bg-warning/10')}>
              {i.pageIndex !== null && doc.pages[i.pageIndex] ? <strong>{pageLabel(doc.pages[i.pageIndex]!, 'en')}: </strong> : null}
              {i.message}
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          {!issues?.some((i) => i.level === 'error') && (
            <Button className="flex-1" onClick={proceedAddToCart}>
              Continue anyway
            </Button>
          )}
          <Button variant="outline" className="flex-1" onClick={() => setIssues(null)}>
            Keep editing
          </Button>
        </div>
      </Dialog>
      {exporting && <ThumbnailExporter doc={doc} assetUrl={assetUrl} holidays={holidays} onDone={finishAddToCart} />}
    </>
  );

  if (isDesktop) {
    return (
      <div className="grid h-dvh grid-rows-[56px_1fr_auto] bg-secondary/40">
        <header className="flex items-center gap-3 border-b border-border bg-card px-3">
          <Button asChild variant="ghost" size="icon-sm" aria-label="Back">
            <Link href={backHref}>
              <ArrowLeft />
            </Link>
          </Button>
          <input
            value={title}
            onChange={(e) => useEditor.getState().setTitle(e.target.value)}
            className="w-64 rounded-md border border-transparent bg-transparent px-2 py-1 font-display text-lg hover:border-border focus:border-border"
            aria-label="Design title"
            maxLength={120}
          />
          <SaveIndicator status={saveStatus} />
          <div className="ml-auto flex items-center gap-1">
            {topActions}
            <Button variant="outline" size="sm" onClick={() => setPreviewOpen(true)} data-tour="studio-preview">
              <Eye /> Preview
            </Button>
            <Button variant="outline" size="sm" onClick={manualSave}>
              <Save /> Save
            </Button>
            {!isTemplateDraft && !COMMERCE_ENABLED && (
              <span className="hidden items-center rounded-full bg-secondary px-3 text-xs font-medium text-muted-foreground lg:inline-flex" data-testid="ordering-soon">
                Ordering opens soon. Your design is saved.
              </span>
            )}
            {canOrder && (
              <Button variant="accent" size="sm" onClick={startAddToCart} loading={adding} data-testid="add-to-cart" data-tour="studio-continue">
                <ShoppingBag /> Add to cart · ₹{Number(design.data.variant?.price ?? 0).toLocaleString('en-IN')}
              </Button>
            )}
            {isTemplateDraft && templateId && (
              <Button variant="accent" size="sm" onClick={publishTemplate}>
                Publish as new template version
              </Button>
            )}
          </div>
        </header>
        <div className="grid min-h-0 grid-cols-[72px_320px_1fr_320px]">
          <nav className="flex flex-col gap-1 border-r border-border bg-card py-2" aria-label="Tools">
            {DESKTOP_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setPanel(t.key)}
                className={cn('mx-1.5 flex flex-col items-center gap-1 rounded-lg py-2.5 text-[11px] [&_svg]:size-5', panel === t.key ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:bg-secondary/70')}
                aria-pressed={panel === t.key}
                data-tour={`studio-${t.key}`}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </nav>
          <aside className="min-h-0 overflow-y-auto border-r border-border bg-card px-4 py-2" aria-label="Panel">
            <PanelBody panel={panel} productSlug={productSlug} variantId={variantId} />
          </aside>
          <main className="relative min-h-0" data-tour="studio-canvas">
            <EditorCanvas />
          </main>
          <aside className="min-h-0 overflow-y-auto border-l border-border bg-card px-4 py-2" aria-label="Properties">
            {selected ? (
              <>
                <SelectionProperties onReplacePhoto={() => setPanel('photos')} />
                {/* the layer stack stays in view while editing, like a desktop design tool */}
                <div className="border-t border-border">
                  <LayersList />
                </div>
              </>
            ) : (
              <>
                <p className="pt-3 text-sm text-muted-foreground">Select something on the page to edit it. Double-click a photo to reposition it.</p>
                <PageProperties />
                <LayersList />
              </>
            )}
          </aside>
        </div>
        <footer className="border-t border-border bg-card" data-tour="studio-pages">
          <MonthStrip />
        </footer>
        {dialogs}
      </div>
    );
  }

  // ---------------- Mobile layout ----------------
  const openSheet = (k: NonNullable<typeof sheet>) => setSheet(k);
  const closeSheet = () => setSheet(null);
  const toolBtn = 'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] [&_svg]:size-5';

  const contextualTools = selected ? (
    selected.type === 'image' ? (
      <>
        <button type="button" className={toolBtn} onClick={() => openSheet('photos')}>
          <ImageIcon /> {selected.assetId ? 'Replace' : 'Add'}
        </button>
        {selected.assetId && (
          <button type="button" className={toolBtn} onClick={() => useEditor.getState().setCropMode(!cropMode)}>
            <LayoutTemplate /> {cropMode ? 'Done' : 'Adjust'}
          </button>
        )}
        <button type="button" className={toolBtn} onClick={() => openSheet('selection')}>
          <MoreHorizontal /> Options
        </button>
        <button type="button" className={toolBtn} onClick={() => arrange(selected.id, 'delete')}>
          ✕ Delete
        </button>
      </>
    ) : selected.type === 'text' ? (
      <>
        <button type="button" className={toolBtn} onClick={() => openSheet('text-edit')} data-testid="edit-text">
          <Type /> Edit
        </button>
        <button type="button" className={toolBtn} onClick={() => openSheet('text-font')}>
          <span className="font-display text-base">Aa</span> Font
        </button>
        <button type="button" className={toolBtn} onClick={() => openSheet('text-style')}>
          <Shapes /> Style
        </button>
        <button type="button" className={toolBtn} onClick={() => openSheet('selection')}>
          <MoreHorizontal /> More
        </button>
      </>
    ) : (
      <>
        <button type="button" className={toolBtn} onClick={() => openSheet('selection')}>
          <Shapes /> Style
        </button>
        <button type="button" className={toolBtn} onClick={() => useEditor.getState().select(null)}>
          <Check /> Done
        </button>
      </>
    )
  ) : (
    <>
      <button type="button" className={toolBtn} onClick={() => openSheet('photos')} data-testid="tool-photos" data-tour="studio-photos">
        <ImageIcon /> Photos
      </button>
      <button type="button" className={toolBtn} onClick={() => openSheet('layouts')} data-tour="studio-layouts">
        <Layers /> Layout
      </button>
      <button type="button" className={toolBtn} onClick={() => openSheet('text')} data-tour="studio-text">
        <Type /> Text
      </button>
      <button type="button" className={toolBtn} onClick={() => openSheet('dates')} data-tour="studio-dates">
        <CalendarHeart /> Dates
      </button>
      <button type="button" className={toolBtn} onClick={() => openSheet('more')} data-tour="studio-elements">
        <MoreHorizontal /> More
      </button>
    </>
  );

  const sheetTitle: Record<string, string> = {
    photos: 'Photos', layouts: 'Layout', text: 'Text', dates: 'Important dates', more: 'More', templates: 'Templates', elements: 'Elements',
    layers: 'Page & layers', selection: 'Options', 'text-edit': 'Edit text', 'text-font': 'Font', 'text-style': 'Text style',
  };

  return (
    <div className="flex h-dvh flex-col bg-secondary/40">
      <header className="flex h-14 shrink-0 items-center gap-1 border-b border-border bg-card px-1.5">
        <Button asChild variant="ghost" size="icon" aria-label="Back">
          <Link href={backHref}>
            <ArrowLeft />
          </Link>
        </Button>
        <SaveIndicator status={saveStatus} />
        <div className="ml-auto flex items-center">
          {topActions}
          <Button variant="ghost" size="icon-sm" onClick={() => setPreviewOpen(true)} aria-label="Preview" data-tour="studio-preview">
            <Eye />
          </Button>
          {canOrder && (
            <Button variant="accent" size="sm" className="ml-1" onClick={startAddToCart} loading={adding} data-testid="add-to-cart" data-tour="studio-continue">
              Continue
            </Button>
          )}
        </div>
      </header>
      <div className="shrink-0 border-b border-border bg-card" data-tour="studio-pages">
        <MonthChips />
      </div>
      <main className="relative min-h-0 flex-1" data-tour="studio-canvas">
        <EditorCanvas compact />
        {page && (
          <p className="pointer-events-none absolute bottom-2 left-0 right-0 text-center text-[11px] text-muted-foreground">
            {selected ? 'Drag to move · handles to resize' : 'Tap to select · swipe to change month'}
          </p>
        )}
      </main>
      <nav className="safe-bottom flex shrink-0 border-t border-border bg-card px-1" aria-label="Editing tools">
        {contextualTools}
      </nav>

      <BottomSheet open={sheet !== null} onOpenChange={(o) => !o && closeSheet()} title={sheet ? sheetTitle[sheet] ?? '' : ''}>
        {sheet === 'more' ? (
          <div className="grid grid-cols-2 gap-2 py-2">
            {(['templates', 'elements', 'layers'] as const).map((k) => (
              <Button key={k} variant="outline" onClick={() => setSheet(k)}>
                {sheetTitle[k]}
              </Button>
            ))}
            <Button variant="outline" onClick={() => { closeSheet(); void manualSave(); }}>
              <Save /> Save version
            </Button>
            <div className="col-span-2">
              <label className="text-xs font-medium text-muted-foreground" htmlFor="m-title">
                Design name
              </label>
              <input id="m-title" value={title} maxLength={120} onChange={(e) => useEditor.getState().setTitle(e.target.value)} className="mt-1 h-11 w-full rounded-lg border border-border bg-card px-3" />
            </div>
          </div>
        ) : sheet === 'selection' && selected ? (
          selected.type === 'image' ? (
            <ImageProperties el={selected} onReplace={() => setSheet('photos')} />
          ) : selected.type === 'calendarGrid' ? (
            <GridProperties el={selected} />
          ) : selected.type === 'shape' ? (
            <ShapeProperties el={selected} />
          ) : (
            <SelectionProperties />
          )
        ) : (sheet === 'text-edit' || sheet === 'text-font' || sheet === 'text-style') && selected?.type === 'text' ? (
          <TextProperties el={selected} section={sheet === 'text-edit' ? 'content' : sheet === 'text-font' ? 'font' : 'style'} />
        ) : sheet && !['selection', 'text-edit', 'text-font', 'text-style', 'more'].includes(sheet) ? (
          <PanelBody panel={sheet as PanelKey} productSlug={productSlug} variantId={variantId} onDone={closeSheet} />
        ) : null}
      </BottomSheet>
      {dialogs}
    </div>
  );
}
