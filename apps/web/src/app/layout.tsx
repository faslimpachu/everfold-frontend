import type { Metadata, Viewport } from 'next';
import { fontFaceCss } from '@cal/design-core';
import { Suspense } from 'react';
import { Analytics } from '@/components/analytics';
import { ExternalBrowserPrompt } from '@/components/external-browser';
import { NavigationProgress } from '@/components/navigation-progress';
import { Providers } from '@/components/providers';
import { brandStyle } from '@/lib/theme';
import { ogImageUrl } from '@/lib/seo';
import { SITE_URL, serverApi } from '@/lib/server-api';
import type { SiteSettings } from '@/types/api';
import './globals.css';

/**
 * UI typeface: Inter (variable, OFL), self-hosted from public/fonts/ui as 'Everfold UI' (see globals.css).
 * One family for text, headings and controls; `--font-display` aliases it so older classes keep working.
 * Print/design fonts are separate and come from the design-core manifest.
 */
// The UI font is declared in globals.css as 'Everfold UI' (Inter variable, latin + latin-ext, with opsz) rather
// than through next/font, whose family name is 'Inter'. That name collided with the design engine's own
// 'Inter' @font-face (the static TTF the renderer is measured against), so every page downloaded the 163 kB
// TTF and drew its body text with it. Separate names keep designs exact and pages light.

export async function generateMetadata(): Promise<Metadata> {
  const site = await serverApi<SiteSettings>('/site/', 300);
  const brand = site?.brand_name || 'Everfold';
  const description =
    site?.seo_description || 'Create a personalised photo calendar online with your favourite pictures, birthdays and anniversaries. Personalised desk calendars for families, couples, individuals and companies, printed and delivered across India.';
  const isProd = process.env.NEXT_PUBLIC_ENVIRONMENT === 'production';
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: site?.seo_title || `Personalised Photo Calendars Online | ${brand}`, template: `%s | ${brand}` },
    description,
    applicationName: brand,
    openGraph: {
      type: 'website',
      siteName: brand,
      locale: 'en_IN',
      images: site?.og_image_url ? [{ url: site.og_image_url, width: 1200, height: 630, alt: brand }] : [{ url: ogImageUrl('Personalised desk calendars for 2027'), width: 1200, height: 630, alt: brand }],
    },
    twitter: { card: 'summary_large_image' },
    icons: site?.favicon_url ? [{ url: site.favicon_url }] : undefined,
    // Staging/preview builds must never be indexed; production follows robots.txt + per-page rules.
    robots: isProd ? undefined : { index: false, follow: false },
    // Search Console token from Settings; Bing Webmaster Tools token from the environment (no admin field yet).
    verification: {
      ...(site?.google_site_verification ? { google: site.google_site_verification } : {}),
      ...(process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION ? { other: { 'msvalidate.01': process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION } } : {}),
    },
    formatDetection: { telephone: false, email: false, address: false },
  };
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#FFFFFF' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const site = await serverApi<SiteSettings>('/site/', 300);
  return (
    <html lang="en-IN" style={brandStyle(site)}>
      <head>
        <link rel="preload" href="/fonts/ui/inter-ui-latin.32b04a22.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <style dangerouslySetInnerHTML={{ __html: fontFaceCss('/fonts') }} />
      </head>
      <body>
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        <Providers>{children}</Providers>
        <Suspense fallback={null}>
          <Analytics />
        </Suspense>
        <ExternalBrowserPrompt />
      </body>
    </html>
  );
}
