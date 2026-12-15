import { monthName } from '@cal/design-core';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Breadcrumbs, JsonLd } from '@/features/storefront/components';
import { HolidayTable, MakeItYoursBand, ResourceNav, SourceNote } from '@/features/calendar-resource/blocks';
import { CalendarView } from '@/features/calendar-resource/calendar-view';
import { MONTH_SLUGS, RESOURCE_BASE, RESOURCE_YEAR, monthFacts, monthFromSlug } from '@/features/calendar-resource/data';
import { loadHolidays } from '@/features/calendar-resource/server';
import { breadcrumbJsonLd, pageMetadata } from '@/lib/seo';

export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return MONTH_SLUGS.map((month) => ({ month }));
}

export async function generateMetadata({ params }: { params: Promise<{ month: string }> }) {
  const { month } = await params;
  const m = monthFromSlug(month);
  if (!m) return {};
  const name = monthName(m);
  const f = monthFacts(RESOURCE_YEAR, m);
  return pageMetadata({
    title: `${name} ${RESOURCE_YEAR} Calendar with Holidays`,
    description: `${name} ${RESOURCE_YEAR} calendar for India: ${f.days} days starting on ${f.firstWeekday}, with national, gazetted, restricted and Kerala holidays. Mark your dates and print it free.`,
    path: `${RESOURCE_BASE}/${month}`,
    ogEyebrow: `${name} ${RESOURCE_YEAR}`,
  });
}

export default async function MonthPage({ params }: { params: Promise<{ month: string }> }) {
  const { month } = await params;
  const m = monthFromSlug(month);
  if (!m) notFound();
  const all = await loadHolidays('all');
  const prefix = `${RESOURCE_YEAR}-${String(m).padStart(2, '0')}-`;
  const holidays = all.holidays.filter((h) => h.date.startsWith(prefix));
  const name = monthName(m);
  const f = monthFacts(RESOURCE_YEAR, m);
  const prev = m > 1 ? MONTH_SLUGS[m - 2] : null;
  const next = m < 12 ? MONTH_SLUGS[m] : null;
  const national = holidays.filter((h) => h.category === 'national' || h.category === 'central').length;
  const kerala = holidays.filter((h) => h.category === 'kerala_public').length;
  const restricted = holidays.filter((h) => h.category === 'restricted').length;

  return (
    <div className="container pb-16 pt-6 md:pb-24 md:pt-8">
      <Breadcrumbs items={[{ href: '/', label: 'Home' }, { href: RESOURCE_BASE, label: `${RESOURCE_YEAR} calendar` }, { label: name }]} />
      <header className="grid gap-8 pb-8 pt-8 md:grid-cols-[1.25fr_1fr] md:items-end md:gap-12 md:pb-10 md:pt-12">
        <div className="space-y-5">
          <p className="eyebrow">Free calendar · India</p>
          <h1 className="display-xl text-balance">
            {name} {RESOURCE_YEAR} calendar
          </h1>
        </div>
        <p className="max-w-md text-[16px] leading-relaxed text-muted-foreground md:pb-2">
          {name} {RESOURCE_YEAR} has {f.days} days, beginning on a {f.firstWeekday} and ending on a {f.lastWeekday}, with {f.weekends.saturdays} Saturdays and {f.weekends.sundays} Sundays. The second Saturday falls on {f.secondSaturday}.{' '}
          {holidays.length
            ? `This month has ${national} national or gazetted, ${kerala} Kerala public and ${restricted} restricted ${holidays.length === 1 ? 'holiday' : 'holidays'}.`
            : 'There are no verified holidays this month.'}
        </p>
      </header>

      <ResourceNav current="" />

      <section aria-labelledby="month-view" className="mt-10 md:mt-12">
        <h2 id="month-view" className="sr-only">
          {name} {RESOURCE_YEAR}
        </h2>
        <CalendarView year={RESOURCE_YEAR} months={[m]} holidays={holidays} size="large" />
      </section>

      <nav aria-label="Other months" className="mt-10 flex items-center justify-between gap-4 border-y border-border py-4 text-[15px] print:hidden">
        {prev ? (
          <Link href={`${RESOURCE_BASE}/${prev}`} className="inline-flex items-center gap-2 hover:underline">
            <ArrowLeft className="size-4" aria-hidden /> {monthName(m - 1)} {RESOURCE_YEAR}
          </Link>
        ) : (
          <Link href={RESOURCE_BASE} className="inline-flex items-center gap-2 hover:underline">
            <ArrowLeft className="size-4" aria-hidden /> Full {RESOURCE_YEAR} calendar
          </Link>
        )}
        {next ? (
          <Link href={`${RESOURCE_BASE}/${next}`} className="inline-flex items-center gap-2 hover:underline">
            {monthName(m + 1)} {RESOURCE_YEAR} <ArrowRight className="size-4" aria-hidden />
          </Link>
        ) : (
          <Link href={RESOURCE_BASE} className="inline-flex items-center gap-2 hover:underline">
            Full {RESOURCE_YEAR} calendar <ArrowRight className="size-4" aria-hidden />
          </Link>
        )}
      </nav>

      <section aria-labelledby="month-holidays" className="mt-16 grid gap-8 md:mt-20 md:grid-cols-[1fr_2fr] print:hidden">
        <div className="space-y-6">
          <div>
            <p className="eyebrow">Holidays</p>
            <h2 id="month-holidays" className="display-lg mt-5">
              {name} {RESOURCE_YEAR} holidays
            </h2>
          </div>
          <SourceNote sources={all.sources} />
        </div>
        <HolidayTable holidays={holidays} caption={`${name} ${RESOURCE_YEAR} holidays`} />
      </section>

      <div className="mt-20 md:mt-24">
        <MakeItYoursBand />
      </div>

      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: `${RESOURCE_YEAR} calendar`, path: RESOURCE_BASE },
          { name: `${name} ${RESOURCE_YEAR}`, path: `${RESOURCE_BASE}/${month}` },
        ])}
      />
    </div>
  );
}
