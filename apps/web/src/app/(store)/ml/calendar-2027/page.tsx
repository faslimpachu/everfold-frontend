import Link from 'next/link';
import { Breadcrumbs, JsonLd } from '@/features/storefront/components';
import { HolidayTable, MakeItYoursBand, ResourceNav, SourceNote } from '@/features/calendar-resource/blocks';
import { CalendarView } from '@/features/calendar-resource/calendar-view';
import { RESOURCE_BASE, RESOURCE_YEAR } from '@/features/calendar-resource/data';
import { yearFacts } from '@/features/calendar-resource/insights';
import { loadHolidays } from '@/features/calendar-resource/server';
import { breadcrumbJsonLd, ogImageUrl, pageMetadata } from '@/lib/seo';

export const revalidate = 3600;

const PATH = `/ml${RESOURCE_BASE}`;

/**
 * Malayalam version of the 2027 calendar page. Gregorian dates with Malayalam month and weekday names;
 * Kollavarsham (Malayalam era) dates and nakshatram are deliberately not shown because they are not computed
 * or verified here. Holiday names stay as printed in the official (English) notifications.
 */
export const metadata = pageMetadata({
  title: `${RESOURCE_YEAR} കലണ്ടർ: കേരള, ഇന്ത്യ അവധി ദിവസങ്ങൾ`,
  description: `${RESOURCE_YEAR}-ലെ സൗജന്യ കലണ്ടർ. കേരള സർക്കാരിന്റെയും കേന്ദ്ര സർക്കാരിന്റെയും ഔദ്യോഗിക അവധി ദിവസങ്ങൾ, മലയാളത്തിൽ മാസങ്ങളും ആഴ്ചദിവസങ്ങളും, പ്രിന്റ് ചെയ്യാനുള്ള സൗകര്യം.`,
  path: PATH,
  locale: 'ml-IN',
  // The share image renders Latin text only, so it carries the English title.
  image: { url: ogImageUrl(`${RESOURCE_YEAR} Calendar · Kerala & India holidays`, 'Malayalam edition'), width: 1200, height: 630 },
  languages: { 'en-IN': RESOURCE_BASE, 'ml-IN': PATH, 'x-default': RESOURCE_BASE },
});

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const WEEKDAY_ML: Record<string, string> = {
  Sunday: 'ഞായറാഴ്ച',
  Monday: 'തിങ്കളാഴ്ച',
  Tuesday: 'ചൊവ്വാഴ്ച',
  Wednesday: 'ബുധനാഴ്ച',
  Thursday: 'വ്യാഴാഴ്ച',
  Friday: 'വെള്ളിയാഴ്ച',
  Saturday: 'ശനിയാഴ്ച',
};

