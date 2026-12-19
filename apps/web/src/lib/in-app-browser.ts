/** True inside the browsers built into Instagram, Facebook, Messenger and similar apps, where Google blocks sign-in. */
export function isInAppBrowser(userAgent: string): boolean {
  return /Instagram|FBAN|FBAV|FB_IAB|MessengerForiOS|Snapchat|Pinterest\/|LinkedInApp|\bLine\/|; wv\)/.test(userAgent);
}
