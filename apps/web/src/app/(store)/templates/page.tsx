import type { Metadata } from 'next';
import { Breadcrumbs, CategoryTabs, JsonLd, PageIntro } from '@/features/storefront/components';
import { FreeToDesign, rupees, storeFacts } from '@/features/storefront/marketing';
import { TemplateCard } from '@/features/storefront/template-card';
import { breadcrumbJsonLd, itemListJsonLd, pageMetadata } from '@/lib/seo';
import { serverApi } from '@/lib/server-api';
import { cn } from '@/lib/utils';
import type { TemplateSummary } from '@/types/api';

export const revalidate = 120;
export async function generateMetadata(): Promise<Metadata> {
  const facts = await storeFacts();
  const count = facts.designCount ? `${facts.designCount} ` : '';
  return pageMetadata({
    title: 'Free Desk Calendar Templates 2027',
    description: `Browse ${count}free calendar templates and design your 2027 photo desk calendar online, with no sign-up. Minimal, family, couple and corporate designs.${facts.price ? ` Printed calendars from ${rupees(facts.price)}.` : ''}`,
    path: '/templates',
    ogEyebrow: '2027 designs',
  });
}

const ORIENTATIONS = [
  { key: 'all', label: 'All designs' },
  { key: 'portrait', label: 'A5 Portrait' },
  { key: 'landscape', label: 'A5 Landscape' },
] as const;

export default async function TemplatesPage({ searchParams }: { searchParams: Promise<{ orientation?: string }> }) {
  const { orientation: requested } = await searchParams;
  const orientation = ORIENTATIONS.some((o) => o.key === requested) ? requested! : 'all';
  const query = orientation === 'all' ? '' : `?orientation=${orientation}`;
  const [templates = [], facts] = await Promise.all([serverApi<TemplateSummary[]>(`/templates/${query}`).then((t) => t ?? []), storeFacts()]);
  // Art-directed collections (category slugs ending in "-collection") lead the page as one curated section.
  // Editor's picks (featured designs, in curated order) lead the page; they are not repeated below.
  // one card per design here (each pick exists in portrait and landscape; the orientation tabs show both)
  const picks = templates.filter((t, i) => t.is_featured && templates.findIndex((x) => x.is_featured && x.name === t.name) === i);
  const others = templates.filter((t) => !t.is_featured);
  const curated = others.filter((t) => t.category.slug.endsWith('-collection'));
  const rest = others.filter((t) => !t.category.slug.endsWith('-collection'));
  const groups = rest.reduce<Record<string, TemplateSummary[]>>((acc, t) => ({ ...acc, [t.category.name]: [...(acc[t.category.name] ?? []), t] }), {});
  // Substantial collections first; categories with only one or two designs share a "More designs" section.
  const big = Object.entries(groups).filter(([, items]) => items.length >= 3);
  const small = Object.entries(groups).filter(([, items]) => items.length < 3).flatMap(([, items]) => items);
  const entries: [string, TemplateSummary[]][] = [
    ...(picks.length ? ([["Editor's picks", picks]] as [string, TemplateSummary[]][]) : []),
    ...(curated.length ? ([['The 2027 Collection', curated]] as [string, TemplateSummary[]][]) : []),
    ...(big.length ? [...big, ...(small.length ? ([['More designs', small]] as [string, TemplateSummary[]][]) : [])] : Object.entries(groups)),
  ];
  // Sections only earn their space when collections are substantial; otherwise one grid (cards carry the collection name).
  const grouped = entries.length > 1 && templates.length / entries.length >= 3;
  return (
    <div className="container pb-16 pt-6 md:pb-24 md:pt-8">
      <Breadcrumbs items={[{ href: '/', label: 'Home' }, { label: 'Designs' }]} />
      <PageIntro
        eyebrow={`${templates.length} designs · ${entries.length} collections`}
        title="Free desk calendar templates"
        description="Every design is free to personalise online: change photos, layouts, fonts, colours and dates as much as you like, then order the printed calendar when it's just right."
      />
      <CategoryTabs items={ORIENTATIONS.map((o) => ({ key: o.key, label: o.label, href: o.key === 'all' ? '/templates' : `/templates?orientation=${o.key}` }))} active={orientation} />
      {grouped ? (
        <>
          <nav aria-label="Jump to collection" className="flex flex-wrap gap-x-5 pt-6 text-sm text-muted-foreground">
            {entries.map(([name]) => (
              <a key={name} href={`#${anchor(name)}`} className="inline-flex min-h-11 items-center underline-offset-4 hover:text-foreground hover:underline">
                {name}
              </a>
            ))}
          </nav>
          {entries.map(([name, items], i) => (
            <section
              key={name}
              id={anchor(name)}
              // Collections below the first are laid out only when scrolled near: 100+ cards otherwise block the main thread on phones.
              className={cn('scroll-mt-24 pt-14 md:pt-20', i > 0 && '[contain-intrinsic-size:auto_1800px] [content-visibility:auto]')}
            >
              <div className="mb-8 flex items-baseline gap-4 border-t border-border pt-5">
                <span className="font-display text-2xl text-accent tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                <h2 className="text-3xl md:text-4xl">{name}</h2>
                <span className="ml-auto text-sm text-muted-foreground">
                  {items.length} {items.length === 1 ? 'design' : 'designs'}
                </span>
              </div>
              <TemplateGrid items={items} />
            </section>
          ))}
        </>
      ) : (
        <div className="pt-10 md:pt-14">{templates.length ? <TemplateGrid items={templates} /> : <p className="text-muted-foreground">No designs in this orientation yet.</p>}</div>
      )}
      <div className="mt-16 md:mt-24">
        <FreeToDesign facts={facts} contained={false} />
      </div>
      <JsonLd data={breadcrumbJsonLd([{ name: 'Home', path: '/' }, { name: 'Designs', path: '/templates' }])} />
      {templates.length > 0 && (
        <JsonLd data={itemListJsonLd('Desk calendar designs', templates.map((t) => ({ name: t.name, path: `/templates/${t.slug}`, image: t.preview_image_url })))} />
      )}
    </div>
  );
}

const anchor = (name: string) => `c-${name.replace(/\W+/g, '-').toLowerCase()}`;

/** Only what a card shows: this page serialises 100+ cards into the client payload. */
const cardData = (t: TemplateSummary): TemplateSummary => ({
  ...t,
  description: '',
  fonts: [],
  palette: Array.from(new Set(t.palette)).slice(0, 4),
});

function TemplateGrid({ items }: { items: TemplateSummary[] }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4">
      {items.map((t) => (
        <li key={t.id}>
          <TemplateCard template={cardData(t)} />
        </li>
      ))}
    </ul>
  );
}
