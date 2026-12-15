'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { EASE_OUT } from '@/components/motion/reveal';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/overlays';
import { Spinner } from '@/components/ui/misc';
import { TemplatePreview } from '@/features/storefront/template-card';
import { cn } from '@/lib/utils';
import type { TemplateSummary } from '@/types/api';
import { TemplateThumb } from '../components/design-panels';

const PAGE_NAMES = ['Cover', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Larger preview: cover and every month, so customers can check layouts, typography, photos and dates. */
export function TemplatePreviewDialog({
  template,
  aspect,
  open,
  onOpenChange,
  onUse,
  selected,
}: {
  template: TemplateSummary | null;
  aspect: number;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onUse: (t: TemplateSummary) => void;
  selected: boolean;
}) {
  const [page, setPage] = useState(1);
  useEffect(() => {
    if (open) setPage(1);
  }, [open, template?.slug]);
  if (!template) return null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={template.name} className="max-w-3xl">
      <div className="grid gap-5 md:grid-cols-[1fr_200px]">
        <div>
          <div className="mx-auto max-w-[420px] rounded-[10px] bg-mist p-5">
            <TemplateThumb slug={template.slug} aspect={aspect} pageIndex={page} />
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <Button variant="ghost" size="icon-sm" aria-label="Previous page" disabled={page === 0} onClick={() => setPage(page - 1)}>
              <ChevronLeft />
            </Button>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {PAGE_NAMES[page]} <span className="text-foreground/40">· {page + 1} of 13</span>
            </p>
            <Button variant="ghost" size="icon-sm" aria-label="Next page" disabled={page === 12} onClick={() => setPage(page + 1)}>
              <ChevronRight />
            </Button>
          </div>
        </div>
        <div className="space-y-4">
          <div>
            <p className="text-[12px] uppercase tracking-[0.14em] text-muted-foreground">{template.category.name}</p>
            {template.description && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{template.description}</p>}
          </div>
          <ul className="no-scrollbar grid max-h-[46dvh] grid-cols-4 gap-1.5 overflow-y-auto md:grid-cols-3" aria-label="Pages">
            {PAGE_NAMES.map((name, i) => (
              <li key={name}>
                <button
                  type="button"
                  onClick={() => setPage(i)}
                  aria-label={name}
                  aria-current={i === page ? 'true' : undefined}
                  className={cn('block w-full rounded-[4px] p-0.5 ring-1 transition', i === page ? 'ring-2 ring-primary' : 'ring-border hover:ring-foreground/30')}
                >
                  <TemplateThumb slug={template.slug} aspect={aspect} pageIndex={i} />
                </button>
              </li>
            ))}
          </ul>
          <Button className="w-full" onClick={() => onUse(template)} data-testid="preview-use-template">
            {selected ? (
              <>
                <Check /> Selected
              </>
            ) : (
              'Use this design'
            )}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

export function TemplatePicker({
  templates,
  loading,
  selected,
  onSelect,
  aspect,
  filter,
  onFilter,
  meta,
}: {
  templates: TemplateSummary[] | undefined;
  loading: boolean;
  selected: string | null;
  onSelect: (slug: string) => void;
  aspect: number;
  filter: string;
  onFilter: (key: string) => void;
  meta: { year?: number; product?: string; size?: string };
}) {
  const reduce = useReducedMotion();
  const [previewing, setPreviewing] = useState<TemplateSummary | null>(null);
  const selectedRef = useRef<HTMLLIElement>(null);

  // Template categories come from the dashboard (Templates → Categories); only those with designs show.
  const categories = useMemo(() => {
    const map = new Map<string, { slug: string; name: string; count: number }>();
    for (const t of templates ?? []) {
      const c = map.get(t.category.slug) ?? { slug: t.category.slug, name: t.category.name, count: 0 };
      c.count += 1;
      map.set(t.category.slug, c);
    }
    return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [templates]);
  const visible = (templates ?? []).filter((t) => filter === 'all' || t.category.slug === filter);

  // Coming back to this step: bring the chosen design into view.
  useEffect(() => {
    if (selected && templates?.length) selectedRef.current?.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
  }, [templates?.length]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section aria-labelledby="pick-title">
      <header className="flex flex-col gap-4 border-b border-border pb-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-xl">
          <p className="eyebrow">Step 2 of 5</p>
          <h1 id="pick-title" className="mt-4 text-[clamp(2.1rem,4vw,3rem)] leading-[1.05]">
            Choose your design
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">Every design is a starting point. You can change photos, fonts, colours and each month&rsquo;s layout afterwards.</p>
        </div>
        <dl className="flex flex-wrap gap-x-6 gap-y-1 text-[13px]">
          {meta.year && (
            <div className="flex gap-1.5">
              <dt className="text-muted-foreground">Year</dt>
              <dd className="font-medium">{meta.year}</dd>
            </div>
          )}
          {meta.product && (
            <div className="flex gap-1.5">
              <dt className="text-muted-foreground">Calendar</dt>
              <dd className="font-medium">
                {meta.product}
                {meta.size ? ` · ${meta.size}` : ''}
              </dd>
            </div>
          )}
          {templates && (
            <div className="flex gap-1.5">
              <dt className="text-muted-foreground">Designs</dt>
              <dd className="font-medium tabular-nums">{templates.length}</dd>
            </div>
          )}
        </dl>
      </header>

      {categories.length > 1 && (
        <div className="no-scrollbar sticky top-[68px] z-20 -mx-4 overflow-x-auto bg-background/95 px-4 py-3 md:top-[76px]">
          <ul className="flex w-max gap-2" role="tablist" aria-label="Template categories">
            {[{ slug: 'all', name: 'All designs', count: templates?.length ?? 0 }, ...categories].map((c) => (
              <li key={c.slug}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={filter === c.slug}
                  onClick={() => onFilter(c.slug)}
                  className={cn(
                    'inline-flex h-10 items-center gap-2 rounded-full border px-4 text-[13px] font-medium transition-colors',
                    filter === c.slug ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-foreground/70 hover:border-foreground/30 hover:text-foreground',
                  )}
                  data-testid={`template-filter-${c.slug}`}
                >
                  {c.name}
                  <span className={cn('tabular-nums', filter === c.slug ? 'text-primary-foreground/60' : 'text-muted-foreground')}>{c.count}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {loading && (
        <div className="grid min-h-[30dvh] place-items-center">
          <Spinner />
        </div>
      )}
      {!loading && templates && templates.length === 0 && <p className="py-12 text-center text-muted-foreground">No designs are available for this size yet. Please choose another size.</p>}

      <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {visible.map((t) => {
          const isSel = selected === t.slug;
          return (
            <li key={t.id} ref={isSel ? selectedRef : undefined} className="relative">
              <button
                type="button"
                onClick={() => onSelect(t.slug)}
                aria-pressed={isSel}
                aria-label={`${t.name}, ${t.category.name}${isSel ? ', selected' : ''}`}
                className="group block w-full text-left"
                data-testid={`template-${t.slug}`}
              >
                <div className={cn('relative rounded-[10px] bg-mist p-[12%] transition-[box-shadow,background-color] duration-300', isSel ? 'bg-champagne ring-2 ring-primary' : 'group-hover:bg-champagne')}>
                  <motion.div animate={isSel && !reduce ? { y: -3 } : { y: 0 }} transition={{ duration: 0.3, ease: EASE_OUT }} className="shadow-[0_12px_24px_-18px_rgb(24_43_58/0.6)]">
                    <TemplatePreview template={t} />
                  </motion.div>
                  <AnimatePresence>
                    {isSel && (
                      <motion.span
                        initial={reduce ? false : { scale: 0.6, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.6, opacity: 0 }}
                        transition={{ duration: 0.2, ease: EASE_OUT }}
                        className="absolute left-2 top-2 grid size-7 place-items-center rounded-full bg-primary text-primary-foreground"
                        aria-hidden
                      >
                        <Check className="size-4" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
                <p className="mt-2.5 truncate pr-9 text-[14px] font-medium">{t.name}</p>
                <p className="text-[12px] text-muted-foreground">{isSel ? <span className="font-medium text-foreground">Selected</span> : t.category.name}</p>
              </button>
              <button
                type="button"
                onClick={() => setPreviewing(t)}
                className="absolute bottom-1 right-0 grid size-9 place-items-center rounded-full text-foreground/70 transition-colors hover:bg-secondary hover:text-foreground"
                aria-label={`Preview ${t.name}`}
                data-testid={`preview-${t.slug}`}
              >
                <Eye className="size-[18px]" />
              </button>
            </li>
          );
        })}
      </ul>

      <TemplatePreviewDialog
        template={previewing}
        aspect={aspect}
        open={Boolean(previewing)}
        onOpenChange={(o) => !o && setPreviewing(null)}
        selected={previewing?.slug === selected}
        onUse={(t) => {
          onSelect(t.slug);
          setPreviewing(null);
        }}
      />
    </section>
  );
}