export default async function MalayalamCalendarPage() {
  const [all, kerala] = await Promise.all([loadHolidays('all'), loadHolidays('kerala')]);
  const facts = yearFacts(RESOURCE_YEAR);

  return (
    <div lang="ml" className="container pb-16 pt-6 md:pb-24 md:pt-8" style={{ fontFamily: "var(--font-ui), 'Noto Sans Malayalam', 'Nirmala UI', sans-serif" }}>
      <Breadcrumbs items={[{ href: '/', label: 'ഹോം' }, { label: `${RESOURCE_YEAR} കലണ്ടർ` }]} />
      <header className="grid gap-8 pb-8 pt-8 md:grid-cols-[1.25fr_1fr] md:items-end md:gap-12 md:pb-10 md:pt-12">
        <div className="space-y-5">
          <p className="eyebrow">സൗജന്യ കലണ്ടർ · മലയാളം</p>
          <h1 className="display-lg text-balance leading-[1.2]">{RESOURCE_YEAR} കലണ്ടർ: കേരളത്തിലെയും ഇന്ത്യയിലെയും അവധി ദിവസങ്ങളോടെ</h1>
        </div>
        <div className="space-y-3 text-[16px] leading-relaxed text-muted-foreground md:pb-2">
          <p>
            {RESOURCE_YEAR}-ലെ പന്ത്രണ്ട് മാസങ്ങളും ഒരു പേജിൽ. കേരള സർക്കാരിന്റെയും കേന്ദ്ര സർക്കാരിന്റെയും ഔദ്യോഗിക അറിയിപ്പുകളിൽ നിന്നെടുത്ത അവധി ദിവസങ്ങൾ ഇതിൽ അടയാളപ്പെടുത്തിയിട്ടുണ്ട്. ആഴ്ച ഞായറാഴ്ചയോ
            തിങ്കളാഴ്ചയോ തുടങ്ങുന്ന രീതിയിൽ മാറ്റാം, വേണ്ടപ്പെട്ട തീയതികൾ അടയാളപ്പെടുത്താം, സൗജന്യമായി പ്രിന്റ് ചെയ്യാം.
          </p>
          <p className="text-[14px]">
            ഈ കലണ്ടറിലെ തീയതികൾ ഇംഗ്ലീഷ് (ഗ്രിഗോറിയൻ) കലണ്ടർ പ്രകാരമാണ്. കൊല്ലവർഷ തീയതികളും നക്ഷത്രവും ഇതിൽ ഉൾപ്പെടുത്തിയിട്ടില്ല.
          </p>
        </div>
      </header>

      <ResourceNav current={PATH} />

      <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-[18px] bg-border text-[14px] md:grid-cols-3">
        <div className="bg-card p-4 md:p-5">
          <dt className="text-muted-foreground">ആകെ ദിവസങ്ങൾ</dt>
          <dd className="mt-1 font-medium">
            {facts.days} {facts.leap ? '(അധിവർഷം)' : '(അധിവർഷമല്ല)'}
          </dd>
        </div>
        <div className="bg-card p-4 md:p-5">
          <dt className="text-muted-foreground">വർഷം തുടങ്ങുന്നത്</dt>
          <dd className="mt-1 font-medium">ജനുവരി 1, {WEEKDAY_ML[facts.firstDay]}</dd>
        </div>
        <div className="bg-card p-4 md:p-5">
          <dt className="text-muted-foreground">വർഷം അവസാനിക്കുന്നത്</dt>
          <dd className="mt-1 font-medium">ഡിസംബർ 31, {WEEKDAY_ML[facts.lastDay]}</dd>
        </div>
      </dl>

      <section aria-labelledby="ml-year" className="mt-12 md:mt-16">
        <h2 id="ml-year" className="sr-only">
          {RESOURCE_YEAR} കലണ്ടർ
        </h2>
        <CalendarView year={RESOURCE_YEAR} months={MONTHS} holidays={all.holidays} lang="ml" />
      </section>

      <section aria-labelledby="ml-kerala" className="mt-20 grid gap-8 md:mt-24 md:grid-cols-[1fr_2fr] print:hidden">
        <div className="space-y-6">
          <div>
            <p className="eyebrow">കേരളം</p>
            <h2 id="ml-kerala" className="display-lg mt-5 leading-[1.2]">
              {RESOURCE_YEAR}-ലെ കേരള പൊതു അവധികൾ
            </h2>
            <p className="mt-4 max-w-sm text-muted-foreground">
              കേരള ഗസറ്റിൽ പ്രസിദ്ധീകരിച്ച പട്ടിക. രണ്ടാം ശനിയാഴ്ചകളും ഞായറാഴ്ചകളും പൊതു അവധിയാണ്. അവധികളുടെ പേരുകൾ ഔദ്യോഗിക പട്ടികയിലേതുപോലെ ഇംഗ്ലീഷിൽ നൽകിയിരിക്കുന്നു.
            </p>
            <p className="mt-4 text-[14px]">
              <Link href={`${RESOURCE_BASE}/kerala-holidays`} lang="en" className="underline underline-offset-4">
                Kerala holidays {RESOURCE_YEAR} (English)
              </Link>
            </p>
          </div>
          <SourceNote sources={kerala.sources} lang="ml" />
        </div>
        <HolidayTable holidays={kerala.holidays} lang="ml" caption={`${RESOURCE_YEAR} കേരള പൊതു അവധികൾ`} />
      </section>

      <div className="mt-20 md:mt-24">
        <MakeItYoursBand lang="ml" />
      </div>

      <JsonLd data={breadcrumbJsonLd([{ name: 'ഹോം', path: '/' }, { name: `${RESOURCE_YEAR} കലണ്ടർ`, path: PATH }])} />
    </div>
  );
}
