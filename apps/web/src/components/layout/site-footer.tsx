import Link from 'next/link';
import { CookieSettingsLink } from '@/components/cookie-settings-link';
import { NewsletterForm } from '@/features/storefront/newsletter-form';
import { footerColumns, isExternal } from '@/lib/navigation';
import type { SiteSettings } from '@/types/api';
import { BrandMark } from './site-header';

const SOCIAL_LABELS: Record<string, string> = { instagram: 'Instagram', facebook: 'Facebook', youtube: 'YouTube', pinterest: 'Pinterest', x: 'X', twitter: 'X', linkedin: 'LinkedIn', whatsapp: 'WhatsApp' };

/** Navy footer: brand + contact, admin-managed link columns, legal line and a small development credit. */
export function SiteFooter({ site }: { site: SiteSettings | null }) {
  const socials = Object.entries(site?.social_links ?? {}).filter(([, url]) => typeof url === 'string' && /^https:\/\//.test(url));
  const brand = site?.brand_name || 'Everfold';
  const columns = footerColumns(site);
  const location = [site?.city, site?.region].filter(Boolean).join(', ');
  return (
    <footer className="container mt-12 pb-3 md:mt-16 md:pb-4 print:hidden">
      <div className="panel grain relative bg-ink text-white">
        <div className="pointer-events-none absolute inset-x-0 bottom-0 -z-0 h-[70%] bg-[radial-gradient(70%_80%_at_85%_120%,rgb(255_97_41/0.55),rgb(150_44_12/0.35)_40%,transparent_75%)]" aria-hidden />
      <div className={`relative grid gap-10 px-6 py-12 sm:grid-cols-2 sm:px-10 md:py-16 lg:gap-12 lg:px-14 ${columns.length >= 4 ? 'lg:grid-cols-[1.4fr_repeat(4,1fr)]' : 'lg:grid-cols-[1.4fr_repeat(3,1fr)]'}`}>
        <div className="space-y-6 sm:col-span-2 lg:col-span-1">
          <BrandMark site={site} inverted />
          {(site?.footer_text || site?.tagline) && <p className="max-w-xs text-[15px] leading-relaxed text-white/70">{site?.footer_text || site?.tagline}</p>}
          <div className="max-w-sm [&_button]:bg-accent [&_button]:text-foreground [&_input]:border-white/15 [&_input]:bg-white/5 [&_input]:text-white [&_input]:placeholder:text-white/45 [&_label]:text-white/70 [&_p]:text-white/60">
            <NewsletterForm compact />
          </div>
          <address className="space-y-1 text-sm not-italic text-white/70">
            {location && <p>{location}{site?.service_area ? ` · ${site.service_area}` : ''}</p>}
            {site?.support_email && (
              <a href={`mailto:${site.support_email}`} className="block min-h-6 hover:text-white">
                {site.support_email}
              </a>
            )}
            {site?.support_phone && (
              <a href={`tel:${site.support_phone.replace(/\s+/g, '')}`} className="block min-h-6 hover:text-white">
                {site.support_phone}
              </a>
            )}
          </address>
        </div>
        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <p className="mb-4 text-[13px] text-white/45">{col.title}</p>
            <ul className="space-y-0.5">
              {col.links.map((l) => (
                <li key={`${l.href}-${l.label}`}>
                  <Link
                    href={l.href}
                    {...(isExternal(l.href) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                    className="inline-flex min-h-9 items-center text-[15px] text-white/80 transition-colors hover:text-white"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="relative mx-6 flex flex-col gap-4 border-t border-white/10 sm:mx-10 lg:mx-14 py-6 text-[13px] text-white/60 md:flex-row md:items-center md:justify-between">
        <p>
          © {new Date().getFullYear()} {brand}
          {site?.price_note ? ` · ${site.price_note}` : ''}
          {site?.gstin ? ` · GSTIN ${site.gstin}` : ''}
          <CookieSettingsLink className="ml-3 inline-flex min-h-9 items-center underline-offset-4 hover:text-white hover:underline" />
        </p>
        {socials.length > 0 && (
          <ul className="flex flex-wrap gap-x-5 gap-y-1">
            {socials.map(([name, url]) => (
              <li key={name}>
                <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center hover:text-white">
                  {SOCIAL_LABELS[name.toLowerCase()] ?? name}
                </a>
              </li>
            ))}
          </ul>
        )}
        <p className="text-[12px] text-white/50">
          Designed &amp; Developed by{' '}
          <a href="https://www.beyonex.co/" target="_blank" rel="noopener" className="text-white/70 underline-offset-4 transition-colors hover:text-white hover:underline">
            BEYONEX
          </a>
        </p>
      </div>
      </div>
    </footer>
  );
}
