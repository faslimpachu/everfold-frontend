import { Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Breadcrumbs, JsonLd, PageIntro } from '@/features/storefront/components';
import { breadcrumbJsonLd, faqPageJsonLd, pageMetadata } from '@/lib/seo';
import { serverApi } from '@/lib/server-api';

export const revalidate = 300;
export const metadata: Metadata = pageMetadata({
  title: 'Frequently asked questions',
  description: 'Answers about designing a personalised photo calendar, ordering, printing, delivery across India and how we look after your photos.',
  path: '/faqs',
  ogEyebrow: 'Help',
});

interface FAQ {
  id: number;
  question: string;
  answer: string;
  category: string;
}

const anchor = (s: string) => `faq-${s.replace(/\W+/g, '-').toLowerCase()}`;

export default async function FaqsPage() {
  const data = await serverApi<{ results: FAQ[] }>('/cms/faqs/', 300);
  const faqs = data?.results ?? [];
  const groups = Object.entries(faqs.reduce<Record<string, FAQ[]>>((acc, f) => ({ ...acc, [f.category]: [...(acc[f.category] ?? []), f] }), {}));
  return (
    <div className="container pb-16 pt-6 md:pb-24 md:pt-8">
      <Breadcrumbs items={[{ href: '/', label: 'Home' }, { label: 'FAQs' }]} />
      <PageIntro eyebrow="Help" title="Questions, answered" description="Designing, ordering, printing, delivery and privacy. If something isn't covered here, we're a message away." />
      <div className="grid gap-10 border-t border-border pt-10 md:grid-cols-[240px_1fr] md:gap-16 lg:grid-cols-[280px_1fr]">
        <aside className="md:sticky md:top-24 md:self-start">
          {groups.length > 1 && (
            <nav aria-label="FAQ topics" className="no-scrollbar -mx-4 flex gap-6 overflow-x-auto px-4 md:mx-0 md:block md:border-t md:border-border md:px-0">
              {groups.map(([category, items]) => (
                <a key={category} href={`#${anchor(category)}`} className="flex min-h-11 shrink-0 items-center justify-between gap-4 text-sm text-muted-foreground hover:text-foreground md:border-b md:border-border">
                  {category}
                  <span className="hidden text-xs tabular-nums md:inline">{items.length}</span>
                </a>
              ))}
            </nav>
          )}
          <div className="rounded-[10px] mt-8 hidden bg-secondary p-5 md:block">
            <p className="font-display text-xl leading-tight">Still have a question?</p>
            <p className="mt-2 text-sm text-muted-foreground">We reply within one working day.</p>
            <Link href="/contact" className="mt-3 inline-flex min-h-10 items-center text-[13px] font-semibold underline-offset-4 hover:underline">
              Contact us
            </Link>
          </div>
        </aside>
        <div className="min-w-0 space-y-14">
          {groups.map(([category, items]) => (
            <section key={category} id={anchor(category)} className="scroll-mt-24">
              <h2 className="mb-4 text-3xl">{category}</h2>
              <div className="border-b border-border">
                {items.map((f) => (
                  <details key={f.id} className="group border-t border-border">
                    <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-3 text-[15px] font-medium [&::-webkit-details-marker]:hidden">
                      {f.question}
                      <Plus className="size-4 shrink-0 text-muted-foreground transition-transform duration-300 group-open:rotate-45" aria-hidden />
                    </summary>
                    <p className="max-w-2xl whitespace-pre-line pb-6 text-sm leading-relaxed text-foreground/80">{f.answer}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}
          <p className="text-sm text-muted-foreground md:hidden">
            Still have a question? <Link href="/contact" className="underline underline-offset-4">Contact us</Link>. We reply within one working day.
          </p>
        </div>
      </div>
      <JsonLd data={breadcrumbJsonLd([{ name: 'Home', path: '/' }, { name: 'FAQs', path: '/faqs' }])} />
      {faqs.length > 0 && <JsonLd data={faqPageJsonLd(faqs, '/faqs')} />}
    </div>
  );
}
