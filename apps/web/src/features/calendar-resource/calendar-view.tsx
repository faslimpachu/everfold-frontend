'use client';

import { monthGrid, monthName, weekdayLabels, type WeekStart } from '@cal/design-core/calendar';
import { Printer } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { cn } from '@/lib/utils';
import { CATEGORY_LABEL, MONTH_SLUGS, RESOURCE_BASE, type ResourceHoliday } from './data';

type Lang = 'en' | 'ml';

const STORAGE_KEY = 'everfold:resource-calendar:marked';

const COPY = {
  en: {
    weekStarts: 'Week starts on',
    sunday: 'Sunday',
    monday: 'Monday',
    print: 'Print',
    portrait: 'Portrait',
    landscape: 'Landscape',
    hint: 'Tap a date to mark a birthday or anniversary. Marked dates stay on this device and print with the calendar.',
    clear: 'Clear marked dates',
    marked: (n: number) => `${n} marked`,
    monthLink: (m: string) => `${m} 2027 calendar with holidays`,
  },
  ml: {
    weekStarts: 'ആഴ്ച തുടങ്ങുന്നത്',
    sunday: 'ഞായർ',
    monday: 'തിങ്കൾ',
    print: 'പ്രിന്റ്',
    portrait: 'നീളത്തിൽ',
    landscape: 'വീതിയിൽ',
    hint: 'ജന്മദിനമോ വിവാഹവാർഷികമോ അടയാളപ്പെടുത്താൻ തീയതിയിൽ തൊടുക. അടയാളങ്ങൾ ഈ ഉപകരണത്തിൽ മാത്രം സൂക്ഷിക്കും, പ്രിന്റിലും കാണാം.',
    clear: 'അടയാളങ്ങൾ മായ്ക്കുക',
    marked: (n: number) => `${n} തീയതി അടയാളപ്പെടുത്തി`,
    monthLink: (m: string) => `${m} 2027 കലണ്ടർ`,
  },
} as const;

function toneFor(hs: ResourceHoliday[] | undefined): string {
  if (!hs?.length) return '';
  if (hs.some((h) => h.category === 'national' || h.category === 'central')) return 'bg-highlight text-foreground font-semibold';
  if (hs.some((h) => h.category === 'kerala_public')) return 'bg-secondary text-foreground font-semibold ring-1 ring-inset ring-foreground/15';
  return 'underline decoration-dotted decoration-accent underline-offset-4';
}

