"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Menu, ShoppingBag, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { EverfoldWordmark } from "@/components/brand/everfold-logo";
import { Button } from "@/components/ui/button";
import { SideSheet } from "@/components/ui/overlays";
import { useCart, useMe } from "@/hooks/use-session";
import { COMMERCE_ENABLED } from "@/lib/features";
import {
  headerCta,
  headerNavigation,
  isActive,
  isExternal,
} from "@/lib/navigation";
import { cn } from "@/lib/utils";
import type { SiteSettings } from "@/types/api";

export function BrandMark({
  site,
  className,
  inverted = false,
}: {
  site: SiteSettings | null;
  className?: string;
  inverted?: boolean;
}) {
  const name = site?.brand_name || "Everfold";
  // An uploaded logo always wins; otherwise the official Everfold wordmark, unless the brand was renamed.
  const isEverfold = name.trim().toLowerCase() === "everfold";
  return (
    <Link
      href="/"
      className={cn("flex min-h-11 items-center gap-2.5", className)}
      aria-label={`${name} home`}
    >
      {site?.logo_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={site.logo_url} alt={name} className="h-8 w-auto" />
      ) : isEverfold ? (
        <EverfoldWordmark inverted={inverted} className="h-[24px] w-auto" />
      ) : (
        <span className="text-[1.05rem] font-semibold uppercase tracking-[0.16em]">
          {name}
        </span>
      )}
    </Link>
  );
}

const EASE = [0.22, 1, 0.36, 1] as const;

export function SiteHeader({ site }: { site: SiteSettings | null }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const { data: cart } = useCart();
  const { data: me } = useMe();
  const count = cart?.quote.item_count ?? 0;
  const announcement = site?.announcements?.[0]?.title || site?.announcement;
  const nav = headerNavigation(site);
  const cta = headerCta(site);
  const iconBtn =
    "relative grid size-10 place-items-center rounded-full text-foreground/75 transition-colors hover:bg-secondary hover:text-foreground";

  return (
    <>
      {/* The announcement scrolls away; only the 68/76px bar stays pinned (sticky sub-bars align to it). */}
      {announcement && (
        <div className="bg-ink px-4 py-2.5 text-center text-[12.5px] tracking-[-0.005em] text-white/75">
          <span className="mr-2 inline-block size-1.5 rounded-full bg-accent align-middle" aria-hidden />
          {announcement}
        </div>
      )}
      <header className="sticky top-0 z-40 print:hidden bg-background/90 backdrop-blur-lg supports-[backdrop-filter]:bg-background/80">
        <div className="container flex h-16 items-center gap-2 md:h-[76px]">
          <button
            type="button"
            className={cn(iconBtn, "-ml-2 lg:hidden")}
            aria-label="Open menu"
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <Menu className="size-5" />
          </button>
          <BrandMark site={site} className="lg:min-w-[180px]" />
          <nav
            className="hidden flex-1 items-center justify-center gap-1 lg:flex"
            aria-label="Main"
          >
            {nav.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={`${item.href}-${item.label}`}
                  href={item.href}
                  {...(isExternal(item.href)
                    ? { target: "_blank", rel: "noopener noreferrer" }
                    : {})}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative isolate rounded-full px-3 py-1.5 text-[14px] transition-colors xl:px-4",
                    active
                      ? "text-foreground"
                      : "text-foreground/60 hover:text-foreground",
                  )}
                >
                  {item.label}
                  {active && (
                    <motion.span
                      layoutId="nav-active"
                      className="absolute inset-0 -z-10 rounded-full border border-foreground/20"
                      transition={
                        reduce
                          ? { duration: 0 }
                          : { duration: 0.35, ease: EASE }
                      }
                    />
                  )}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center justify-end gap-1 lg:ml-0 lg:min-w-[180px]">
            {COMMERCE_ENABLED && (<>
            <Link
              href={me ? "/account" : "/login"}
              className={cn(iconBtn, "hidden sm:grid")}
              aria-label={me ? "My account" : "Log in"}
            >
              <UserRound className="size-[19px]" strokeWidth={1.5} />
            </Link>
            <Link
              href="/cart"
              className={iconBtn}
              aria-label={`Shopping bag, ${count} ${count === 1 ? "item" : "items"}`}
            >
              <ShoppingBag className="size-[19px]" strokeWidth={1.5} />
              {count > 0 && (
                <span className="absolute -right-0.5 -top-0.5 grid min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[10px] font-semibold leading-[18px] text-white ring-2 ring-background">
                  {count}
                </span>
              )}
            </Link>
            </>)}
            <Button asChild size="sm" className="group ml-1.5 h-10 gap-2.5 pl-4 pr-1 sm:ml-2">
              <Link href={cta.href}>
                <span className="hidden xl:inline">{cta.label}</span>
                <span className="xl:hidden">Create</span>
                <span className="grid size-8 place-items-center rounded-full bg-accent text-foreground transition-transform duration-300 group-hover:rotate-45">
                  <ArrowUpRight />
                </span>
              </Link>
            </Button>
          </div>
        </div>
        <SideSheet
          open={open}
          onOpenChange={setOpen}
          title={site?.brand_name || "Menu"}
        >
          <nav className="flex flex-col" aria-label="Mobile">
            {nav.map((item) => (
              <Link
                key={`${item.href}-${item.label}`}
                href={item.href}
                onClick={() => setOpen(false)}
                aria-current={
                  isActive(pathname, item.href) ? "page" : undefined
                }
                className={cn(
                  "flex min-h-14 items-center justify-between border-b border-border px-3 text-[22px] tracking-[-0.03em] transition-colors",
                  isActive(pathname, item.href)
                    ? "text-foreground"
                    : "text-foreground/55 hover:text-foreground",
                )}
              >
                {item.label}
                {isActive(pathname, item.href) && (
                  <span className="size-1.5 rounded-full bg-accent" aria-hidden />
                )}
              </Link>
            ))}
            <div className="mt-6 grid gap-0.5 px-3 text-[15px] text-muted-foreground">
              {COMMERCE_ENABLED && (<>
              <Link
                href={me ? "/account" : "/login"}
                onClick={() => setOpen(false)}
                className="flex min-h-11 items-center hover:text-foreground"
              >
                {me ? "My account" : "Log in"}
              </Link>
              <Link
                href="/track"
                onClick={() => setOpen(false)}
                className="flex min-h-11 items-center hover:text-foreground"
              >
                Track your order
              </Link>
              </>)}
              <Link
                href="/faqs"
                onClick={() => setOpen(false)}
                className="flex min-h-11 items-center hover:text-foreground"
              >
                FAQs
              </Link>
            </div>
            <Button asChild size="lg" className="mx-3 mt-6">
              <Link href={cta.href} onClick={() => setOpen(false)}>
                {cta.label} <ArrowRight />
              </Link>
            </Button>
          </nav>
        </SideSheet>
      </header>
    </>
  );
}
