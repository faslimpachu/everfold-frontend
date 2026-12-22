/** True inside the browsers built into Instagram, Facebook, Messenger and similar apps, where Google blocks sign-in. */
export function isInAppBrowser(userAgent: string): boolean {
  return /Instagram|Barcelona|FBAN|FBAV|FB_IAB|MessengerForiOS|Snapchat|Pinterest\/|LinkedInApp|musical_ly|BytedanceWebview|\bLine\/|; wv\)/.test(userAgent);
}

export interface ExternalBrowser {
  name: 'Safari' | 'Chrome';
  /** A link that asks the phone to open `url` in that browser. Must be followed by a real tap. */
  href: string;
}

/** How to leave an in-app browser on this phone, or null when there is no known way (then only copying the link works). */
export function externalBrowser(userAgent: string, url: string): ExternalBrowser | null {
  if (!/^https:\/\//.test(url)) return null;
  if (/iPhone|iPad|iPod/.test(userAgent)) return { name: 'Safari', href: `x-safari-${url}` };
  if (/Android/.test(userAgent)) {
    const [page = ''] = url.split('#');
    return { name: 'Chrome', href: `intent://${page.slice('https://'.length)}#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;package=com.android.chrome;end` };
  }
  return null;
}
