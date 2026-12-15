import { describe, expect, it } from 'vitest';
import { KEYWORD_MAP } from '@/features/seo-content/keyword-map';
import { GIFT_GUIDES } from '@/features/seo-content/gift-guides';
import { footerColumns, RESOURCE_COLUMN } from '@/lib/navigation';
import { MONTH_SLUGS, formatHolidayDate, monthFacts, monthFromSlug, type ResourceHoliday } from './data';
import { longWeekends, yearFacts } from './insights';

const h = (date: string, name: string, category = 'central'): ResourceHoliday => ({ date, name, fullName: name, kind: 'india', category, notes: '', source: '' });

describe('2027 calendar facts', () => {
  it('2027 starts and ends on a Friday and is not a leap year', () => {
    const f = yearFacts(2027);
    expect(f).toMatchObject({ days: 365, leap: false, firstDay: 'Friday', lastDay: 'Friday' });
    expect(f.sameAs).toContain(2010); // 2010 also began on a Friday and had 365 days
  });

  it('month facts come from the engine', () => {
    expect(monthFacts(2027, 2)).toMatchObject({ days: 28, firstWeekday: 'Monday', lastWeekday: 'Sunday', weekends: { saturdays: 4, sundays: 4 }, secondSaturday: '13 February' });
    expect(monthFacts(2027, 1).secondSaturday).toBe('9 January');
  });

  it('month slugs map both ways and reject anything else', () => {
    expect(MONTH_SLUGS).toHaveLength(12);
    expect(monthFromSlug('march')).toBe(3);
    expect(monthFromSlug('smarch')).toBeNull();
  });

  it('formats holiday dates with the correct weekday', () => {
    expect(formatHolidayDate('2027-01-26')).toBe('Tue, 26 January');
    expect(formatHolidayDate('2027-12-25')).toBe('Sat, 25 December');
  });
});

describe('long weekends', () => {
  it('finds Friday and Monday holidays next to a weekend (five-day week)', () => {
    const runs = longWeekends(2027, [h('2027-03-26', 'Good Friday'), h('2027-04-19', 'Mahavir Jayanti'), h('2027-03-10', 'Id-ul-Fitr')]);
    expect(runs.map((r) => [r.start, r.end, r.days])).toEqual([
      ['2027-03-26', '2027-03-28', 3],
      ['2027-04-17', '2027-04-19', 3],
    ]);
  });

  it('for Kerala only the second Saturday is off', () => {
    const fri1 = h('2027-01-01', 'New Year', 'kerala_public');
    const fri8 = h('2027-01-08', 'Test', 'kerala_public');
    expect(longWeekends(2027, [fri1], 'all')).toHaveLength(1);
    expect(longWeekends(2027, [fri1], 'second')).toHaveLength(0); // 2 January is a working Saturday
    expect(longWeekends(2027, [fri8], 'second').map((r) => r.days)).toEqual([3]); // 9 January is the second Saturday
  });

  it('weekends alone are never reported', () => {
    expect(longWeekends(2027, [])).toEqual([]);
  });
});

describe('SEO content wiring', () => {
  it('every keyword cluster targets exactly one page, with no duplicate cluster names', () => {
    const names = KEYWORD_MAP.map((k) => k.cluster);
    expect(new Set(names).size).toBe(names.length);
    KEYWORD_MAP.forEach((k) => expect(k.page.startsWith('/')).toBe(true));
  });

  it('gift guides have unique slugs, titles and descriptions of a sensible length', () => {
    expect(new Set(GIFT_GUIDES.map((g) => g.slug)).size).toBe(GIFT_GUIDES.length);
    expect(new Set(GIFT_GUIDES.map((g) => g.title)).size).toBe(GIFT_GUIDES.length);
    GIFT_GUIDES.forEach((g) => {
      expect(g.description.length).toBeGreaterThanOrEqual(70);
      expect(g.description.length).toBeLessThanOrEqual(200);
    });
  });

  it('adds the resources footer column unless an admin column already links those pages', () => {
    const withAdmin = footerColumns({ footer_columns: [{ title: 'Shop', links: [{ label: 'Designs', href: '/templates' }] }] } as never);
    expect(withAdmin.at(-1)?.title).toBe('Resources');
    const covered = footerColumns({ footer_columns: [{ title: 'Free', links: RESOURCE_COLUMN.links }] } as never);
    expect(covered.map((c) => c.title)).toEqual(['Free']);
  });
});

describe('meta description fallback', () => {
  it('uses the first plain paragraph, skipping headings and lists, and cuts at a word', async () => {
    const { excerpt } = await import('@/lib/text');
    expect(excerpt('# Title\n\n- a list\n\nWe use **cookies** to keep you [signed in](/login).')).toBe('We use cookies to keep you signed in.');
    const long = excerpt(`${'word '.repeat(60)}end`);
    expect(long!.length).toBeLessThanOrEqual(156);
    expect(long!.endsWith('…')).toBe(true);
    expect(excerpt('## Only a heading')).toBeUndefined();
  });
});
