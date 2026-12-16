import type { Metadata } from 'next';
import type { SiteSettings } from '@/types/api';
import { SITE_URL } from './server-api';

/** Absolute URL for structured data / OG (media may already be absolute when served from a CDN). */
export function absoluteUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  return `${SITE_URL}${path.startsWith('/') ? '' : '/'}${path}`;
}

export const brandName = (site: SiteSettings | null) => site?.brand_name?.trim() || 'Everfold';

/**
 * Organization (+ OnlineStore) built only from details entered in Settings. Nothing is invented:
 * no address, phone or profile appears unless an admin has filled it in.
 */
export function organizationJsonLd(site: SiteSettings | null): Record<string, unknown> {
  const sameAs = [...Object.values(site?.social_links ?? {}), site?.google_business_url].filter((u): u is string => typeof u === 'string' && /^https:\/\//.test(u));
  const address =
    site?.city || site?.region
      ? {
          '@type': 'PostalAddress',
          ...(site?.city ? { addressLocality: site.city } : {}),
          ...(site?.region ? { addressRegion: site.region } : {}),
          ...(site?.postal_code ? { postalCode: site.postal_code } : {}),
          addressCountry: 'IN',
        }
      : undefined;
  const contact =
    site?.support_email || site?.support_phone
      ? {
          '@type': 'ContactPoint',
          contactType: 'customer support',
          areaServed: 'IN',
          availableLanguage: ['en', 'ml'],
          ...(site?.support_email ? { email: site.support_email } : {}),
          ...(site?.support_phone ? { telephone: site.support_phone } : {}),
        }
      : undefined;
  return {
    '@context': 'https://schema.org',
    '@type': ['Organization', 'OnlineStore'],
    '@id': `${SITE_URL}/#organization`,
    name: brandName(site),
    url: SITE_URL,
    logo: site?.logo_url ? absoluteUrl(site.logo_url) : absoluteUrl('/brand/everfold-logo-512.png'),
    ...(site?.seo_description || site?.tagline ? { description: site?.seo_description || site?.tagline } : {}),
    areaServed: { '@type': 'Country', name: 'India' },
    ...(address ? { address } : {}),
    ...(contact ? { contactPoint: contact } : {}),
    ...(sameAs.length ? { sameAs } : {}),
  };
}

export function websiteJsonLd(site: SiteSettings | null): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    name: brandName(site),
    url: SITE_URL,
    inLanguage: 'en-IN',
    publisher: { '@id': `${SITE_URL}/#organization` },
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: absoluteUrl(it.path) })),
  };
}

/** FAQPage from the questions shown on the page (answers as plain text, exactly as displayed). */
export function faqPageJsonLd(faqs: { question: string; answer: string }[], path: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    '@id': `${absoluteUrl(path)}#faq`,
    mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })),
  };
}

/** ItemList of the cards a listing page shows (summary-page pattern: each item is a URL on this site). */
export function itemListJsonLd(name: string, items: { name: string; path: string; image?: string | null }[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    numberOfItems: items.length,
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: absoluteUrl(it.path),
      name: it.name,
      ...(it.image ? { image: absoluteUrl(it.image) } : {}),
    })),
  };
}

/* ------------------------------------------------------------------------------------------------
 * Page metadata
 * ---------------------------------------------------------------------------------------------- */


export type Locale = 'en-IN' | 'ml-IN';

/** Branded share image drawn on demand (app/og/route.tsx); used when a page has no photograph of its own. */
export function ogImageUrl(title: string, eyebrow?: string): string {
  const q = new URLSearchParams({ title: title.slice(0, 90) });
  if (eyebrow) q.set('eyebrow', eyebrow.slice(0, 60));
  return `/og?${q.toString()}`;
}

/**
 * Metadata for one indexable page: title, description, self-referencing canonical, Open Graph and Twitter.
 * `languages` adds reciprocal hreflang links (each language version must list the same set).
 * Next replaces (does not merge) the parent's openGraph object, so siteName/locale are repeated here.
 */
