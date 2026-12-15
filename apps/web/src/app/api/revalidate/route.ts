import { timingSafeEqual } from 'node:crypto';
import { revalidateTag } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';
import { CONTENT_TAG } from '@/lib/server-api';

/**
 * Called by the Django API (apps/cms/tasks.py) whenever catalogue / CMS / template / site data
 * changes, so cached storefront pages refresh on the next view.
 * Auth: shared secret in the `x-revalidate-secret` header (REVALIDATE_SECRET on this app ==
 * STOREFRONT_REVALIDATE_SECRET on the API). Only known tags can be revalidated.
 */
export const dynamic = 'force-dynamic';

const ALLOWED_TAGS = new Set([CONTENT_TAG]);

function configuredSecret(): string | null {
  const secret = process.env.REVALIDATE_SECRET;
  if (secret) return secret;
  return process.env.NODE_ENV === 'production' ? null : 'dev-revalidate-secret';
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export async function POST(req: NextRequest) {
  const secret = configuredSecret();
  if (!secret) return NextResponse.json({ error: 'Revalidation is not configured' }, { status: 503 });
  if (!safeEqual(req.headers.get('x-revalidate-secret') ?? '', secret)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  let tags: string[] = [CONTENT_TAG];
  try {
    const body = (await req.json()) as { tags?: unknown };
    if (Array.isArray(body.tags)) tags = body.tags.filter((t): t is string => typeof t === 'string');
  } catch {
    /* empty body → default tag */
  }
  const applied = tags.filter((t) => ALLOWED_TAGS.has(t));
  for (const tag of applied) revalidateTag(tag);
  return NextResponse.json({ revalidated: applied, at: new Date().toISOString() });
}
