import { COMMERCE_ENABLED } from '@/lib/features';
import { CalendarHeart, Cloud, ImagePlus, LayoutGrid, Smartphone, Sparkles, Type } from 'lucide-react';
import Link from 'next/link';
import { Reveal } from '@/components/motion/reveal';
import { Breadcrumbs, FactRow, SectionHeading, TextLink } from '@/features/storefront/components';
import { cmsMetadata } from '@/features/storefront/cms-page';
import { DeskFlipbook } from '@/features/storefront/desk-mockup';
import { CtaBand, FeatureGrid, rupees, SpecList, storeFacts, Timeline } from '@/features/storefront/marketing';
import { PageFlip } from '@/features/storefront/template-card';
import { serverApi } from '@/lib/server-api';
import type { TemplateSummary } from '@/types/api';

export const revalidate = 300;

export function generateMetadata() {
  return cmsMetadata('how-it-works');
}

interface FAQ {
  id: number;
  question: string;
  answer: string;
}

export default async function HowItWorksPage() {
  const [facts, picks, faqs] = await Promise.all([
    storeFacts(),
    serverApi<TemplateSummary[]>('/templates/?featured=1&format=A5_PORTRAIT', 300),
    serverApi<{ results: FAQ[] } | FAQ[]>('/cms/faqs/', 300),
  ]);
  const designs = picks ?? [];
  const faqList = (Array.isArray(faqs) ? faqs : faqs?.results ?? []).slice(0, 6);
  const [d0, d1, d2, d3] = designs;
  const [pMin, pMax] = facts.productionDays;

  const steps = [
    {
      title: 'Choose a design',
      body: `Start from ${facts.designCount ? `${facts.designCount} designer layouts` : 'a designer layout'}, in A5 portrait or A5 landscape. Every design is a starting point, not a template you are locked into.`,
      points: ['Filter by style or orientation', 'Preview every month before you begin', 'Switch designs later without losing photos'],
      visual: (
        <div className="grid w-full grid-cols-3 items-end gap-3 px-[6%]">
          {[d1, d0, d2].filter(Boolean).map((t, i) => (
            <div key={t!.slug} className={i === 1 ? 'shadow-[0_24px_40px_-24px_rgb(12_12_12/0.5)]' : 'opacity-80 shadow-[0_18px_30px_-22px_rgb(12_12_12/0.4)]'}>
              <PageFlip template={t!} mode="auto" label={false} delay={i * 900} />
            </div>
          ))}
        </div>
      ),
    },
    {
      title: 'Add your photos',
      body: 'Upload straight from your phone or computer. We place your photos across the cover and all twelve months for you, then you fine-tune any page.',
      points: ['Photos are placed automatically', 'Drag to reposition, pinch or use the handles to resize', 'A gentle warning if a photo may print blurry'],
      visual: d0 ? <DeskFlipbook template={d0} startPage={1} indicator={false} className="w-full max-w-[78%]" /> : null,
    },
    {
      title: 'Make it personal',
      body: 'Add the dates that matter. Birthdays and anniversaries are printed on the right day of every month, with names. Change words, fonts and colours wherever the design allows.',
      points: ['Birthdays and anniversaries printed by name', 'Indian and Kerala holidays included', 'Ready-made font pairings and design elements'],
      visual: (
        <div className="mx-auto w-full max-w-sm space-y-2.5">
          {[
            ['14 Feb', 'Our anniversary', 'bg-accent'],
            ['3 May', "Amma's birthday", 'bg-foreground'],
            ['21 Aug', "Kiran's birthday", 'bg-foreground'],
            ['25 Dec', 'Christmas', 'bg-muted-foreground'],
          ].map(([d, label, dot]) => (
            <div key={label} className="flex items-center gap-3 rounded-2xl bg-background px-4 py-3.5 shadow-[0_10px_30px_-18px_rgb(12_12_12/0.35)]">
              <span className={`size-2.5 rounded-full ${dot}`} aria-hidden />
              <span className="w-16 text-[13px] font-semibold tabular-nums">{d}</span>
              <span className="text-[14px] text-muted-foreground">{label}</span>
            </div>
          ))}
        </div>
      ),
    },
    {
      title: 'Preview, then order',
      body: `See all ${facts.pages} pages exactly as they will print. When you are happy, check out with a one-time code on your mobile. We print your calendar to order and send it to your door.`,
      points: ['Full-year preview before you pay', 'Secure checkout', 'Order tracking from print to delivery'],
      visual: d3 ?? d0 ? <DeskFlipbook template={(d3 ?? d0)!} stand="wood" className="w-full max-w-[78%]" /> : null,
    },
  ];

  return (
    <div>
      <div className="container pt-6 md:pt-8">
        <Breadcrumbs items={[{ href: '/', label: 'Home' }, { label: 'How it works' }]} />
      </div>

      {/* Opening */}
      <header className="container grid gap-10 pb-14 pt-8 md:grid-cols-[1.3fr_1fr] md:items-end md:pb-20 md:pt-14">
        <div className="space-y-5">
          <p className="eyebrow">How it works</p>
          <h1 className="display-xl text-balance">From your camera roll to your desk, in four steps.</h1>
        </div>
        <div className="space-y-6 md:pb-2">
          <p className="max-w-md text-[16px] leading-relaxed text-muted-foreground">
            Design a personalised desk calendar on your phone in about ten minutes. Your work saves as you go, so you can stop and come back any time.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/create" prefetch={false} className="inline-flex h-12 items-center rounded-full bg-foreground px-6 text-[14px] font-medium text-background transition-colors hover:bg-foreground/85">
              Start designing
            </Link>
            <TextLink href="/templates">Browse designs</TextLink>
          </div>
        </div>
      </header>

      <section className="container border-y border-border py-12 md:py-14">
        <FactRow
          facts={[
            ...(facts.price ? [{ value: rupees(facts.price), label: 'Per calendar, all designs' }] : []),
            { value: String(facts.pages), label: 'Pages: cover and 12 months' },
            { value: `${pMin}–${pMax}`, label: 'Working days to print' },
            ...(facts.freeFrom ? [{ value: `${facts.freeFrom}+`, label: 'Calendars ship free' }] : []),
          ]}
        />
      </section>

      {/* The four steps, each with a real visual */}
      <section className="container py-20 md:py-28">
        <div className="space-y-20 md:space-y-28">
          {steps.map((s, i) => (
            <Reveal key={s.title}>
              <article className="grid items-center gap-10 md:grid-cols-2 md:gap-16">
                <div className={i % 2 ? 'md:order-2' : undefined}>
                  <span className="block text-[4rem] font-light leading-none tracking-[-0.05em] text-foreground/20 tabular-nums" aria-hidden>
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <h2 className="mt-6 text-[2rem] font-medium leading-tight tracking-[-0.03em] md:text-[2.5rem]">{s.title}</h2>
                  <p className="mt-4 max-w-lg text-[16px] leading-relaxed text-muted-foreground">{s.body}</p>
                  <ul className="mt-6 space-y-2.5">
                    {s.points.map((p) => (
                      <li key={p} className="flex items-start gap-3 text-[15px]">
                        <span className="mt-[9px] size-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
                        {p}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="grid aspect-[5/4] place-items-center rounded-[28px] bg-secondary p-6 md:p-10">{s.visual}</div>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Studio features */}
      <section className="bg-secondary/60 py-20 md:py-28">
        <div className="container">
          <Reveal>
            <SectionHeading eyebrow="Inside the studio" title="Everything you need to make it yours" subtitle="Simple enough for a first-timer, with the control a designer expects." />
            <FeatureGrid
              items={[
                { icon: <ImagePlus />, title: 'Smart photo placement', body: 'Upload once and your photos fill the frames across the year. Replace or reposition any of them.' },
                { icon: <LayoutGrid />, title: 'Layouts for every month', body: 'Give each month its own layout, or apply one to all twelve. Your photos move with you.' },
                { icon: <Type />, title: 'Fonts and text styles', body: 'Edit every line of text and choose from ready-made font pairings that are made to work together.' },
                { icon: <CalendarHeart />, title: 'Important dates', body: 'Add birthdays and anniversaries once. They appear with names on the right day of the month.' },
                { icon: <Sparkles />, title: 'Design elements', body: 'Graphics, shapes, photo frames and backgrounds to finish a page the way you like it.' },
                { icon: <Cloud />, title: 'Saves as you go', body: 'Your design saves automatically, even on a patchy connection, so nothing is lost.' },
              ]}
            />
          </Reveal>
        </div>
      </section>

      {/* What you receive + timeline */}
      <section className="container grid gap-14 py-20 md:grid-cols-2 md:gap-20 md:py-28">
        <Reveal>
          <p className="eyebrow">What you receive</p>
          <h2 className="display-lg mt-5 text-balance">A calendar made to be kept.</h2>
          <p className="mt-4 max-w-md text-[16px] leading-relaxed text-muted-foreground">Every calendar is printed to order for you. Nothing is mass-produced or kept in a warehouse.</p>
          <div className="mt-8">
            <SpecList
              rows={[
                { label: 'Pages', value: `${facts.pages} (cover and 12 months)` },
                { label: 'Sizes', value: 'A5 portrait or A5 landscape' },
                { label: 'Paper', value: facts.paper },
                { label: 'Binding', value: facts.binding },
                ...(facts.price
                  ? [{ label: 'Price', value: `${rupees(facts.price)} per calendar${facts.was && facts.was > facts.price ? ` (was ${rupees(facts.was)})` : ''}` }]
                  : []),
                ...(facts.shipping !== null
                  ? [{ label: 'Delivery', value: `${rupees(facts.shipping)} per order${facts.freeFrom ? `, free on ${facts.freeFrom} or more calendars` : ''}` }]
                  : []),
              ]}
            />
          </div>
        </Reveal>
        <Reveal delay={0.1}>
          <p className="eyebrow">After you order</p>
          <h2 className="display-lg mt-5 text-balance">What happens next</h2>
          <div className="mt-10">
            <Timeline
              items={[
                { when: 'Day 0', title: 'Order confirmed', body: 'You get a confirmation with your order number.' },
                { when: `Days 1–${pMax}`, title: 'Printed for you', body: `Printing and finishing take ${pMin}–${pMax} working days.` },
                { when: 'Dispatch', title: 'On its way', body: 'Handed to our delivery partner. You can follow it from here.' },
                { when: 'Delivery', title: 'On your desk', body: 'Delivery usually takes 3–7 days after dispatch.' },
              ]}
            />
          </div>
          <div className="mt-10 rounded-[22px] bg-secondary p-6">
            <div className="flex items-center gap-3">
              <Smartphone className="size-5" aria-hidden />
              <p className="text-[15px] font-medium">Track it any time</p>
            </div>
            <p className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">
              {COMMERCE_ENABLED ? (
                <>Follow your order from print to delivery on the <Link href="/track" className="font-medium text-foreground underline underline-offset-4">order tracking</Link> page.</>
              ) : (
                <>Once ordering opens, you can follow every order from print to delivery.</>
              )}
            </p>
          </div>
        </Reveal>
      </section>

      {/* Questions */}
      {faqList.length > 0 && (
        <section className="container border-t border-border py-20 md:py-28">
          <SectionHeading eyebrow="Good to know" title="Questions, answered" action={<TextLink href="/faqs">All questions</TextLink>} />
          <div className="grid gap-x-12 md:grid-cols-2">
            {faqList.map((f) => (
              <details key={f.id} className="group border-b border-border py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[16px] font-medium">
                  {f.question}
                  <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border text-lg leading-none transition-transform group-open:rotate-45" aria-hidden>
                    +
                  </span>
                </summary>
                <p className="mt-3 max-w-prose text-[15px] leading-relaxed text-muted-foreground">{f.answer}</p>
              </details>
            ))}
          </div>
        </section>
      )}

      <CtaBand
        eyebrow="Ready when you are"
        title="Start your 2027 calendar today."
        body="It takes about ten minutes, and you can edit everything until you order."
        primary={{ href: '/create', label: 'Start designing' }}
        secondary={{ href: '/templates', label: 'Browse designs' }}
      />
    </div>
  );
}
