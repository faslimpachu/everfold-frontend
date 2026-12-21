'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';
import { CONSENT_EVENT, CONSENT_KEY, GA4_ID, META_PIXEL_ID, TRACKING_ENABLED, track, type AnalyticsItem } from '@/lib/analytics';

/** Back-office and designer tools are never measured. */
const EXCLUDED = /^\/(admin|design-studio|staff)(\/|$)/;

/**
 * Consent first: neither gtag.js (GA4) nor the Meta Pixel is downloaded until the visitor chooses "Allow".
 * GA4 keeps advertising storage and personalisation denied and Google signals off. The Pixel runs without
 * advanced matching. Renders nothing at all when no tool is configured.
 */
export function Analytics() {
  const pathname = usePathname();
  const [consent, setConsent] = useState<'granted' | 'denied' | null | 'unknown'>('unknown');

  useEffect(() => {
    try {
      const v = localStorage.getItem(CONSENT_KEY);
      setConsent(v === 'granted' || v === 'denied' ? v : null);
    } catch {
      setConsent('denied');
    }
    const ask = () => setConsent(null);
    window.addEventListener(CONSENT_EVENT, ask);
    return () => window.removeEventListener(CONSENT_EVENT, ask);
  }, []);

  // The Pixel counts the first page itself; later in-app navigations are counted here.
  const lastPage = useRef<string | null>(null);
  useEffect(() => {
    if (consent !== 'granted' || !META_PIXEL_ID || EXCLUDED.test(pathname)) return;
    if (lastPage.current !== null && lastPage.current !== pathname) window.fbq?.('track', 'PageView');
    lastPage.current = pathname;
  }, [consent, pathname]);

  if (!TRACKING_ENABLED || EXCLUDED.test(pathname)) return null;

  const choose = (value: 'granted' | 'denied') => {
    try {
      localStorage.setItem(CONSENT_KEY, value);
    } catch {
      /* the choice lasts for this visit */
    }
    setConsent(value);
  };

  return (
    <>
      {consent === 'granted' && META_PIXEL_ID && (
        <Script id="meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;
s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init',${JSON.stringify(META_PIXEL_ID)});fbq('track','PageView');`}
        </Script>
      )}
      {consent === 'granted' && GA4_ID && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA4_ID)}`} strategy="afterInteractive" />
          <Script id="ga4-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;
gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'});
gtag('js',new Date());
gtag('config',${JSON.stringify(GA4_ID)},{allow_google_signals:false,allow_ad_personalization_signals:false});`}
          </Script>
        </>
      )}
      {consent === null && (
        <div role="dialog" aria-label="Cookie choice" className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-xl rounded-[18px] bg-foreground p-5 text-[14px] text-white shadow-xl md:p-6 print:hidden">
          <p className="leading-relaxed text-white/85">
            {META_PIXEL_ID
              ? 'May we use cookies from Meta (Facebook and Instagram) to see how our ads perform and show our calendars to people who may like them? Your photos and designs are never shared.'
              : 'We would like to use analytics cookies to understand which pages help people find the right calendar. No advertising, and nothing you upload is ever shared.'}{' '}
            <Link href="/cookie-policy" className="underline underline-offset-4">
              Cookie policy
            </Link>
          </p>
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={() => choose('granted')} className="min-h-10 rounded-full bg-white px-5 font-medium text-foreground hover:bg-white/90">
              Allow
            </button>
            <button type="button" onClick={() => choose('denied')} className="min-h-10 rounded-full border border-white/30 px-5 hover:border-white/60">
              No thanks
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/** Fires one event when mounted (once per page view), e.g. view_item on a product page. */
export function TrackEvent({ event, params }: { event: string; params: { currency?: string; value?: number; item_list_id?: string; item_list_name?: string; items: AnalyticsItem[] } }) {
  const key = JSON.stringify(params);
  useEffect(() => {
    // Deferred so a strict-mode remount (cleanup + re-run) still sends exactly one event.
    const t = window.setTimeout(() => track(event, JSON.parse(key)), 300);
    return () => window.clearTimeout(t);
  }, [event, key]);
  return null;
}
