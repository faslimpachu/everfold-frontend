import Link from 'next/link';
import { Breadcrumbs, JsonLd, PageIntro } from '@/features/storefront/components';
import { GIFT_GUIDES } from '@/features/seo-content/gift-guides';
import { breadcrumbJsonLd, pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Personalised Gift Ideas: Calendars for Every Occasion',
  description: 'Personalised gift ideas from Everfold: photo desk calendars for parents, anniversaries, birthdays, New Year 2027 and corporate gifting, designed by you and delivered across India.',
  path: '/gifts',
  ogEyebrow: 'Gift guides',
});

const COLLECTIONS = [
  { href: '/collections/family-desk-calendars', label: 'Family gifts', body: 'Family photographs and everyone’s dates on one desk.' },
  { href: '/collections/couple-desk-calendars', label: 'Couple gifts', body: 'Your photographs and your anniversary, month by month.' },
  { href: '/collections/corporate-desk-calendars', label: 'Corporate gifting', body: 'Your logo, colours and company dates on every desk.' },
  { href: '/collections/premium-gift-desk-calendars', label: 'Premium gift collection', body: 'Our most considered designs for special occasions.' },
];

export default function GiftsPage() {
  return (
    <div className="container pb-16 pt-6 md:pb-24 md:pt-8">
      <Breadcrumbs items={[{ href: '/', label: 'Home' }, { label: 'Gift guides' }]} />
      <PageIntro
        eyebrow="Personalised gifts"
        title="Gifts that are looked at every day"
        description="A personalised calendar is a gift with a year of use in it. These guides help you choose and fill one for the person you have in mind."
      />
      <ul className="grid gap-4 md:grid-cols-2">
        {GIFT_GUIDES.map((g) => (
          <li key={g.slug}>
            <Link href={`/gifts/${g.slug}`} className="block h-full rounded-[22px] bg-secondary p-6 transition-colors hover:bg-muted md:p-8">
              <span className="eyebrow">{g.eyebrow.replace('Gift guide · ', '')}</span>
              <span className="mt-5 block text-[22px] font-medium leading-tight tracking-[-0.02em]">{g.h1}</span>
              <span className="mt-3 block text-[15px] leading-relaxed text-muted-foreground">{g.description}</span>
            </Link>
          </li>
        ))}
      </ul>
      <section className="mt-20 md:mt-28" aria-labelledby="by-collection">
        <h2 id="by-collection" className="display-lg mb-8">
          Shop by who it is for
        </h2>
        <ul className="divide-y divide-border border-y border-border">
          {COLLECTIONS.map((c) => (
            <li key={c.href}>
              <Link href={c.href} className="grid gap-1 py-5 transition-colors hover:bg-secondary/60 sm:grid-cols-[240px_1fr] sm:gap-6 sm:px-2">
                <span className="font-medium">{c.label}</span>
                <span className="text-muted-foreground">{c.body}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <JsonLd data={breadcrumbJsonLd([{ name: 'Home', path: '/' }, { name: 'Gift guides', path: '/gifts' }])} />
    </div>
  );
}
