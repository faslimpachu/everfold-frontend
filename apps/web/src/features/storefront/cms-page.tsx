import { COMMERCE_ENABLED } from "@/lib/features";
import type { Metadata } from "next";
import { excerpt } from "@/lib/text";
import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import {
  Breadcrumbs,
  JsonLd,
  NumberedSteps,
  TextLink,
} from "@/features/storefront/components";
import { breadcrumbJsonLd, pageMetadata } from "@/lib/seo";
import { MADE_TO_ORDER_STEPS } from "@/features/storefront/listing";
import { serverApi } from "@/lib/server-api";
import { cn, formatDay } from "@/lib/utils";
import type { SiteSettings } from "@/types/api";

interface CmsPageData {
  slug: string;
  title: string;
  body: string;
  seo_title: string;
  seo_description: string;
  updated_at: string;
  is_policy?: boolean;
  version?: number;
  effective_date?: string | null;
}

const POLICIES = [
  { slug: "terms", label: "Terms and conditions" },
  { slug: "privacy-policy", label: "Privacy policy" },
  { slug: "shipping-policy", label: "Shipping policy" },
  { slug: "refund-policy", label: "Cancellation & refunds" },
  { slug: "cookie-policy", label: "Cookie policy" },
  { slug: "photo-guidelines", label: "Photo guidelines" },
  { slug: "grievance-redressal", label: "Grievance redressal" },
];

export async function cmsMetadata(slug: string): Promise<Metadata> {
  const page = await serverApi<CmsPageData>(`/cms/pages/${slug}/`, 300);
  const title = page?.seo_title || page?.title || "Page";
  const description = page?.seo_description || (page?.body ? excerpt(page.body) : "") || `${title} at Everfold.`;
  // Full Open Graph + Twitter card for the page itself (otherwise shares show the homepage card and URL)
  return pageMetadata({ title, description, path: `/${slug}`, ogEyebrow: "Everfold", type: "article" });
}


const label = "font-sans text-[13px] font-medium text-muted-foreground";

/**
 * One template, three compositions chosen by slug:
 *  - policy pages: sticky index of all policies beside a reading column;
 *  - contact: page copy + contact details beside the form (passed as children);
 *  - everything else (about…): story layout with a lead paragraph and the made-to-order strip.
 */
