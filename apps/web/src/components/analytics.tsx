'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Script from 'next/script';
import { useEffect, useState } from 'react';
import { CONSENT_KEY, GA4_ID, track, type AnalyticsItem } from '@/lib/analytics';

/** Back-office and designer tools are never measured. */
const EXCLUDED = /^\/(admin|design-studio|staff)(\/|$)/;

/**
 * GA4 with consent first: gtag.js is not even downloaded until the visitor chooses "Allow". Advertising storage
 * and personalisation stay denied, and Google signals are switched off.
 * Renders nothing at all when NEXT_PUBLIC_GA4_ID is not configured.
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
  }, []);

  if (!GA4_ID || EXCLUDED.test(pathname)) return null;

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
      {consent === 'granted' && (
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
        <div role="dialog" aria-label="Analytics cookies" className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-xl rounded-[18px] bg-foreground p-5 text-[14px] text-white shadow-xl md:p-6 print:hidden">
          <p className="leading-relaxed text-white/85">
            We would like to use analytics cookies to understand which pages help people find the right calendar. No advertising, and nothing you upload is ever shared.{' '}
            <Link href="/cookie-policy" className="underline underline-offset-4">
              Cookie policy
            </Link>
          </p>
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={() => choose('granted')} className="min-h-10 rounded-full bg-white px-5 font-medium text-foreground hover:bg-white/90">
              Allow analytics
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
