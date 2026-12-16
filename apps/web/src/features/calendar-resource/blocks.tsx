import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { CATEGORY_LABEL, formatHolidayDate, isTentative, type ResourceHoliday } from './data';

type Lang = 'en' | 'ml';

/** Holiday table with the category and source of every row; moon-dependent dates are marked tentative. */
export function HolidayTable({ holidays, lang = 'en', caption }: { holidays: ResourceHoliday[]; lang?: Lang; caption: string }) {
  if (!holidays.length) {
    return <p className="text-muted-foreground">{lang === 'ml' ? 'ഈ പട്ടിക ഇപ്പോൾ ലഭ്യമല്ല.' : 'The verified holiday list for this period is not published yet.'}</p>;
  }
  return (
    <div className="-mx-4 overflow-x-auto px-4">
      <table className="w-full min-w-[560px] border-collapse text-left text-[14.5px]">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-border text-[13px] text-muted-foreground">
            <th scope="col" className="py-3 pr-4 font-normal">
              {lang === 'ml' ? 'തീയതി' : 'Date'}
            </th>
            <th scope="col" className="py-3 pr-4 font-normal">
              {lang === 'ml' ? 'അവധി' : 'Holiday'}
            </th>
            <th scope="col" className="py-3 font-normal">
              {lang === 'ml' ? 'വിഭാഗം' : 'Type'}
            </th>
          </tr>
        </thead>
        <tbody>
          {holidays.map((h) => (
            <tr key={`${h.date}-${h.name}-${h.kind}`} className="border-b border-border align-top">
              <td className="whitespace-nowrap py-3 pr-4 tabular-nums">
                <time dateTime={h.date}>{formatHolidayDate(h.date, lang)}</time>
              </td>
              <td className="py-3 pr-4">
                <span className="font-medium">{h.fullName || h.name}</span>
                {isTentative(h) && (
                  <span className="mt-0.5 block text-[12.5px] text-muted-foreground">
                    {lang === 'ml' ? 'ചന്ദ്രദർശനം അനുസരിച്ച് തീയതി മാറാം' : 'Tentative: depends on the sighting of the moon'}
                  </span>
                )}
              </td>
              <td className="py-3 text-muted-foreground">{CATEGORY_LABEL[h.category]?.[lang] ?? h.category}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SourceNote({ sources, lang = 'en' }: { sources: { name: string; note: string }[]; lang?: Lang }) {
  if (!sources.length) return null;
  return (
    <aside className="rounded-[18px] bg-secondary p-5 text-[13.5px] leading-relaxed text-muted-foreground md:p-6">
      <p className="font-medium text-foreground">{lang === 'ml' ? 'ഉറവിടം' : 'Sources'}</p>
      <ul className="mt-2 space-y-2">
        {sources.map((s) => (
          <li key={s.name}>
            <span className="text-foreground">{s.name}.</span> {s.note}
          </li>
        ))}
      </ul>
      <p className="mt-3">
        {lang === 'ml'
          ? 'ഔദ്യോഗിക അറിയിപ്പുകളുമായി ഒത്തുനോക്കിയ തീയതികൾ മാത്രമാണ് ഇവിടെ. സർക്കാർ പിന്നീട് മാറ്റങ്ങൾ വരുത്തിയേക്കാം; ഔദ്യോഗിക ആവശ്യങ്ങൾക്ക് ഗസറ്റ് പരിശോധിക്കുക.'
          : 'Only dates checked against the official notifications are listed. Governments can amend holidays during the year, so confirm against the gazette for official purposes.'}
      </p>
    </aside>
  );
}

/** The bridge from a free resource to the studio: honest, specific and quiet. */
export function MakeItYoursBand({ lang = 'en', priceFrom }: { lang?: Lang; priceFrom?: string | null }) {
  const en = lang === 'en';
  return (
    <section aria-labelledby="make-it-yours" className="panel bg-foreground px-6 py-12 text-white md:px-12 md:py-16 print:hidden">
      <div className="grid gap-8 md:grid-cols-[1.4fr_1fr] md:items-end">
        <div>
          <p className="text-[13px] uppercase tracking-[0.18em] text-white/60">{en ? 'Make it yours' : 'നിങ്ങളുടേതാക്കാം'}</p>
          <h2 id="make-it-yours" className="display-lg mt-4 text-balance">
            {en ? 'The same 2027, with your photographs on every month' : '2027, ഓരോ മാസവും നിങ്ങളുടെ ചിത്രങ്ങളോടെ'}
          </h2>
          <p className="mt-4 max-w-xl leading-relaxed text-white/70">
            {en
              ? 'Add family photos, mark birthdays and anniversaries on the right dates, choose the holiday lists you want, and preview all thirteen pages before it is printed as an A5 desk calendar.'
              : 'കുടുംബ ചിത്രങ്ങൾ ചേർക്കൂ, ജന്മദിനങ്ങളും വിവാഹവാർഷികങ്ങളും ശരിയായ തീയതികളിൽ അടയാളപ്പെടുത്തൂ, വേണ്ട അവധിപ്പട്ടികകൾ തിരഞ്ഞെടുക്കൂ. പ്രിന്റ് ചെയ്യുന്നതിനു മുൻപ് പതിമൂന്ന് പേജുകളും കണ്ട് ഉറപ്പാക്കാം.'}
          </p>
        </div>
        <div className="flex flex-col gap-3 md:items-end">
          <Link href="/templates" className="inline-flex h-12 items-center gap-2 rounded-full bg-white pl-6 pr-5 text-[15px] font-medium text-foreground hover:bg-white/90">
            {en ? 'Browse calendar designs' : 'ഡിസൈനുകൾ കാണാം'} <ArrowUpRight className="size-4" aria-hidden />
          </Link>
          <Link href="/products" className="inline-flex min-h-11 items-center text-[14px] text-white/75 underline underline-offset-4 hover:text-white">
            {en ? `Personalised desk calendars${priceFrom ? ` from ₹${Number(priceFrom).toLocaleString('en-IN')}` : ''}` : 'വ്യക്തിഗത ഡെസ്ക് കലണ്ടറുകൾ'}
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Links between the resource pages (crawlable, descriptive anchors). */
export function ResourceNav({ current }: { current: string }) {
  const links = [
    { href: '/calendar-2027', label: '2027 calendar' },
    { href: '/calendar-2027/india-holidays', label: 'India holidays 2027' },
    { href: '/calendar-2027/kerala-holidays', label: 'Kerala holidays 2027' },
    { href: '/ml/calendar-2027', label: 'മലയാളം' },
  ];
  return (
    <nav aria-label="2027 calendar pages" className="no-scrollbar -mx-4 overflow-x-auto px-4 print:hidden">
      <ul className="flex w-max gap-2">
        {links.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              aria-current={l.href === current ? 'page' : undefined}
              lang={l.href.startsWith('/ml') ? 'ml' : undefined}
              className="inline-flex min-h-10 items-center rounded-full border border-foreground/12 px-4 text-[14px] transition-colors hover:border-foreground/40 aria-[current=page]:bg-foreground aria-[current=page]:text-white"
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