export async function CmsPage({
  slug,
  children,
}: {
  slug: string;
  children?: React.ReactNode;
}) {
  const [page, site] = await Promise.all([
    serverApi<CmsPageData>(`/cms/pages/${slug}/`, 300),
    slug === "contact"
      ? serverApi<SiteSettings>("/site/", 300)
      : Promise.resolve(null),
  ]);
  if (!page) notFound();
  const isPolicy = POLICIES.some((p) => p.slug === slug);

  if (isPolicy) {
    // only link policies that are published (drafts stay out of the index until approved)
    const published = new Set(
      ((await serverApi<{ slug: string }[]>("/cms/pages/", 300)) ?? []).map(
        (p) => p.slug,
      ),
    );
    const policies = POLICIES.filter(
      (p) => p.slug === slug || published.has(p.slug),
    );
    return (
      <div className="container pb-16 pt-6 md:pb-24 md:pt-8">
        <Breadcrumbs
          items={[{ href: "/", label: "Home" }, { label: page.title }]}
        />
        <JsonLd
          data={breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: page.title, path: `/${slug}` },
          ])}
        />
        <div className="mt-8 grid gap-10 md:grid-cols-[240px_1fr] md:gap-16 lg:grid-cols-[280px_1fr]">
          <aside className="md:sticky md:top-24 md:self-start">
            <p className={label}>Policies</p>
            <nav aria-label="Policies" className="mt-3 border-t border-border">
              {policies.map((p) => (
                <Link
                  key={p.slug}
                  href={`/${p.slug}`}
                  aria-current={p.slug === slug ? "page" : undefined}
                  className={cn(
                    "flex min-h-12 items-center border-b border-border text-sm transition-colors",
                    p.slug === slug
                      ? "font-semibold text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {p.label}
                </Link>
              ))}
            </nav>
            <p className="mt-4 text-xs text-muted-foreground">
              Questions?{" "}
              <Link href="/contact" className="underline underline-offset-4">
                Contact us
              </Link>
              .
            </p>
          </aside>
          <div className="min-w-0 max-w-2xl">
            <h1 className="display-lg">{page.title}</h1>
            <p className="mt-3 text-xs text-muted-foreground">
              {page.version ? `Version ${page.version} · ` : ""}
              {page.effective_date
                ? `Effective ${formatDay(page.effective_date)} · `
                : ""}
              Last updated {formatDay(page.updated_at)}
            </p>
            <article className="prose-cms mt-10 border-t border-border pt-8">
              <ReactMarkdown>{page.body}</ReactMarkdown>
            </article>
          </div>
        </div>
      </div>
    );
  }

  if (slug === "contact") {
    const details = [
      site?.support_email && {
        k: "Email",
        v: site.support_email,
        href: `mailto:${site.support_email}`,
      },
      site?.support_phone && {
        k: "Phone",
        v: site.support_phone,
        href: `tel:${site.support_phone.replace(/\s+/g, "")}`,
      },
      site?.whatsapp_number && {
        k: "WhatsApp",
        v: site.whatsapp_number,
        href: `https://wa.me/${site.whatsapp_number.replace(/\D/g, "")}`,
      },
      site?.business_address && { k: "Address", v: site.business_address },
    ].filter(Boolean) as { k: string; v: string; href?: string }[];
    return (
      <div className="container pb-16 pt-6 md:pb-24 md:pt-8">
        <Breadcrumbs
          items={[{ href: "/", label: "Home" }, { label: page.title }]}
        />
        <JsonLd
          data={breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: page.title, path: `/${slug}` },
          ])}
        />
        <div className="mt-8 grid gap-12 md:grid-cols-[1fr_1.1fr] md:gap-16">
          <div className="space-y-8">
            <h1 className="display-xl">{page.title}</h1>
            <div className="prose-cms max-w-md text-[17px]">
              <ReactMarkdown>{page.body}</ReactMarkdown>
            </div>
            {details.length > 0 && (
              <dl className="border-t border-border">
                {details.map((d) => (
                  <div
                    key={d.k}
                    className="grid grid-cols-[110px_1fr] gap-4 border-b border-border py-4 text-sm"
                  >
                    <dt className={label}>{d.k}</dt>
                    <dd className="whitespace-pre-line">
                      {d.href ? (
                        <a
                          href={d.href}
                          className="underline-offset-4 hover:underline"
                          {...(d.href.startsWith("http")
                            ? { target: "_blank", rel: "noopener noreferrer" }
                            : {})}
                        >
                          {d.v}
                        </a>
                      ) : (
                        d.v
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {COMMERCE_ENABLED && <p className="text-sm text-muted-foreground">
              Asking about an order?{" "}
              <Link href="/track" className="underline underline-offset-4">
                Track it here
              </Link>{" "}
              or include your order ID in your message.
            </p>}
          </div>
          <div>{children}</div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="container pt-6 md:pt-8">
        <Breadcrumbs
          items={[{ href: "/", label: "Home" }, { label: page.title }]}
        />
        <JsonLd
          data={breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: page.title, path: `/${slug}` },
          ])}
        />
        <div className="mt-8 grid gap-10 md:grid-cols-[1fr_1.2fr] md:gap-16">
          <h1 className="display-xl text-balance">{page.title}</h1>
          <article className="prose-cms prose-lead max-w-xl md:pt-4">
            <ReactMarkdown>{page.body}</ReactMarkdown>
          </article>
        </div>
        {children}
      </div>
      {slug !== "how-it-works" && (
        <section
          className="mx-2 mt-20 rounded-[14px] bg-secondary py-14 md:mx-3 md:mt-28 md:py-20"
          aria-label="How we make your calendar"
        >
          <div className="container">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <p className="eyebrow">How we work</p>
              <TextLink href="/products">See the calendars</TextLink>
            </div>
            <div className="[&_li]:bg-background">
              <NumberedSteps steps={MADE_TO_ORDER_STEPS} />
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
