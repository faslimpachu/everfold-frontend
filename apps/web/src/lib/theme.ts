import type { CSSProperties } from 'react';
import type { SiteSettings } from '@/types/api';
import { hexToChannels } from './utils';

/** Map admin-managed brand colours onto the design-system CSS variables. */
export function brandStyle(site: Pick<SiteSettings, 'primary_color' | 'accent_color' | 'background_color'> | null): CSSProperties {
  if (!site) return {};
  const vars: Record<string, string> = {};
  const p = hexToChannels(site.primary_color);
  const a = hexToChannels(site.accent_color);
  const b = hexToChannels(site.background_color);
  if (p) vars['--primary'] = p;
  if (a) vars['--accent'] = a;
  if (b) vars['--background'] = b;
  return vars as CSSProperties;
}
