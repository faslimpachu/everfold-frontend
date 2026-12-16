'use client';

import { TOUR_ENABLED } from '@/lib/features';
import { distributePhotos, setEvents, setFamilyName, type DesignDocument, type PersonalEvent } from '@cal/design-core';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, ImagePlus, Loader2, Pencil, Plus, RotateCcw, Trash2, Wand2 } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/form-controls';
import { ErrorState } from '@/components/ui/misc';
import { api, errorMessage } from '@/lib/api';
import { FormatCardBody, formatCardClass, ORIENTATION_COPY } from '@/features/storefront/format-card';
import { cn, formatINR } from '@/lib/utils';
import { EASE_OUT } from '@/components/motion/reveal';
import { TemplatePreview } from '@/features/storefront/template-card';
import type { AssetInfo, DesignDetail, Paginated, ProductDetail, ProductSummary, SiteSettings, TemplateDetail, TemplateSummary } from '@/types/api';
import { EventEditor } from '../components/design-panels';
import { useUploads } from '../hooks/use-uploads';
import { TemplatePicker } from './template-picker';
import { GuidedTour, TourRoadmap, useTour, type TourStep } from '@/features/onboarding/guided-tour';
import { CreateShell } from './create-shell';

const STEPS = ['Calendar', 'Template', 'Photos', 'Name', 'Dates'] as const;
const STORE_KEY = 'quick-customize';

interface WizardState {
  productSlug: string | null;
  variantId: number | null;
  templateSlug: string | null;
  /** template category filter on the design step (restored when coming back) */
  templateFilter: string;
  photoIds: string[];
  familyName: string;
  events: PersonalEvent[];
  weekStart: 0 | 1;
}

const empty: WizardState = { productSlug: null, variantId: null, templateSlug: null, templateFilter: 'all', photoIds: [], familyName: '', events: [], weekStart: 1 };

function loadState(): WizardState {
  try {
    const raw = sessionStorage.getItem(STORE_KEY);
    return raw ? { ...empty, ...(JSON.parse(raw) as WizardState) } : empty;
  } catch {
    return empty;
  }
}

