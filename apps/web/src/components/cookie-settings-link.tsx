'use client';

import { resetConsent, TRACKING_ENABLED } from '@/lib/analytics';

/** Opens the cookie banner again, so a visitor can change their choice at any time. */
export function CookieSettingsLink({ className }: { className?: string }) {
  if (!TRACKING_ENABLED) return null;
  return (
    <button type="button" onClick={resetConsent} className={className}>
      Cookie settings
    </button>
  );
}
