import { cn, skipOptimise } from '@/lib/utils';
import { FORMATS } from '@cal/design-core';
import { Check } from 'lucide-react';
import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import { Breadcrumbs, JsonLd, SectionHeading, TextLink } from '@/features/storefront/components';
import { DeskFlipbook } from '@/features/storefront/desk-mockup';
import { TemplateCard } from '@/features/storefront/template-card';
import { TemplateCustomizePanel, TemplateMonthViewer } from '@/features/storefront/template-showcase';
import { pageMetadata } from '@/lib/seo';
import { SITE_URL, serverApi } from '@/lib/server-api';
import type { TemplatePage } from '@/types/api';

export const revalidate = 120;

const FORMAT_LABEL: Record<string, string> = {
  A5_PORTRAIT: 'A5 Portrait · 148 × 210 mm',
  A5_LANDSCAPE: 'A5 Landscape · 210 × 148 mm',
  DESK: 'A5 Landscape · 210 × 148 mm',
  DESK_L: 'Large desk calendar · 10 × 8 in',
};

const TITLE_FORMAT: Record<string, string> = {
  A5_PORTRAIT: 'A5 Portrait Desk Calendar',
  A5_LANDSCAPE: 'A5 Landscape Desk Calendar',
  DESK: 'A5 Landscape Desk Calendar',
  DESK_L: 'Large Desk Calendar',
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const t = await serverApi<TemplatePage>(`/templates/${slug}/page/`);
  if (!t) return { title: 'Design not found' };
  const description = t.seo_description || t.description || t.overview?.slice(0, 160) || `${t.name}: a personalised desk calendar design by Everfold.`;
  // Each design exists in several formats with the same name: the format keeps the titles unique.
  return pageMetadata({
    title: t.seo_title || `${t.name}: ${TITLE_FORMAT[t.format_code] ?? 'Desk Calendar'} Design`,
    description,
    path: `/templates/${t.slug}`,
    image: t.preview_image_url ? { url: t.preview_image_url, alt: `${t.name} calendar design` } : null,
    ogEyebrow: 'Calendar design',
  });
}

export default async function TemplateDetailPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ product?: string }> }) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const template = await serverApi<TemplatePage>(`/templates/${slug}/page/`);
  if (!template) notFound();
  const features = template.features ?? [];
  const palette = Array.from(new Set(template.palette)).slice(0, 6);

  return (
    <div className="pb-16 md:pb-24">
      <div className="container pt-6 md:pt-8">
        <Breadcrumbs items={[{ href: '/', label: 'Home' }, { href: '/templates', label: 'Designs' }, { label: template.name }]} />

        {/* Hero: the design on a desk, and how to start */}
        <div className="mt-5 grid grid-cols-1 gap-8 md:mt-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-14">
          <div className="panel grain bg-peach grid place-items-center px-[7%] py-10 sm:py-14 lg:sticky lg:top-24 lg:self-start lg:py-16">
            <DeskFlipbook
              template={{ slug: template.slug, name: template.name, format_code: template.format_code, preview_image_url: template.preview_image_url }}
              priority
              sizes="(min-width: 1024px) 40vw, 80vw"
              // portrait pages stand tall: narrower on wide screens so the sticky panel fits the window
              className={cn('w-full', FORMATS[template.format_code]?.orientation === 'portrait' ? 'max-w-[86%] sm:max-w-[72%] lg:max-w-[62%]' : 'lg:max-w-[88%]')}
            />
          </div>
          <div className="space-y-7">
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <span className="eyebrow">{template.category.name}</span>
                {template.design_style_label && <span className="eyebrow">{template.design_style_label}</span>}
              </div>
              <h1 className="display-lg text-balance">{template.name}</h1>
              {template.description && <p className="max-w-md text-[17px] leading-relaxed text-muted-foreground">{template.description}</p>}
              <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border text-sm">
                <div className="bg-background p-3.5">
                  <dt className="text-xs text-muted-foreground">Format</dt>
                  <dd className="font-medium">{FORMAT_LABEL[template.format_code] ?? template.format_code}</dd>
                </div>
                <div className="bg-background p-3.5">
                  <dt className="text-xs text-muted-foreground">Pages</dt>
                  <dd className="font-medium">{template.document.pages.length} (cover + 12 months)</dd>
                </div>
              </dl>
            </div>
            <TemplateCustomizePanel template={template} initialProduct={sp.product} />
          </div>
        </div>
      </div>

      {/* Design overview */}
      <section className="container mt-20 md:mt-28" aria-labelledby="tpl-overview">
        <div className="grid gap-8 md:grid-cols-[1fr_2fr]">
          <p className="eyebrow h-fit">Design overview</p>
          <div>
            <h2 id="tpl-overview" className="display-lg max-w-2xl text-balance">
              {template.design_style_label || template.category.name}
            </h2>
            {template.overview && (
              <div className="prose-cms prose-lead mt-6 max-w-2xl">
                <ReactMarkdown>{template.overview}</ReactMarkdown>
              </div>
            )}
            <div className="mt-8 grid gap-6 sm:grid-cols-2">
              {palette.length > 0 && (
                <div>
                  <p className="text-[13px] font-medium text-muted-foreground">Colours</p>
                  <div className="mt-3 flex gap-2">
                    {palette.map((c) => (
                      <span key={c} className="size-9 rounded-full ring-1 ring-inset ring-foreground/10" style={{ backgroundColor: c }} title={c} />
                    ))}
                  </div>
                </div>
              )}
              {template.fonts.length > 0 && (
                <div>
                  <p className="text-[13px] font-medium text-muted-foreground">Typography</p>
                  <p className="mt-3 text-[15px]">{template.fonts.slice(0, 3).join(' · ')}</p>
                </div>
              )}
            </div>
            {features.length > 0 && (
              <ul className="mt-8 grid gap-2.5 sm:grid-cols-2">
                {features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5 text-[15px]">
                    <Check className="mt-1 size-4 shrink-0 text-accent" aria-hidden />
                    {f}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Preview experience */}
      <section className="container mt-20 md:mt-28" aria-labelledby="tpl-preview">
        <SectionHeading eyebrow="Every month" title="Preview the whole year" subtitle="Flip through the cover and all twelve months of this design." />
        <h2 id="tpl-preview" className="sr-only">
          Month previews
        </h2>
        <TemplateMonthViewer template={template} />
      </section>

      {template.images.length > 0 && (
        <section className="container mt-20 md:mt-28" aria-label="Design gallery">
          <SectionHeading eyebrow="Gallery" title="In detail" />
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {template.images.map((img) => (
              <li key={img.id} className="relative aspect-[4/3] overflow-hidden rounded-[22px] bg-secondary">
                <Image src={img.url} alt={img.alt_text} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover" unoptimized={skipOptimise(img.url)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {template.related.length > 0 && (
        <section className="container mt-20 md:mt-28" aria-label="Related designs">
          <SectionHeading eyebrow="Related designs" title="You might also like" action={<TextLink href={`/templates?format=${template.format_code}`}>All designs</TextLink>} />
          <ul className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
            {template.related.slice(0, 4).map((t) => (
              <li key={t.id}>
                <TemplateCard template={t} href={`/templates/${t.slug}${sp.product ? `?product=${sp.product}` : ''}`} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
            { '@type': 'ListItem', position: 2, name: 'Designs', item: `${SITE_URL}/templates` },
            { '@type': 'ListItem', position: 3, name: template.name, item: `${SITE_URL}/templates/${template.slug}` },
          ],
        }}
      />
    </div>
  );
}