export function QuickCustomize() {
  const router = useRouter();
  const params = useSearchParams();
  const [state, setState] = useState<WizardState>(empty);
  const [step, setStep] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const [creating, setCreating] = useState(false);
  const [editingEvent, setEditingEvent] = useState<PersonalEvent | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Hydrate from session + URL params
  useEffect(() => {
    const saved = loadState();
    const product = params.get('product');
    const variant = params.get('variant');
    const template = params.get('template');
    const next = { ...saved };
    if (product && product !== saved.productSlug) Object.assign(next, { productSlug: product, variantId: variant ? Number(variant) : null, templateSlug: null });
    else if (variant) next.variantId = Number(variant);
    if (template) next.templateSlug = template;
    setState(next);
    setStep(next.productSlug && next.variantId ? (next.templateSlug ? 2 : 1) : 0);
    setHydrated(true);
  }, [params]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      sessionStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch {
      /* ignore */
    }
  }, [state, hydrated]);

  const update = (patch: Partial<WizardState>) => setState((s) => ({ ...s, ...patch }));

  const products = useQuery({ queryKey: ['products-all'], queryFn: () => api<Paginated<ProductSummary>>('/catalog/products/?page_size=50') });
  const product = useQuery({
    queryKey: ['product', state.productSlug],
    queryFn: () => api<ProductDetail>(`/catalog/products/${state.productSlug}/`),
    enabled: Boolean(state.productSlug),
  });
  const variant = product.data?.variants.find((v) => v.id === state.variantId) ?? null;
  const templates = useQuery({
    queryKey: ['templates', state.productSlug, state.variantId],
    queryFn: () => api<TemplateSummary[]>(`/templates/?product=${state.productSlug}&variant=${state.variantId}`),
    enabled: Boolean(state.productSlug && state.variantId),
  });
  const library = useQuery({ queryKey: ['assets'], queryFn: () => api<{ results: AssetInfo[] }>('/assets/') });
  const site = useQuery({ queryKey: ['site'], queryFn: () => api<SiteSettings>('/site/'), staleTime: 10 * 60_000 });
  const year = site.data?.calendar_year;
  const reduce = useReducedMotion();
  const selectedTemplate = templates.data?.find((t) => t.slug === state.templateSlug) ?? null;
  const goTo = (n: number) => {
    setStep(n);
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  };

  // When a product loads, pick its default variant if none chosen
  useEffect(() => {
    if (product.data && !variant) {
      const v = product.data.variants.find((x) => x.is_default) ?? product.data.variants[0];
      if (v) {
        update({ variantId: v.id });
        // Arrived from a product page/link: the calendar is already chosen, so go straight to designs.
        if (step === 0 && params.get('product') === product.data.slug) setStep(1);
      }
    }
  }, [product.data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Template must match the chosen size
  useEffect(() => {
    if (templates.data && state.templateSlug && !templates.data.some((t) => t.slug === state.templateSlug)) update({ templateSlug: null });
  }, [templates.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const [uploaded, setUploaded] = useState<AssetInfo[]>([]);
  const onUploaded = useCallback((asset: AssetInfo) => {
    setUploaded((list) => [asset, ...list.filter((a) => a.id !== asset.id)]);
    setState((s) => ({ ...s, photoIds: s.photoIds.includes(asset.id) ? s.photoIds : [...s.photoIds, asset.id] }));
  }, []);
  const uploads = useUploads(onUploaded);
  const allAssets = useMemo(() => {
    const map = new Map<string, AssetInfo>();
    [...uploaded, ...(library.data?.results ?? [])].forEach((a) => map.has(a.id) || map.set(a.id, a));
    return [...map.values()];
  }, [uploaded, library.data]);
  const assetsById = useMemo(() => Object.fromEntries(allAssets.map((a) => [a.id, a])), [allAssets]);

  const aspect = variant ? variant.page.heightMm / variant.page.widthMm : 1.414;

  /** Shown beside a disabled Continue so nobody is left wondering why it does nothing. */
  const NEXT_HINT = ['Choose a calendar to continue', 'Tap a design to continue', 'Add at least one photo to continue'];
  // First visit after choosing a design: a short, skippable guide to what happens next.
  const cameWithTemplate = Boolean(params.get('template'));
  const tour = useTour('create-wizard-v1', TOUR_ENABLED && hydrated && cameWithTemplate && Boolean(selectedTemplate));
  const tourSteps: TourStep[] = [
    {
      eyebrow: 'Welcome',
      title: selectedTemplate ? `Great choice: ${selectedTemplate.name}` : 'Let’s make your calendar',
      body: 'Here is how your calendar comes together. It takes about five minutes, and everything stays editable until you order.',
      content: (
        <TourRoadmap
          items={[
            { title: 'Size and design', body: 'Already chosen, and you can still switch.', done: true },
            { title: 'Add your photos', body: 'We place them across the months for you.' },
            { title: 'Your name and dates', body: 'Birthdays and anniversaries print on the right day.' },
            { title: 'Fine-tune in the studio', body: 'Change photos, layouts, fonts and colours on any page.' },
            { title: 'Preview and order', body: 'See every page exactly as it will print.' },
          ]}
        />
      ),
    },
    {
      target: '[data-tour="wizard-progress"]',
      title: 'Five quick steps',
      body: 'Your progress is shown here. You can go back at any time; nothing you add is lost.',
    },
    {
      target: '[data-tour="wizard-bar"]',
      title: 'Continue when you are ready',
      body: 'This bar always tells you what is needed next. Tap Continue to move on; the last step opens your calendar in the studio.',
    },
  ];
  const canNext = [Boolean(state.productSlug && state.variantId), Boolean(state.templateSlug), state.photoIds.length > 0 && !uploads.busy, true, true][step];

  const create = async () => {
    if (!state.templateSlug || !state.variantId) return;
    setCreating(true);
    try {
      const template = await api<TemplateDetail>(`/templates/${state.templateSlug}/`);
      let doc: DesignDocument = template.document;
      doc = distributePhotos(doc, state.photoIds.filter((id) => assetsById[id]));
      if (state.familyName.trim()) doc = setFamilyName(doc, state.familyName.trim());
      doc = setEvents(doc, state.events);
      const docYear = doc.calendar.year;
      doc = { ...doc, calendar: { ...doc.calendar, weekStart: state.weekStart }, meta: { ...doc.meta, title: state.familyName.trim() ? `${state.familyName.trim()} ${docYear}` : doc.meta.title } };
      const design = await api<DesignDetail>('/designs/', {
        method: 'POST',
        body: { variant_id: state.variantId, template_version_id: template.current_version_id, document: doc, title: doc.meta.title },
      });
      sessionStorage.removeItem(STORE_KEY);
      router.push(`/studio/${design.id}?welcome=1`);
    } catch (err) {
      toast.error(errorMessage(err));
      setCreating(false);
    }
  };

  if (!hydrated) return <CreateShell />;

  return (
    <div className={cn('container min-h-[85dvh] pb-36 pt-6 md:pt-10', step === 1 ? 'max-w-6xl' : 'max-w-3xl')}>
      <GuidedTour tourKey="create-wizard-v1" steps={tourSteps} open={tour.open} onClose={tour.close} />
      <div className="mb-2 flex justify-end">
        <button type="button" onClick={tour.start} className="-my-2 inline-flex min-h-11 items-center px-1 text-[12px] font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline" data-testid="wizard-tour-replay">
          How this works
        </button>
      </div>
      <ol className="mb-6 flex items-center gap-1 text-xs" aria-label="Progress" data-tour="wizard-progress">
        {STEPS.map((label, i) => (
          <li key={label} className="flex flex-1 flex-col gap-1.5">
            <span className={cn('h-1 rounded-full transition-colors duration-500', i <= step ? 'bg-primary' : 'bg-muted')} />
            <span className={cn('hidden sm:block', i === step ? 'font-semibold' : 'text-muted-foreground')} aria-current={i === step ? 'step' : undefined}>
              {i + 1}. {label}
            </span>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <section aria-labelledby="s0">
          <p className="eyebrow">Step 1 of 5</p>
          <h1 id="s0" className="mt-4 text-[clamp(2.1rem,4vw,3rem)] leading-[1.05]">Which calendar would you like?</h1>
          {products.isError && <ErrorState message={errorMessage(products.error)} onRetry={() => products.refetch()} />}
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {products.data?.results.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => {
                    update({ productSlug: p.slug, variantId: null, templateSlug: null });
                    // On phones the format choice sits below the list: bring it into view.
                    window.setTimeout(() => document.getElementById('wizard-size')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }), 350);
                  }}
                  className={cn('flex w-full items-center gap-3 rounded-[10px] border bg-card p-3 text-left transition-colors', state.productSlug === p.slug ? 'border-primary ring-1 ring-primary' : 'border-border hover:border-foreground/30')}
                  aria-pressed={state.productSlug === p.slug}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.image && <img src={p.image.url} alt="" className="size-16 rounded-lg object-cover" />}
                  <span className="flex-1">
                    <span className="block font-medium">{p.name}</span>
                    <span className="text-sm text-muted-foreground">from {formatINR(p.price_from)}</span>
                  </span>
                  {state.productSlug === p.slug && <Check className="size-5 text-foreground" />}
                </button>
              </li>
            ))}
          </ul>
          {product.data && product.data.variants.length > 1 && (
            <fieldset className="mt-6 scroll-mt-24" id="wizard-size">
              <legend className="mb-3 font-medium">{product.data.variants.every((v) => v.orientation) ? 'Choose your format' : 'Size'}</legend>
              {product.data.variants.every((v) => v.orientation) ? (
                <div role="radiogroup" className="grid grid-cols-2 gap-3">
                  {product.data.variants.map((v) => (
                    <label key={v.id} className={formatCardClass(v.id === state.variantId)} data-testid={`wizard-format-${v.orientation}`}>
                      <input type="radio" name="wizard-format" className="sr-only" checked={v.id === state.variantId} onChange={() => update({ variantId: v.id, templateSlug: null })} />
                      <FormatCardBody
                        name={v.format?.name ?? v.name}
                        widthMm={v.page.widthMm}
                        heightMm={v.page.heightMm}
                        imageUrl={v.format?.preview_image_url}
                        description={ORIENTATION_COPY[v.orientation!]}
                        price={formatINR(v.price)}
                        checked={v.id === state.variantId}
                      />
                    </label>
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {product.data.variants.map((v) => (
                    <button key={v.id} type="button" onClick={() => update({ variantId: v.id, templateSlug: null })} className={cn('min-h-11 rounded-full border px-4 text-sm', v.id === state.variantId ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card')}>
                      {v.name} · {formatINR(v.price)}
                    </button>
                  ))}
                </div>
              )}
            </fieldset>
          )}
        </section>
      )}

      {step === 1 && (
        <TemplatePicker
          templates={templates.data}
          loading={templates.isLoading}
          selected={state.templateSlug}
          onSelect={(slug) => update({ templateSlug: slug })}
          aspect={aspect}
          filter={state.templateFilter || 'all'}
          onFilter={(templateFilter) => update({ templateFilter })}
          meta={{ year, product: product.data?.name, size: product.data && product.data.variants.length > 1 ? variant?.name : undefined }}
        />
      )}

      {step === 2 && (
        <section aria-labelledby="s2">
          <p className="eyebrow">Step 3 of 5</p>
          <h1 id="s2" className="mt-4 text-[clamp(2.1rem,4vw,3rem)] leading-[1.05]">Add your photos</h1>
          <p className="mt-1 text-muted-foreground">Pick 13 for a different photo every month, or fewer and we&apos;ll repeat them. Your photos stay private.</p>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="sr-only"
            data-testid="quick-photo-input"
            onChange={(e) => {
              if (e.target.files?.length) void uploads.addFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <Button className="mt-4 w-full sm:w-auto" variant="accent" size="lg" onClick={() => fileRef.current?.click()}>
            <ImagePlus /> Choose photos
          </Button>
          <p className="mt-2 text-xs text-muted-foreground">By uploading you confirm you own these photos or have permission to print them.</p>
          {uploads.items.some((u) => u.status !== 'done') && (
            <ul className="mt-4 space-y-2">
              {uploads.items.filter((u) => u.status !== 'done').map((u) => (
                <li key={u.key} className="flex items-center gap-3 rounded-lg border border-border bg-card p-2 text-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={u.previewUrl} alt="" className="size-10 rounded object-cover" />
                  <span className="min-w-0 flex-1 truncate">{u.status === 'error' ? <span className="text-destructive">{u.error}</span> : `Uploading ${Math.round(u.progress * 100)}%`}</span>
                  {u.status === 'uploading' && <Loader2 className="size-4 animate-spin" />}
                  {u.status === 'error' && (
                    <Button size="icon-sm" variant="ghost" onClick={() => uploads.retry(u.key)} aria-label="Retry">
                      <RotateCcw />
                    </Button>
                  )}
                  {u.status === 'error' && (
                    <Button size="icon-sm" variant="ghost" onClick={() => uploads.dismiss(u.key)} aria-label="Dismiss">
                      ✕
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-6 text-sm font-medium">
            Selected {state.photoIds.length} {state.photoIds.length === 1 ? 'photo' : 'photos'}
          </p>
          <ul className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {allAssets.map((a) => {
              const order = state.photoIds.indexOf(a.id);
              return (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => update({ photoIds: order >= 0 ? state.photoIds.filter((x) => x !== a.id) : [...state.photoIds, a.id] })}
                    className={cn('relative block aspect-square w-full overflow-hidden rounded-lg border-2', order >= 0 ? 'border-primary' : 'border-transparent opacity-70')}
                    aria-pressed={order >= 0}
                    aria-label={order >= 0 ? `Photo ${order + 1}, tap to remove` : 'Tap to use this photo'}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={a.thumbUrl} alt="" className="size-full object-cover" loading="lazy" />
                    {order >= 0 && <span className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{order + 1}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {step === 3 && (
        <section aria-labelledby="s3" className="space-y-4">
          <p className="eyebrow">Step 4 of 5</p>
          <h1 id="s3" className="mt-4 text-[clamp(2.1rem,4vw,3rem)] leading-[1.05]">Whose calendar is it?</h1>
          <Field label="Name for the cover" htmlFor="q-name" hint="e.g. The Menon Family, Aarav & Diya, or your company name">
            <Input id="q-name" value={state.familyName} onChange={(e) => update({ familyName: e.target.value })} maxLength={80} autoComplete="off" />
          </Field>
        </section>
      )}

      {step === 4 && (
        <section aria-labelledby="s4" className="space-y-4">
          <p className="eyebrow">Step 5 of 5</p>
          <h1 id="s4" className="mt-4 text-[clamp(2.1rem,4vw,3rem)] leading-[1.05]">Add important dates</h1>
          <p className="text-muted-foreground">Birthdays and anniversaries are highlighted on the right day. You can add more later.</p>
          {editingEvent ? (
            <div className="rounded-xl border border-border bg-card p-4">
              <EventEditor
                event={editingEvent}
                palette={['#C0643C', '#2F6F73', '#B5475B', '#1F4E79']}
                onCancel={() => setEditingEvent(null)}
                onSave={(ev) => {
                  update({ events: [...state.events.filter((x) => x.id !== ev.id), ev] });
                  setEditingEvent(null);
                }}
              />
            </div>
          ) : (
            <>
              <ul className="divide-y divide-border rounded-xl border border-border bg-card">
                {state.events.length === 0 && <li className="p-4 text-sm text-muted-foreground">No dates yet.</li>}
                {state.events.map((ev) => (
                  <li key={ev.id} className="flex items-center gap-3 px-4 py-2">
                    <span className="size-3 rounded-full" style={{ backgroundColor: ev.color }} />
                    <span className="flex-1 text-sm">
                      <strong className="font-medium">{ev.title}</strong> · {new Date(`${ev.date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                    </span>
                    <Button size="icon-sm" variant="ghost" onClick={() => setEditingEvent(ev)} aria-label={`Edit ${ev.title}`}>
                      <Pencil />
                    </Button>
                    <Button size="icon-sm" variant="ghost" onClick={() => update({ events: state.events.filter((x) => x.id !== ev.id) })} aria-label={`Delete ${ev.title}`}>
                      <Trash2 />
                    </Button>
                  </li>
                ))}
              </ul>
              <Button
                variant="outline"
                onClick={() =>
                  setEditingEvent({ id: `ev_${Date.now().toString(36)}`, title: '', date: '2027-01-01', description: '', kind: 'birthday', color: '#C0643C', marker: 'fill', recurring: true })
                }
              >
                <Plus /> Add a date
              </Button>
              <fieldset>
                <legend className="mb-2 text-sm font-medium">Week starts on</legend>
                <div className="flex gap-2">
                  {([1, 0] as const).map((w) => (
                    <button key={w} type="button" onClick={() => update({ weekStart: w })} className={cn('min-h-11 rounded-full border px-4 text-sm', state.weekStart === w ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card')}>
                      {w === 1 ? 'Monday' : 'Sunday'}
                    </button>
                  ))}
                </div>
              </fieldset>
            </>
          )}
        </section>
      )}

      {/* Fixed action bar: the next step is always one tap away. On the design step it appears once a design is chosen. */}
      <AnimatePresence>
        {hydrated && (
          <motion.div
            key="bar"
            initial={reduce ? false : { y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={reduce ? undefined : { y: 24, opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE_OUT }}
            className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 safe-bottom supports-[backdrop-filter]:backdrop-blur-sm"
            data-testid="wizard-bar"
            data-tour="wizard-bar"
          >
            <div className={cn('container flex items-center gap-3 pt-3', step === 1 ? 'max-w-6xl' : 'max-w-3xl')}>
              {step === 1 && selectedTemplate ? (
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="w-9 shrink-0 sm:w-11">
                    <TemplatePreview template={selectedTemplate} />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-medium" data-testid="selected-template-name">
                      {selectedTemplate.name}
                    </p>
                    <p className="truncate text-[12px] text-muted-foreground">
                      {[product.data?.name, variant?.name].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </div>
              ) : !canNext && NEXT_HINT[step] ? (
                <p className="min-w-0 flex-1 text-[13px] leading-snug text-muted-foreground" data-testid="wizard-next-hint">
                  {step === 2 && uploads.busy ? 'Uploading your photos…' : NEXT_HINT[step]}
                </p>
              ) : (
                <p className="hidden min-w-0 flex-1 truncate text-[13px] text-muted-foreground sm:block">
                  Step {step + 1} of {STEPS.length} · {STEPS[step]}
                </p>
              )}
              {step > 0 && (
                <Button variant="outline" size="lg" onClick={() => goTo(step - 1)} aria-label="Back" className="shrink-0 px-4">
                  <ArrowLeft />
                </Button>
              )}
              {step < STEPS.length - 1 ? (
                <Button size="lg" className="flex-1 shrink-0 sm:w-auto sm:flex-none sm:px-8" disabled={!canNext} onClick={() => goTo(step + 1)} data-testid="wizard-next">
                  {step === 2 && uploads.busy ? 'Uploading…' : 'Continue'} <ArrowRight />
                </Button>
              ) : (
                <Button size="lg" className="flex-1 shrink-0 sm:w-auto sm:flex-none sm:px-8" onClick={create} loading={creating} disabled={Boolean(editingEvent)} data-testid="wizard-create">
                  <Wand2 /> Create my calendar
                </Button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