function MonthTable({
  year,
  month,
  weekStart,
  lang,
  byDate,
  marked,
  onToggle,
  size,
  linkMonths,
}: {
  year: number;
  month: number;
  weekStart: WeekStart;
  lang: Lang;
  byDate: Map<string, ResourceHoliday[]>;
  marked: Set<string>;
  onToggle: (iso: string) => void;
  size: 'small' | 'large';
  linkMonths: boolean;
}) {
  const weeks = monthGrid(year, month, weekStart);
  const short = weekdayLabels(weekStart, lang, size === 'large' ? 'short' : 'min');
  const long = weekdayLabels(weekStart, lang, 'long');
  const title = `${monthName(month, lang)} ${year}`;
  const large = size === 'large';
  return (
    <table className={cn('w-full table-fixed border-collapse text-center', large ? 'text-[15px] md:text-[17px]' : 'text-[13px]')}>
      <caption className={cn('pb-3 text-left font-medium tracking-[-0.02em]', large ? 'sr-only' : 'text-[16px]')}>
        {linkMonths && lang === 'en' ? (
          <Link href={`${RESOURCE_BASE}/${MONTH_SLUGS[month - 1]}`} className="underline-offset-4 hover:underline" title={COPY.en.monthLink(monthName(month))}>
            {title}
          </Link>
        ) : (
          title
        )}
      </caption>
      <thead>
        <tr>
          {short.map((d, i) => (
            <th key={i} scope="col" className={cn('pb-2 font-normal text-muted-foreground', large && 'pb-3')}>
              <abbr title={long[i]} className="no-underline">
                {d}
              </abbr>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeks.map((week, wi) => (
          <tr key={wi}>
            {week.map((cell, di) => {
              if (!cell) return <td key={di} />;
              const hs = byDate.get(cell.date);
              const isMarked = marked.has(cell.date);
              const label = [`${cell.day} ${monthName(month, lang)} ${year}`, ...(hs?.map((h) => h.name) ?? [])].join(', ');
              return (
                <td key={di} className={cn('p-0.5', large && 'p-1 align-top')}>
                  <button
                    type="button"
                    onClick={() => onToggle(cell.date)}
                    aria-pressed={isMarked}
                    aria-label={label}
                    title={hs?.map((h) => h.fullName || h.name).join(' · ') || undefined}
                    className={cn(
                      'relative mx-auto grid w-full place-items-center rounded-lg tabular-nums transition-colors hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent print:hover:bg-transparent',
                      large ? 'min-h-14 md:min-h-20 md:place-items-start md:p-2' : 'aspect-square min-h-8',
                      // Sundays in the darker red token: ember on white is ~3.4:1 and fails WCAG AA for small text.
                      cell.weekday === 0 && 'text-destructive',
                      toneFor(hs),
                      isMarked && 'bg-foreground text-white hover:bg-foreground/85',
                    )}
                  >
                    <span>{cell.day}</span>
                    {large && hs?.length ? (
                      <span className={cn('mt-1 hidden text-left text-[11px] font-normal leading-tight md:block', isMarked ? 'text-white/80' : 'text-muted-foreground')}>
                        {hs.map((h) => h.name).join(' · ')}
                      </span>
                    ) : null}
                  </button>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * Interactive, printable calendar. Rendered on the server with a Sunday week start (the Indian convention)
 * so the full calendar is in the HTML; the toggles only change the client view.
 */
export function CalendarView({ year, months, holidays, lang = 'en', size = 'small' }: { year: number; months: number[]; holidays: ResourceHoliday[]; lang?: Lang; size?: 'small' | 'large' }) {
  const t = COPY[lang];
  const [weekStart, setWeekStart] = useState<WeekStart>(0);
  const [marked, setMarked] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      if (Array.isArray(saved)) setMarked(new Set(saved.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))));
    } catch {
      /* private mode or corrupted value: start empty */
    }
  }, []);

  const save = (next: Set<string>) => {
    setMarked(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
    } catch {
      /* storage unavailable: marks last for this visit */
    }
  };

  const toggle = useCallback(
    (iso: string) => {
      const next = new Set(marked);
      if (next.has(iso)) next.delete(iso);
      else next.add(iso);
      save(next);
    },
    [marked],
  );

  const byDate = useMemo(() => {
    const m = new Map<string, ResourceHoliday[]>();
    for (const h of holidays) m.set(h.date, [...(m.get(h.date) ?? []), h]);
    return m;
  }, [holidays]);

  const print = (orientation: 'portrait' | 'landscape') => {
    const id = 'resource-print-page';
    document.getElementById(id)?.remove();
    const style = document.createElement('style');
    style.id = id;
    style.textContent = `@page { size: A4 ${orientation}; margin: 10mm; }`;
    document.head.appendChild(style);
    document.documentElement.dataset.printOrientation = orientation;
    window.print();
  };

  const markedHere = [...marked].filter((d) => d.startsWith(`${year}-`)).length;

  return (
    <div className="resource-calendar">
      <div className="mb-8 flex flex-wrap items-center gap-x-6 gap-y-3 print:hidden" role="group" aria-label="Calendar options">
        <div className="flex items-center gap-2 text-[14px]">
          <span className="text-muted-foreground">{t.weekStarts}</span>
          <div className="inline-flex rounded-full bg-secondary p-1">
            {([0, 1] as WeekStart[]).map((ws) => (
              <button
                key={ws}
                type="button"
                aria-pressed={weekStart === ws}
                onClick={() => setWeekStart(ws)}
                className={cn('min-h-9 rounded-full px-4 transition-colors', weekStart === ws ? 'bg-foreground text-white' : 'hover:bg-muted')}
              >
                {ws === 0 ? t.sunday : t.monday}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2 text-[14px]">
          <Printer className="size-4 text-muted-foreground" aria-hidden />
          <span className="text-muted-foreground">{t.print}</span>
          <button type="button" onClick={() => print('portrait')} className="min-h-9 rounded-full border border-foreground/15 px-4 hover:border-foreground/50">
            {t.portrait}
          </button>
          <button type="button" onClick={() => print('landscape')} className="min-h-9 rounded-full border border-foreground/15 px-4 hover:border-foreground/50">
            {t.landscape}
          </button>
        </div>
        {markedHere > 0 && (
          <div className="flex items-center gap-3 text-[14px]">
            <span className="tabular-nums">{t.marked(markedHere)}</span>
            <button type="button" className="text-muted-foreground underline underline-offset-4 hover:text-foreground" onClick={() => save(new Set([...marked].filter((d) => !d.startsWith(`${year}-`))))}>
              {t.clear}
            </button>
          </div>
        )}
        <p className="w-full text-[13.5px] text-muted-foreground">{t.hint}</p>
      </div>

      <div className={cn(months.length > 1 ? 'resource-year grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4' : 'resource-month')}>
        {months.map((m) => (
          <section key={m} aria-label={`${monthName(m, lang)} ${year}`} className="break-inside-avoid">
            <MonthTable year={year} month={m} weekStart={weekStart} lang={lang} byDate={byDate} marked={marked} onToggle={toggle} size={size} linkMonths={months.length > 1} />
          </section>
        ))}
      </div>

      <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-muted-foreground" aria-label="Legend">
        <li className="flex items-center gap-2">
          <span className="inline-block size-4 rounded bg-highlight" aria-hidden /> {CATEGORY_LABEL.national![lang]} / {CATEGORY_LABEL.central![lang]}
        </li>
        <li className="flex items-center gap-2">
          <span className="inline-block size-4 rounded bg-secondary ring-1 ring-inset ring-foreground/15" aria-hidden /> {CATEGORY_LABEL.kerala_public![lang]}
        </li>
        <li className="flex items-center gap-2">
          <span className="inline-block w-4 border-b-2 border-dotted border-accent" aria-hidden /> {CATEGORY_LABEL.restricted![lang]}
        </li>
      </ul>
    </div>
  );
}
