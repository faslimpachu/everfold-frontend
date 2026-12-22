import { describe, expect, it } from 'vitest';
import { externalBrowser, isInAppBrowser } from './in-app-browser';

describe('isInAppBrowser', () => {
  it.each([
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0.0.0 (iPhone17,1)',
    'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0 Mobile Safari/537.36',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 [FBAN/FBIOS;FBAV/480.0]',
  ])('detects %s', (ua) => expect(isInAppBrowser(ua)).toBe(true));

  it.each([
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
  ])('leaves real browsers alone: %s', (ua) => expect(isInAppBrowser(ua)).toBe(false));
});

describe('externalBrowser', () => {
  const url = 'https://www.everfolds.shop/templates?utm_source=ig&fbclid=abc';
  it.each([
    ['iPhone; Instagram 459', 'instagram'],
    ['iPhone; Barcelona 400', 'barcelona'],
  ])('uses the app\'s own link on iPhone and keeps the whole address, so ad clicks are still counted: %s', (ua, scheme) => {
    const b = externalBrowser(ua, url);
    expect(b?.href).toMatch(new RegExp(`^${scheme}://extbrowser/\\?url=`));
    expect(new URL(b?.href ?? '').searchParams.get('url')).toBe(url);
  });
  it('opens Safari from Facebook on iPhone', () => expect(externalBrowser('iPhone [FBAN/FBIOS]', url)).toEqual({ name: 'Safari', href: `x-safari-${url}` }));
  it('opens Chrome on Android', () => {
    const b = externalBrowser('Linux; Android 14; Instagram 459', `${url}#top`);
    expect(b?.name).toBe('Chrome');
    expect(b?.href).toMatch(/^intent:\/\/www\.everfolds\.shop\/templates\?utm_source=ig&fbclid=abc#Intent;scheme=https;.*package=com\.android\.chrome;end$/);
  });
  it('offers nothing on other devices or for other kinds of address', () => {
    expect(externalBrowser('Windows NT 10.0', url)).toBeNull();
    expect(externalBrowser('iPhone', 'javascript:alert(1)')).toBeNull();
  });
});
