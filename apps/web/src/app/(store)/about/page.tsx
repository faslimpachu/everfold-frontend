import { Feather, Heart, Leaf, Printer, ShieldCheck, Tag } from 'lucide-react';
import { Reveal } from '@/components/motion/reveal';
import { Breadcrumbs, FactRow, SectionHeading, TextLink } from '@/features/storefront/components';
import { cmsMetadata } from '@/features/storefront/cms-page';
import { DeskFlipbook } from '@/features/storefront/desk-mockup';
import { CtaBand, FeatureGrid, rupees, storeFacts } from '@/features/storefront/marketing';
import { TemplateCard } from '@/features/storefront/template-card';
import { serverApi } from '@/lib/server-api';
import type { TemplateSummary } from '@/types/api';

export const revalidate = 300;

export function generateMetadata() {
  return cmsMetadata('about');
}

interface CmsPageData {
  title: string;
  body: string;
}

export default async function AboutPage() {
  const [facts, page, picks] = await Promise.all([
    storeFacts(),
    serverApi<CmsPageData>('/cms/pages/about/', 300),
    serverApi<TemplateSummary[]>('/templates/?featured=1&format=A5_PORTRAIT', 300),
  ]);
  // The opening line stays editable in Admin > Pages > About (first paragraph).
  const lead = page?.body.split(/\r?\n\s*\r?\n/)[0]?.replace(/[#*_]/g, '').trim() || 'We make personalised calendars that turn a year of photos into something you look at every day.';
  const showcase = (picks ?? []).slice(0, 4);
  const hero = showcase[0];
  const [pMin, pMax] = facts.productionDays;

  return (
    <div>
      <div className="container pt-6 md:pt-8">
        <Breadcrumbs items={[{ href: '/', label: 'Home' }, { label: 'About us' }]} />
      </div>

      {/* Opening */}
      <header className="container grid grid-cols-[minmax(0,1fr)] gap-12 pb-16 pt-8 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:items-center md:pb-24 md:pt-14">
        <div className="space-y-6">
          <p className="eyebrow">About Everfold</p>
          <h1 className="display-xl text-balance">Life, beautifully unfolded.</h1>
          <p className="max-w-xl text-[18px] leading-relaxed text-muted-foreground">{lead}</p>
        </div>
        {hero && (
          <div className="grid aspect-[4/5] place-items-center rounded-[28px] bg-secondary p-8">
            <DeskFlipbook template={hero} className="w-full max-w-[80%]" />
          </div>
        )}
      </header>

      {/* Story */}
      <section className="container border-t border-border py-20 md:py-28">
        <Reveal>
          <div className="grid gap-10 md:grid-cols-[1fr_2fr] md:gap-16">
            <p className="eyebrow">Our story</p>
            <div className="space-y-6 text-[18px] leading-relaxed md:text-[20px]">
              <p className="text-balance font-medium tracking-[-0.02em] text-foreground md:text-[28px] md:leading-snug">
                Our best photos live on our phones, and most of them are never seen again.
              </p>
              <p className="text-muted-foreground">
                Everfold started with a simple idea: give those moments a place in everyday life. A calendar sits on your desk all year. Every month it brings back a
                different memory, and every day it reminds you of the birthdays and anniversaries that matter.
              </p>
              <p className="text-muted-foreground">
                We design every layout ourselves and build the tools so anyone can make a beautiful calendar on their phone, without design skills and without
                compromise on print quality. Then we print each one to order, for one person or one family at a time.
              </p>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Numbers */}
      <section className="container pb-20 md:pb-28">
        <div className="rounded-[28px] bg-secondary px-6 py-12 md:px-12 md:py-14">
          <FactRow
            facts={[
              ...(facts.designCount ? [{ value: String(facts.designCount), label: 'Designer layouts to start from' }] : []),
              { value: String(facts.pages), label: 'Pages in every calendar' },
              { value: facts.paper.match(/\d+\s*gsm/i)?.[0] ?? '200 gsm', label: 'Matte card, printed to order' },
              { value: `${pMin}–${pMax}`, label: 'Working days to print' },
            ]}
          />
        </div>
      </section>

      {/* What we stand for */}
      <section className="container pb-20 md:pb-28">
        <Reveal>
          <SectionHeading eyebrow="What we stand for" title="Made with care, from first layout to final print." />
          <FeatureGrid
            items={[
              { icon: <Feather />, title: 'Designed, not generated', body: 'Every layout is composed by hand, with type, spacing and colour chosen to flatter real family photos.' },
              { icon: <Heart />, title: 'Yours to change', body: 'Photos, words, fonts, colours and dates are all editable. A design is a starting point, never a limit.' },
              { icon: <Printer />, title: 'Printed to order', body: 'Each calendar is printed for you after you order. Nothing is mass-produced or sits in a warehouse.' },
              { icon: <ShieldCheck />, title: 'Your photos stay private', body: 'Your photos are stored privately and used only to print your order. We never share or publish them without your permission.' },
              {
                icon: <Tag />,
                title: 'One honest price',
                body: facts.price ? `Every calendar is ${rupees(facts.price)}, whichever design you choose. No hidden extras at checkout.` : 'One clear price for every design, with no hidden extras at checkout.',
              },
              { icon: <Leaf />, title: 'Made to last the year', body: `Sturdy ${facts.paper.toLowerCase()} and a stand that holds its shape on a busy desk, month after month.` },
            ]}
          />
        </Reveal>
      </section>

      {/* Craft */}
      <section className="bg-ink py-20 text-white md:py-28">
        <div className="container grid gap-12 md:grid-cols-2 md:items-center md:gap-20">
          <Reveal>
            <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-accent">The craft</p>
            <h2 className="display-lg mt-5 text-balance text-white">The details you notice every day.</h2>
            <p className="mt-5 max-w-md text-[16px] leading-relaxed text-white/70">
              A calendar is handled hundreds of times a year. We choose materials for how they feel and how they last, and check every file before it prints.
            </p>
          </Reveal>
          <Reveal delay={0.1}>
            <ol className="divide-y divide-white/10 border-y border-white/10">
              {[
                ['Print check', 'Each design is checked for photo resolution and safe margins before it goes to print.'],
                ['Paper', `${facts.paper}, with a soft finish that photographs and handwriting both love.`],
                ['Binding', `${facts.binding}, so pages turn cleanly and lie flat.`],
                ['Your approval', `You see all ${facts.pages} pages exactly as they will print before you pay. Nothing prints until you order.`],
              ].map(([title, body], i) => (
                <li key={title} className="grid grid-cols-[3rem_1fr] gap-4 py-6">
                  <span className="text-[13px] font-semibold tabular-nums text-white/40">{String(i + 1).padStart(2, '0')}</span>
                  <div>
                    <h3 className="text-[17px] font-medium">{title}</h3>
                    <p className="mt-1.5 text-[14.5px] leading-relaxed text-white/65">{body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Reveal>
        </div>
      </section>

      {/* Designs */}
      {showcase.length > 0 && (
        <section className="container py-20 md:py-28">
          <SectionHeading eyebrow="Editor's picks" title="A few of our favourite designs" action={<TextLink href="/templates">All designs</TextLink>} />
          <ul className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
            {showcase.map((t) => (
              <li key={t.id}>
                <TemplateCard template={t} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <CtaBand
        eyebrow="Let's make something"
        title="Your year, beautifully printed."
        body="Start with a design you love and make it yours in minutes. Questions first? We are happy to help."
        primary={{ href: '/create', label: 'Create your calendar' }}
        secondary={{ href: '/contact', label: 'Contact us' }}
      />
    </div>
  );
}