export function pageMetadata(opts: {
  title: string;
  description: string;
  path: string;
  image?: { url: string; alt?: string; width?: number; height?: number } | null;
  ogEyebrow?: string;
  locale?: Locale;
  languages?: Partial<Record<Locale | 'x-default', string>>;
  type?: 'website' | 'article';
  noindex?: boolean;
  absoluteTitle?: boolean;
}): Metadata {
  const image = opts.image ?? { url: ogImageUrl(opts.title, opts.ogEyebrow), width: 1200, height: 630, alt: opts.title };
  return {
    title: opts.absoluteTitle ? { absolute: opts.title } : opts.title,
    description: opts.description,
    alternates: { canonical: opts.path, ...(opts.languages ? { languages: opts.languages } : {}) },
    openGraph: {
      type: opts.type ?? 'website',
      siteName: 'Everfold',
      locale: (opts.locale ?? 'en-IN').replace('-', '_'),
      url: opts.path,
      title: opts.title,
      description: opts.description,
      images: [image],
    },
    twitter: { card: 'summary_large_image', title: opts.title, description: opts.description, images: [image.url] },
    ...(opts.noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

/* ------------------------------------------------------------------------------------------------
 * Product structured data
 * ---------------------------------------------------------------------------------------------- */

type ProductLike = {
  name: string;
  slug: string;
  tagline: string;
  seo_description?: string;
  availability?: string;
  images: { url: string; alt_text: string }[];
  variants: { id: number; name: string; sku: string; price: string; orientation?: string; format?: { name: string; width_mm: string; height_mm: string } | null }[];
  rating?: { average: number | null; count: number };
};

/**
 * Product (one size) or ProductGroup (several sizes) built only from catalogue data. Offers are only emitted
 * while online ordering is switched on: a price a visitor cannot pay is not an offer. Ratings appear only
 * when approved reviews exist. No GTIN/MPN: these are made-to-order items without manufacturer codes.
 */
export function productJsonLd(p: ProductLike, opts: { brand: string; purchasable: boolean; shippingFlat?: string | null; shippingDays?: [number, number] | null }): Record<string, unknown> {
  const url = absoluteUrl(`/products/${p.slug}`);
  const images = p.images.map((i) => absoluteUrl(i.url));
  // The visible tagline, so the markup matches what the page shows.
  const description = p.tagline || p.seo_description;
  const brand = { '@type': 'Brand', name: opts.brand };
  const availability = p.availability === 'out_of_stock' ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock';
  const shipping =
    opts.shippingFlat != null && opts.shippingDays
      ? {
          '@type': 'OfferShippingDetails',
          shippingRate: { '@type': 'MonetaryAmount', value: Number(opts.shippingFlat), currency: 'INR' },
          shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'IN' },
          deliveryTime: {
            '@type': 'ShippingDeliveryTime',
            transitTime: { '@type': 'QuantitativeValue', minValue: opts.shippingDays[0], maxValue: opts.shippingDays[1], unitCode: 'DAY' },
          },
        }
      : undefined;
  const offer = (v: ProductLike['variants'][number]) =>
    opts.purchasable
      ? {
          offers: {
            '@type': 'Offer',
            url: `${url}?variant=${v.id}`,
            priceCurrency: 'INR',
            price: Number(v.price).toFixed(2),
            availability,
            itemCondition: 'https://schema.org/NewCondition',
            seller: { '@id': absoluteUrl('/#organization') },
            ...(shipping ? { shippingDetails: shipping } : {}),
          },
        }
      : {};
  const rating =
    p.rating && p.rating.count > 0 && p.rating.average ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: p.rating.average, reviewCount: p.rating.count } } : {};
  const size = (v: ProductLike['variants'][number]) => (v.format ? `${v.format.name} (${Number(v.format.width_mm)} × ${Number(v.format.height_mm)} mm)` : v.name);

  if (p.variants.length <= 1) {
    const v = p.variants[0];
    return {
      '@context': 'https://schema.org',
      '@type': 'Product',
      '@id': `${url}#product`,
      name: p.name,
      description,
      url,
      image: images,
      brand,
      ...(v ? { sku: v.sku, size: size(v), ...offer(v) } : {}),
      ...rating,
    };
  }
  return {
    '@context': 'https://schema.org',
    '@type': 'ProductGroup',
    '@id': `${url}#product`,
    name: p.name,
    description,
    url,
    image: images,
    brand,
    productGroupID: p.slug,
    variesBy: ['https://schema.org/size'],
    hasVariant: p.variants.map((v) => ({
      '@type': 'Product',
      name: `${p.name}, ${v.name}`,
      sku: v.sku,
      size: size(v),
      image: images[0],
      ...offer(v),
    })),
    ...rating,
  };
}
