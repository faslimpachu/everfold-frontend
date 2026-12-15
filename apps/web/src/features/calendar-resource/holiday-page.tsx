import Link from 'next/link';
import { Breadcrumbs, JsonLd } from '@/features/storefront/components';
import { breadcrumbJsonLd } from '@/lib/seo';
import { HolidayTable, MakeItYoursBand, ResourceNav, SourceNote } from './blocks';
import { CalendarView } from './calendar-view';
import { CATEGORY_LABEL, RESOURCE_BASE, RESOURCE_YEAR, formatHolidayDate } from './data';
import { longWeekends } from './insights';
import { loadHolidays } from './server';

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

export const HOLIDAY_PAGES = {
  india: {
    path: `${RESOURCE_BASE}/india-holidays`,
    crumb: 'India holidays',
    title: `India Holidays ${RESOURCE_YEAR}: National, Gazetted & Restricted List`,
    h1: `India holidays ${RESOURCE_YEAR}`,
    description: `Complete ${RESOURCE_YEAR} Government of India holiday list from the DoPT notification: national holidays, gazetted holidays for Central Government offices and restricted holidays, with weekdays and long weekends.`,
    intro:
      'The Department of Personnel and Training notifies the holidays for Central Government offices every year. National holidays are observed everywhere; gazetted holidays close Central Government offices; restricted holidays are optional, and an employee may take any two of them.',
  },
  kerala: {
    path: `${RESOURCE_BASE}/kerala-holidays`,
    crumb: 'Kerala holidays',
    title: `Kerala Holidays ${RESOURCE_YEAR}: Government Public Holiday List`,
    h1: `Kerala public holidays ${RESOURCE_YEAR}`,
    description: `Kerala government public holidays for ${RESOURCE_YEAR} from the Kerala Gazette, including Onam, Vishu, Sree Narayana Guru Jayanthi and Deepavali, with weekdays and long weekends.`,
    intro:
      'The Government of Kerala declares its public holidays for the year in the Kerala Gazette. Second Saturdays and Sundays are also public holidays in Kerala, so some festivals fall on days that are already off; they are still listed here with a note.',
  },
} as const;

export async function HolidayResourcePage({ scope }: { scope: 'india' | 'kerala' }) {
  const page = HOLIDAY_PAGES[scope];
  const data = await loadHolidays(scope);
  const daysOff = data.holidays.filter((h) => h.category !== 'restricted');
  const weekends = longWeekends(RESOURCE_YEAR, daysOff, scope === 'kerala' ? 'second' : 'all');
  const counts = data.holidays.reduce<Record<string, number>>((acc, h) => ({ ...acc, [h.category]: (acc[h.category] ?? 0) + 1 }), {});

  return (
    <div className="container pb-16 pt-6 md:pb-24 md:pt-8">
      <Breadcrumbs items={[{ href: '/', label: 'Home' }, { href: RESOURCE_BASE, label: `${RESOURCE_YEAR} calendar` }, { label: page.crumb }]} />
      <header className="grid gap-8 pb-8 pt-8 md:grid-cols-[1.25fr_1fr] md:items-end md:gap-12 md:pb-10 md:pt-12">
        <div className="space-y-5">
          <p className="eyebrow">Holiday list · {RESOURCE_YEAR}</p>
          <h1 className="display-xl text-balance">{page.h1}</h1>
        </div>
        <p className="max-w-md text-[16px] leading-relaxed text-muted-foreground md:pb-2">{page.intro}</p>
      </header>

      <ResourceNav current={page.path} />

      <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-[18px] bg-border text-[14px] md:grid-cols-4">
        {Object.entries(counts).map(([cat, n]) => (
          <div key={cat} className="bg-card p-4 md:p-5">
            <dt className="text-muted-foreground">{CATEGORY_LABEL[cat]?.en ?? cat}</dt>
            <dd className="mt-1 text-[20px] font-medium tabular-nums">{n}</dd>
          </div>
        ))}
        <div className="bg-card p-4 md:p-5">
          <dt className="text-muted-foreground">Long weekends</dt>
          <dd className="mt-1 text-[20px] font-medium tabular-nums">{weekends.length}</dd>
        </div>
      </dl>

      <section aria-labelledby="holiday-list" className="mt-14 grid gap-8 md:mt-16 md:grid-cols-[1fr_2fr]">
        <div className="space-y-6">
          <h2 id="holiday-list" className="display-lg">
            Full list with dates
          </h2>
          <SourceNote sources={data.sources} />
        </div>
        <HolidayTable holidays={data.holidays} caption={page.h1} />
      </section>

      {weekends.length > 0 && (
        <section aria-labelledby="weekends" className="mt-20 grid gap-8 md:mt-24 md:grid-cols-[1fr_2fr]">
          <div>
            <h2 id="weekends" className="display-lg">
              Long weekends
            </h2>
            <p className="mt-4 max-w-sm text-muted-foreground">
              {scope === 'kerala'
                ? 'Three or more days off in a row for Kerala government offices, counting Sundays, second Saturdays and the public holidays above.'
                : 'Three or more days off in a row for Central Government offices (five-day week), counting Saturdays, Sundays and national and gazetted holidays. Restricted holidays are not counted.'}
            </p>
          </div>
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
        </section>
      )}

      <section aria-labelledby="on-calendar" className="mt-20 md:mt-24">
        <h2 id="on-calendar" className="display-lg mb-8">
          On the {RESOURCE_YEAR} calendar
        </h2>
        <CalendarView year={RESOURCE_YEAR} months={MONTHS} holidays={data.holidays} />
        <p className="mt-6 text-[14px] text-muted-foreground print:hidden">
          Looking for both lists together? See the{' '}
          <Link href={RESOURCE_BASE} className="text-foreground underline underline-offset-4">
            full {RESOURCE_YEAR} calendar with Indian and Kerala holidays
          </Link>
          .
        </p>
      </section>

      <div className="mt-20 md:mt-24">
        <MakeItYoursBand />
      </div>

      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: `${RESOURCE_YEAR} calendar`, path: RESOURCE_BASE },
          { name: page.crumb, path: page.path },
        ])}
      />
    </div>
  );
}
