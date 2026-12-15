import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';

/**
 * Branded 1200 × 630 share image for pages without a photograph of their own (calendar resources, guides).
 * Text only, drawn in the ink & ember palette with the spaced EVERFOLD wordmark; no user data is ever rendered.
 * Titles are length-limited and cached at the edge for a day.
 */
export const runtime = 'edge';

const INK = '#0C0C0C';
const EMBER = '#FC3B00';
const STONE = '#F3F2F0';

export function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const title = (q.get('title') || 'Personalised desk calendars').slice(0, 90);
  const eyebrow = (q.get('eyebrow') || 'Life, beautifully unfolded.').slice(0, 60);
  const res = new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: STONE, padding: 64 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontSize: 30, letterSpacing: 14, color: INK, fontWeight: 600 }}>EVERFOLD</div>
          <div style={{ display: 'flex', gap: 10 }}>
            <div style={{ width: 22, height: 22, borderRadius: 11, background: INK }} />
            <div style={{ width: 22, height: 22, borderRadius: 11, background: EMBER }} />
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ fontSize: 28, color: EMBER, fontWeight: 500 }}>{eyebrow}</div>
          <div style={{ fontSize: title.length > 48 ? 60 : 76, lineHeight: 1.05, color: INK, fontWeight: 600, letterSpacing: -2, maxWidth: 1000 }}>{title}</div>
        </div>
        <div style={{ display: 'flex', fontSize: 24, color: '#55524C' }}>Personalised calendars, printed and delivered across India</div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
  res.headers.set('Cache-Control', 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800');
  return res;
}
