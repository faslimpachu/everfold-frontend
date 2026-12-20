import { Suspense } from 'react';
import { LoginPanel } from '@/features/account/login-panel';
import { DeskFlipbook } from '@/features/storefront/desk-mockup';
import { serverApi } from '@/lib/server-api';
import { templateSummary } from '@/lib/utils';
import type { TemplateSummary } from '@/types/api';

/** The two signature designs from the homepage. Either may be missing: the scene then shows what there is. */
const LANDSCAPE = 'everfold-golden-hours-a5-landscape';
const PORTRAIT = 'everfold-twelve-months-of-us-a5-portrait';

async function design(slug: string) {
  const full = await serverApi<TemplateSummary>(`/templates/${slug}/`, 300);
  return full ? templateSummary(full) : null;
}

export default async function LoginPage() {
  const [landscape, portrait] = await Promise.all([design(LANDSCAPE), design(PORTRAIT)]);
  return (
    <div className="px-2 py-4 md:px-3 md:py-6">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-2 md:gap-3 lg:min-h-[720px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <section className="flex items-center px-4 py-8 sm:px-8 md:py-12 lg:px-12">
          <Suspense fallback={<div className="min-h-[560px]" />}>
            <LoginPanel />
          </Suspense>
        </section>

        {/* Decorative: the product itself, turning its pages on a desk. */}
        <div
          aria-hidden
          data-testid="login-stage"
          className="grain relative flex min-h-[380px] flex-col overflow-hidden rounded-[24px] bg-[radial-gradient(120%_90%_at_70%_15%,#ffffff_0%,#f6efe2_50%,#f0dfbd_100%)] ring-1 ring-black/[0.06] sm:min-h-[520px] md:rounded-[32px]"
        >
          <div className="relative z-20 p-6 sm:p-9 lg:p-12">
            <p className="text-[clamp(1.6rem,3vw,2.75rem)] font-medium leading-[1.05] tracking-[-0.04em]">Your year,<br />on your desk.</p>
          </div>
          <div className="absolute inset-x-0 bottom-0 h-[30%] bg-gradient-to-b from-[#e4d6bc] to-[#d5c29f]" />
          <div className="relative mt-auto flex items-end justify-center gap-[7%] px-[6%] pb-[12%] pt-6 sm:pt-14">
            {landscape && (
              <div className="relative w-[57%]">
                <span className="bubble absolute -top-12 left-[4%] z-20 hidden -rotate-3 bg-white text-foreground sm:inline-flex">
                  <span className="mr-1.5 inline-block size-1.5 rounded-full bg-accent" />
                  Mum&rsquo;s birthday · 12 Mar
                </span>
                <DeskFlipbook template={landscape} indicator={false} className="w-full" priority sizes="(min-width: 1024px) 30vw, 56vw" />
              </div>
            )}
            {portrait && (
              <div className="relative w-[30%]">
                <span className="bubble absolute -top-12 right-0 z-20 hidden rotate-3 whitespace-nowrap bg-foreground text-white sm:inline-flex">Our anniversary · 14 Feb</span>
                <DeskFlipbook template={portrait} indicator={false} delay={1350} stand="wood" className="w-full" sizes="(min-width: 1024px) 16vw, 30vw" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
