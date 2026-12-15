import Link from 'next/link';
import { monthName } from '@cal/design-core';
import { Breadcrumbs, JsonLd } from '@/features/storefront/components';
import { HolidayTable, MakeItYoursBand, ResourceNav, SourceNote } from '@/features/calendar-resource/blocks';
import { CalendarView } from '@/features/calendar-resource/calendar-view';
import { MONTH_SLUGS, RESOURCE_BASE, RESOURCE_YEAR, formatHolidayDate, monthFacts } from '@/features/calendar-resource/data';
import { longWeekends, yearFacts } from '@/features/calendar-resource/insights';
import { loadHolidays } from '@/features/calendar-resource/server';
import { breadcrumbJsonLd, pageMetadata } from '@/lib/seo';
import { serverApi } from '@/lib/server-api';
import type { Paginated, ProductSummary } from '@/types/api';

export const revalidate = 3600;

const TITLE = `${RESOURCE_YEAR} Calendar with Indian & Kerala Holidays`;
const DESCRIPTION = `Free ${RESOURCE_YEAR} calendar for India: all twelve months, national, gazetted, restricted and Kerala public holidays from the official notifications, long weekends, and portrait or landscape printing.`;

export const metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: RESOURCE_BASE,
  ogEyebrow: 'Free printable calendar',
  languages: { 'en-IN': RESOURCE_BASE, 'ml-IN': `/ml${RESOURCE_BASE}`, 'x-default': RESOURCE_BASE },
});

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

export default async function Calendar2027Page() {
  const [all, products] = await Promise.all([loadHolidays('all'), serverApi<Paginated<ProductSummary>>('/catalog/products/', 3600)]);
  const facts = yearFacts(RESOURCE_YEAR);
  const daysOff = all.holidays.filter((h) => h.category === 'national' || h.category === 'central');
  const weekends = longWeekends(RESOURCE_YEAR, daysOff);
  const priceFrom = (products?.results ?? []).map((p) => p.price_from).filter(Boolean).sort((a, b) => Number(a) - Number(b))[0] ?? null;

  return (
    <div className="container pb-16 pt-6 md:pb-24 md:pt-8">
      <Breadcrumbs items={[{ href: '/', label: 'Home' }, { label: `${RESOURCE_YEAR} calendar` }]} />
      <header className="grid gap-8 pb-8 pt-8 md:grid-cols-[1.25fr_1fr] md:items-end md:gap-12 md:pb-10 md:pt-12">
        <div className="space-y-5">
          <p className="eyebrow">Free calendar · India</p>
          <h1 className="display-xl text-balance">{RESOURCE_YEAR} calendar with Indian &amp; Kerala holidays</h1>
        </div>
        <div className="space-y-4 md:pb-2">
          <p className="max-w-md text-[16px] leading-relaxed text-muted-foreground">
            Every month of {RESOURCE_YEAR} on one page, with Government of India and Government of Kerala holidays taken from the official notifications. Switch the week to start on Monday, mark your own dates, and print it in portrait or landscape.
          </p>
        </div>
      </header>

      <ResourceNav current={RESOURCE_BASE} />

      <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-[18px] bg-border text-[14px] md:grid-cols-4">
        {[
          ['Days in the year', `${facts.days} (${facts.leap ? 'a leap year' : 'not a leap year'})`],
          ['Starts on', `${facts.firstDay}, 1 January`],
          ['Ends on', `${facts.lastDay}, 31 December`],
          ['Long weekends', `${weekends.length} with national and gazetted holidays`],
        ].map(([k, v]) => (
          <div key={k} className="bg-card p-4 md:p-5">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="mt-1 font-medium">{v}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="year-view" className="mt-12 md:mt-16">
        <h2 id="year-view" className="sr-only">
          {RESOURCE_YEAR} calendar, all months
        </h2>
        <CalendarView year={RESOURCE_YEAR} months={MONTHS} holidays={all.holidays} />
      </section>

      <section aria-labelledby="long-weekends" className="mt-20 grid gap-8 md:mt-24 md:grid-cols-[1fr_2fr] print:hidden">
        <div>
          <p className="eyebrow">Plan ahead</p>
          <h2 id="long-weekends" className="display-lg mt-5">
            Long weekends in {RESOURCE_YEAR}
          </h2>
          <p className="mt-4 max-w-sm text-muted-foreground">
            Three days or more off in a row, from Saturdays, Sundays and national or gazetted holidays. Restricted holidays are optional, so they are not counted. Kerala holidays are on the{' '}
            <Link href={`${RESOURCE_BASE}/kerala-holidays`} className="text-foreground underline underline-offset-4">
              Kerala holidays {RESOURCE_YEAR}
            </Link>{' '}
            page.
          </p>
        </div>
        {weekends.length ? (
          <ul className="divide-y divide-border border-y border-border">
            {weekends.map((w) => (
              <li key={w.start} className="grid gap-1 py-4 sm:grid-cols-[220px_1fr] sm:gap-6">
                <span className="tabular-nums">
                  <time dateTime={w.start}>{formatHolidayDate(w.start)}</time> – <time dateTime={w.end}>{formatHolidayDate(w.end)}</time>
                </span>
                <span>
                  <span className="font-medium">{w.days} days</span> <span className="text-muted-foreground">· {Array.from(new Set(w.holidays.map((h) => h.name))).join(', ')}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">No long weekends with verified holidays yet.</p>
        )}
      </section>

      <section aria-labelledby="all-holidays" className="mt-20 grid gap-8 md:mt-24 md:grid-cols-[1fr_2fr] print:hidden">
        <div className="space-y-6">
          <div>
            <p className="eyebrow">Holidays</p>
            <h2 id="all-holidays" className="display-lg mt-5">
              {RESOURCE_YEAR} holiday list
            </h2>
            <p className="mt-4 max-w-sm text-muted-foreground">
              National and gazetted holidays apply to Central Government offices across India. Restricted holidays are optional: employees choose two. Kerala public holidays are declared by the Government of Kerala.
            </p>
          </div>
          <SourceNote sources={all.sources} />
        </div>
        <HolidayTable holidays={all.holidays} caption={`${RESOURCE_YEAR} holidays in India and Kerala`} />
      </section>

      <section aria-labelledby="by-month" className="mt-20 md:mt-24 print:hidden">
        <p className="eyebrow">Month by month</p>
        <h2 id="by-month" className="display-lg mb-8 mt-5">
          Open a month
        </h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {MONTH_SLUGS.map((slug, i) => {
            const f = monthFacts(RESOURCE_YEAR, i + 1);
            const count = all.holidays.filter((h) => h.date.slice(5, 7) === String(i + 1).padStart(2, '0')).length;
            return (
              <li key={slug}>
                <Link href={`${RESOURCE_BASE}/${slug}`} className="block rounded-[18px] bg-secondary p-5 transition-colors hover:bg-muted">
                  <span className="block font-medium">
                    {monthName(i + 1)} {RESOURCE_YEAR}
                  </span>
                  <span className="mt-1 block text-[13.5px] text-muted-foreground">
                    Starts {f.firstWeekday} · {count} {count === 1 ? 'holiday' : 'holidays'}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="mt-20 md:mt-24">
        <MakeItYoursBand priceFrom={priceFrom} />
      </div>

      <JsonLd data={breadcrumbJsonLd([{ name: 'Home', path: '/' }, { name: `${RESOURCE_YEAR} calendar`, path: RESOURCE_BASE }])} />
    </div>
  );
}
