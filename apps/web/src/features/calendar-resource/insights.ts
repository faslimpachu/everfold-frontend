import { isLeapYear, weekdayOf } from '@cal/design-core';
import { weekdayName, type ResourceHoliday } from './data';

const DAY = 86_400_000;
const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
const toIso = (d: Date) => d.toISOString().slice(0, 10);

export interface LongWeekend {
  start: string;
  end: string;
  days: number;
  holidays: ResourceHoliday[];
}

/**
 * Runs of three or more consecutive days off made by Saturdays, Sundays and the given holidays.
 * Only call with holidays that are actually days off for the audience (e.g. national + gazetted, or Kerala public);
 * restricted holidays are optional and never create a long weekend here.
 * saturdays: "all" for a five-day week (Central Government offices), "second" for Kerala government offices,
 * where only the second Saturday of the month is a holiday.
 */
export function longWeekends(year: number, holidays: ResourceHoliday[], saturdays: 'all' | 'second' = 'all'): LongWeekend[] {
  const off = new Map<string, ResourceHoliday[]>();
  for (const h of holidays) off.set(h.date, [...(off.get(h.date) ?? []), h]);
  const isOff = (d: Date) => {
    const wd = d.getUTCDay();
    const saturdayOff = wd === 6 && (saturdays === 'all' || (d.getUTCDate() >= 8 && d.getUTCDate() <= 14));
    return wd === 0 || saturdayOff || off.has(toIso(d));
  };
  const out: LongWeekend[] = [];
  let d = toDate(`${year}-01-01`);
  const end = toDate(`${year}-12-31`);
  while (d <= end) {
    if (!isOff(d)) {
      d = new Date(d.getTime() + DAY);
      continue;
    }
    const start = d;
    const hs: ResourceHoliday[] = [];
    while (d <= end && isOff(d)) {
      hs.push(...(off.get(toIso(d)) ?? []));
      d = new Date(d.getTime() + DAY);
    }
    const days = Math.round((d.getTime() - start.getTime()) / DAY);
    if (days >= 3 && hs.length) out.push({ start: toIso(start), end: toIso(new Date(d.getTime() - DAY)), days, holidays: hs });
  }
  return out;
}

export function yearFacts(year: number) {
  const leap = isLeapYear(year);
  return {
    days: leap ? 366 : 365,
    leap,
    firstDay: weekdayName(`${year}-01-01`),
    lastDay: weekdayName(`${year}-12-31`),
    // A year that starts on the same weekday and has the same length repeats its calendar exactly.
    sameAs: Array.from({ length: 40 }, (_, i) => year - 40 + i).filter((y) => isLeapYear(y) === leap && weekdayOf(y, 1, 1) === weekdayOf(year, 1, 1)).slice(-2),
  };
}
