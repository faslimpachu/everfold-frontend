import { COMMERCE_ENABLED } from '@/lib/features';
import { ArrowUpRight, Building2, Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import Link from 'next/link';
import { Breadcrumbs } from '@/features/storefront/components';
import { cmsMetadata } from '@/features/storefront/cms-page';
import { ContactForm } from '@/features/storefront/contact-form';
import { serverApi } from '@/lib/server-api';
import type { SiteSettings } from '@/types/api';

export const revalidate = 300;

export function generateMetadata() {
  return cmsMetadata('contact');
}

interface CmsPageData {
  title: string;
  body: string;
}

const HELP = [
  ...(COMMERCE_ENABLED ? [{ href: '/track', title: 'Track an order', body: 'See where your calendar is, from print to delivery.' }] : []),
  { href: '/faqs', title: 'Frequently asked questions', body: 'Designing, photos, delivery and privacy.' },
  { href: '/shipping-policy', title: 'Shipping and delivery', body: 'Charges, timings and where we deliver.' },
  { href: '/refund-policy', title: 'Returns and refunds', body: 'What happens if something is not right.' },
];

export default async function ContactPage() {
  const [page, site] = await Promise.all([serverApi<CmsPageData>('/cms/pages/contact/', 300), serverApi<SiteSettings>('/site/', 300)]);
  // Intro stays editable in Admin > Pages > Contact (first paragraph).
  const lead = page?.body.split(/\r?\n\s*\r?\n/)[0]?.replace(/[#*_]/g, '').trim() || 'Questions about an order or a design? We are here to help.';
  const wa = site?.whatsapp_number?.replace(/\D/g, '');
  // Only details the store has filled in (Admin > Settings) are shown.
  const channels = [
    site?.support_email && { icon: <Mail />, label: 'Email', value: site.support_email, href: `mailto:${site.support_email}` },
    site?.support_phone && { icon: <Phone />, label: 'Phone', value: site.support_phone, href: `tel:${site.support_phone.replace(/\s/g, '')}` },
    wa && { icon: <MessageCircle />, label: 'WhatsApp', value: site!.whatsapp_number, href: `https://wa.me/${wa}` },
    site?.business_address && { icon: <MapPin />, label: 'Address', value: site.business_address, href: null },
  ].filter(Boolean) as { icon: React.ReactNode; label: string; value: string; href: string | null }[];

  return (
    <div className="container pb-20 pt-6 md:pb-28 md:pt-8">
      <Breadcrumbs items={[{ href: '/', label: 'Home' }, { label: 'Contact' }]} />

      <header className="grid gap-8 pb-12 pt-8 md:grid-cols-[1.3fr_1fr] md:items-end md:pb-16 md:pt-14">
        <div className="space-y-5">
          <p className="eyebrow">Contact</p>
          <h1 className="display-xl text-balance">We would love to hear from you.</h1>
        </div>
        <p className="max-w-md text-[16px] leading-relaxed text-muted-foreground md:pb-2">{lead}</p>
      </header>

      <div className="grid gap-12 lg:grid-cols-[1fr_1.35fr] lg:gap-16">
        <aside className="space-y-10">
          <div className="flex items-start gap-4 rounded-[22px] border border-border p-6">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-secondary [&_svg]:size-5" aria-hidden>
              <Clock />
            </span>
            <div>
              <p className="text-[16px] font-medium">Replies within one working day</p>
              <p className="mt-1 text-[14.5px] leading-relaxed text-muted-foreground">Include your order number if you have one, and we can help faster.</p>
            </div>
          </div>

          {channels.length > 0 && (
            <div>
              <p className="eyebrow">Reach us directly</p>
              <ul className="mt-5 divide-y divide-border border-y border-border">
                {channels.map((c) => (
                  <li key={c.label} className="flex items-start gap-4 py-4">
                    <span className="mt-0.5 text-muted-foreground [&_svg]:size-[18px]" aria-hidden>
                      {c.icon}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] text-muted-foreground">{c.label}</p>
                      {c.href ? (
                        <a href={c.href} className="break-words text-[15.5px] font-medium hover:underline" target={c.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer">
                          {c.value}
                        </a>
                      ) : (
                        <p className="whitespace-pre-line text-[15.5px] font-medium">{c.value}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <p className="eyebrow">Quick help</p>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {HELP.map((h) => (
                <li key={h.href}>
                  <Link href={h.href} className="group flex h-full flex-col justify-between gap-3 rounded-[18px] bg-secondary p-5 transition-colors hover:bg-secondary/70">
                    <span className="flex items-start justify-between gap-3 text-[15px] font-medium">
                      {h.title}
                      <ArrowUpRight className="size-4 shrink-0 transition-transform group-hover:-translate-y-px group-hover:translate-x-px" aria-hidden />
                    </span>
                    <span className="text-[13.5px] leading-snug text-muted-foreground">{h.body}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-[22px] bg-ink p-6 text-white">
            <Building2 className="size-5 text-accent" aria-hidden />
            <p className="mt-4 text-[16px] font-medium">Calendars for your company</p>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-white/70">
              Your logo, colours and company dates on every desk. Choose &ldquo;Corporate or bulk orders&rdquo; in the form and tell us how many you need.
            </p>
          </div>
        </aside>

        <div>
          <ContactForm />
        </div>
      </div>
    </div>
  );
}
