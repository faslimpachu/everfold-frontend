import { daysInMonth, monthName, weekdayOf } from '@cal/design-core';

/** The year the free calendar pages cover. Changing it is the only edit needed to publish the next year. */
export const RESOURCE_YEAR = 2027;
export const RESOURCE_BASE = `/calendar-${RESOURCE_YEAR}`;

export const MONTH_SLUGS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'] as const;
export type MonthSlug = (typeof MONTH_SLUGS)[number];

export const monthFromSlug = (slug: string): number | null => {
  const i = MONTH_SLUGS.indexOf(slug as MonthSlug);
  return i < 0 ? null : i + 1;
};

export type HolidayCategory = 'national' | 'central' | 'restricted' | 'kerala_public';

/** One holiday as returned by GET /calendars/holidays/ (verified rows of published sets only). */
export interface ResourceHoliday {
  date: string;
  name: string;
  fullName: string;
  kind: 'india' | 'kerala';
  category: HolidayCategory | string;
  notes: string;
  source: string;
}

export const CATEGORY_LABEL: Record<string, { en: string; ml: string; short: string }> = {
  national: { en: 'National holiday', ml: 'ദേശീയ അവധി', short: 'National' },
  central: { en: 'Gazetted holiday (Central Government offices)', ml: 'കേന്ദ്ര സർക്കാർ അവധി', short: 'Gazetted' },
  restricted: { en: 'Restricted holiday (optional)', ml: 'നിയന്ത്രിത അവധി (ഐച്ഛികം)', short: 'Restricted' },
  kerala_public: { en: 'Kerala public holiday', ml: 'കേരള പൊതു അവധി', short: 'Kerala' },
};

/** Moon-dependent dates are flagged as tentative by the source notification. */
export const isTentative = (h: ResourceHoliday) => /moon/i.test(h.notes);

export interface MonthFacts {
  month: number;
  name: string;
  days: number;
  firstWeekday: string;
  lastWeekday: string;
  weekends: { saturdays: number; sundays: number };
  secondSaturday: string;
}

const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Facts computed from the calendar engine, never typed by hand. */
export function monthFacts(year: number, month: number): MonthFacts {
  const days = daysInMonth(year, month);
  let saturdays = 0;
  let sundays = 0;
  let secondSaturday = 0;
  for (let d = 1; d <= days; d++) {
    const wd = weekdayOf(year, month, d);
    if (wd === 6) {
      saturdays++;
      if (saturdays === 2) secondSaturday = d;
    }
    if (wd === 0) sundays++;
  }
  return {
    month,
    name: monthName(month),
    days,
    firstWeekday: WEEKDAY[weekdayOf(year, month, 1)]!,
    lastWeekday: WEEKDAY[weekdayOf(year, month, days)]!,
    weekends: { saturdays, sundays },
    secondSaturday: `${secondSaturday} ${monthName(month)}`,
  };
}

export function formatHolidayDate(iso: string, locale: 'en' | 'ml' = 'en'): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  const wd = weekdayOf(y, m, d);
  if (locale === 'ml') return `${d} ${monthName(m, 'ml')}`;
  return `${WEEKDAY[wd]!.slice(0, 3)}, ${d} ${monthName(m)}`;
}

export const weekdayName = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return WEEKDAY[weekdayOf(y, m, d)]!;
};
