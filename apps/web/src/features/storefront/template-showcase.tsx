"use client";

import {
  DEFAULT_HOLIDAY_OPTIONS,
  type DesignDocument,
  type PersonalEvent,
} from "@cal/design-core/document-types";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { HolidayCalendar } from "@/features/calendar-editor/holidays";
import { LazyPagePreview } from "@/features/calendar-editor/render/lazy-preview";
import { sampleImagesForTemplate } from "@/features/calendar-editor/render/samples";
import { api } from "@/lib/api";
import { cn, formatINR } from "@/lib/utils";
import type { TemplatePage } from "@/types/api";

const MONTHS = [
  "Cover",
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** Example personal dates, so the preview shows how names and markers look in this design. */
function sampleEvents(year: number, color: string): PersonalEvent[] {
  const ev = (
    id: string,
    title: string,
    md: string,
    kind: PersonalEvent["kind"],
  ): PersonalEvent => ({
    id,
    title,
    date: `${year}-${md}`,
    description: "",
    kind,
    color,
    marker: "soft",
    recurring: true,
  });
  return [
    ev("s1", "Amma's Birthday", "03-14", "birthday"),
    ev("s2", "Wedding Anniversary", "01-20", "anniversary"),
    ev("s3", "Appa's Birthday", "06-09", "birthday"),
    ev("s4", "Family Trip", "05-08", "family"),
    ev("s5", "Ammu's Birthday", "08-15", "birthday"),
    ev("s6", "Housewarming", "11-21", "family"),
  ];
}

function useSampleDoc(
  doc: DesignDocument,
  opts: { dates: boolean; india: boolean; kerala: boolean },
) {
  const year = doc.calendar.year;
  const holidays = useQuery({
    queryKey: ["holiday-calendar", year, opts.india, opts.kerala, false],
    queryFn: () =>
      api<HolidayCalendar>(
        `/calendars/holidays/?year=${year}&india=${opts.india ? 1 : 0}&kerala=${opts.kerala ? 1 : 0}&restricted=0`,
      ),
    staleTime: 10 * 60_000,
  });
  const sample = useMemo<DesignDocument>(
    () => ({
      ...doc,
      events: opts.dates ? sampleEvents(year, "#182B3A") : [],
      calendar: {
        ...doc.calendar,
        holidaySetId: null,
        holidays: {
          ...DEFAULT_HOLIDAY_OPTIONS,
          india: opts.india,
          kerala: opts.kerala,
        },
      },
    }),
    [doc, year, opts.dates, opts.india, opts.kerala],
  );
  return { sample, marks: holidays.data?.holidays ?? [] };
}

function Toggle({
  label,
  checked,
  onChange,
  dot,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  dot?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        "inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-[13.5px] transition-colors",
        checked
          ? "border-foreground bg-foreground text-white"
          : "border-foreground/15 text-foreground/70 hover:border-foreground/40",
      )}
    >
      {dot && (
        <span
          className="size-2.5 rounded-full ring-1 ring-white/40"
          style={{ backgroundColor: dot }}
          aria-hidden
        />
      )}
      {label}
    </button>
  );
}

/**
 * Month-by-month preview of the real template with example dates and the government holidays, plus a close-up of the
 * date grid: the same renderer the editor and the print PDF use.
 */
export function TemplateMonthViewer({ template }: { template: TemplatePage }) {
  const doc = template.document;
  const samples = sampleImagesForTemplate(template);
  const [page, setPage] = useState(1);
  const [opts, setOpts] = useState({ dates: true, india: true, kerala: false });
  const { sample, marks } = useSampleDoc(doc, opts);
  const aspect = doc.page.heightMm / doc.page.widthMm;
  const pageCount = Math.min(doc.pages.length, MONTHS.length);
  const current = doc.pages[page];
  const grid = current?.elements.find((e) => e.type === "calendarGrid");

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-12">
      <div className="min-w-0">
        <div className="overflow-hidden rounded-[24px] bg-secondary p-[5%]">
          <div className="w-full overflow-hidden bg-white shadow-[0_30px_60px_-30px_rgb(12_12_12/0.45)]">
            <LazyPagePreview
              key={`${page}-${opts.dates}-${opts.india}-${opts.kerala}-${marks.length}`}
              doc={sample}
              pageIndex={page}
              aspect={aspect}
              sampleFor={samples}
              holidays={marks}
            />
          </div>
        </div>
        <div
          role="tablist"
          aria-label="Choose a month"
          className="no-scrollbar mt-4 flex gap-1.5 overflow-x-auto pb-1"
        >
          {MONTHS.slice(0, pageCount).map((m, i) => (
            <button
              key={m}
              role="tab"
              type="button"
              aria-selected={page === i}
              onClick={() => setPage(i)}
              className={cn(
                "h-9 shrink-0 rounded-full px-3.5 text-[13px] transition-colors",
                page === i
                  ? "bg-foreground text-white"
                  : "text-foreground/65 hover:bg-secondary",
              )}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="min-w-0 space-y-6">
        <div>
          <p className="eyebrow">Preview with your dates</p>
          <h3 className="mt-4 text-[1.6rem] font-medium leading-tight tracking-[-0.03em]">
            See names and holidays exactly as they print
          </h3>
          <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
            Example birthdays and anniversaries keep their names under the date.
            Government holidays get their own colour, and a shared day shows
            both.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Toggle
            label="Example dates"
            checked={opts.dates}
            onChange={(v) => setOpts((o) => ({ ...o, dates: v }))}
            dot="#E0E3E5"
          />
          <Toggle
            label="Indian holidays"
            checked={opts.india}
            onChange={(v) => setOpts((o) => ({ ...o, india: v }))}
            dot="#FCE9E8"
          />
          <Toggle
            label="Kerala holidays"
            checked={opts.kerala}
            onChange={(v) => setOpts((o) => ({ ...o, kerala: v }))}
            dot="#F0EDE4"
          />
        </div>
        {grid && page > 0 && (
          <div>
            <p className="mb-2 text-[13px] font-medium text-muted-foreground">
              Date grid close-up · {MONTHS[page]}
            </p>
            <GridCloseUp
              sample={sample}
              pageIndex={page}
              marks={marks}
              grid={grid}
              samples={samples}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function GridCloseUp({
  sample,
  pageIndex,
  marks,
  grid,
  samples,
}: {
  samples: (i: number) => string;
  sample: DesignDocument;
  pageIndex: number;
  marks: { date: string; name: string }[];
  grid: { x: number; y: number; width: number; height: number };
}) {
  const pw = sample.page.widthMm;
  // Show the grid with a little air around it; percentages of the crop width (CSS margins resolve against width).
  const padMm = Math.min(grid.width, grid.height) * 0.04;
  const gx = Math.max(0, grid.x - padMm);
  const gy = Math.max(0, grid.y - padMm);
  const gw = Math.min(pw - gx, grid.width + padMm * 2);
  const gh = Math.min(sample.page.heightMm - gy, grid.height + padMm * 2);
  return (
    <div
      className="relative w-full overflow-hidden rounded-[18px] border border-border bg-white"
      style={{ aspectRatio: `${gw} / ${gh}` }}
    >
      <div
        style={{
          width: `${(pw / gw) * 100}%`,
          marginLeft: `-${(gx / gw) * 100}%`,
          marginTop: `-${(gy / gw) * 100}%`,
        }}
      >
        <LazyPagePreview
          key={`${pageIndex}-${marks.length}-${sample.events.length}`}
          doc={sample}
          pageIndex={pageIndex}
          aspect={sample.page.heightMm / pw}
          sampleFor={samples}
          holidays={marks as never}
        />
      </div>
    </div>
  );
}

/** Product chooser + the main CTA. Only products this design can be printed as are offered. */
export function TemplateCustomizePanel({
  template,
  initialProduct,
}: {
  template: TemplatePage;
  initialProduct?: string;
}) {
  const products = template.products;
  const [selected, setSelected] = useState(
    products.find((p) => p.slug === initialProduct)?.slug ?? products[0]?.slug,
  );
  const product = products.find((p) => p.slug === selected);
  if (!products.length)
    return (
      <p className="rounded-2xl bg-secondary p-4 text-sm text-muted-foreground">
        This design isn&apos;t available as a desk calendar right now.
      </p>
    );
  const single = products.length === 1 ? products[0]! : null;
  return (
    <div className="space-y-5">
      {single ? (
        <ProductSummary product={single} />
      ) : (
        <fieldset>
          <legend className="mb-3 text-[13px] font-medium text-muted-foreground">
            Print it as
          </legend>
          <div className="grid gap-2">
            {products.map((p) => {
              const checked = p.slug === selected;
              return (
                <label
                  key={p.slug}
                  className={cn(
                    "flex min-h-[60px] cursor-pointer items-center gap-4 rounded-2xl px-4 ring-1 ring-inset transition-all",
                    checked
                      ? "bg-champagne/70 ring-2 ring-foreground"
                      : "ring-border hover:ring-foreground/30",
                  )}
                >
                  <input
                    type="radio"
                    name="product"
                    value={p.slug}
                    checked={checked}
                    onChange={() => setSelected(p.slug)}
                    className="sr-only"
                  />
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-4 shrink-0 place-items-center rounded-full border",
                      checked
                        ? "border-foreground bg-foreground"
                        : "border-foreground/40",
                    )}
                  >
                    {checked && (
                      <span className="size-1.5 rounded-full bg-white" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-medium">
                      {p.name}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {p.variant_name}
                    </span>
                  </span>
                  <span className="text-right text-[15px] font-medium tabular-nums">
                    {formatINR(p.price)}
                    {p.compare_at_price &&
                      Number(p.compare_at_price) > Number(p.price) && (
                        <span className="block text-xs font-normal text-muted-foreground">
                          <span className="line-through">{formatINR(p.compare_at_price)}</span>{' '}
                          <span className="font-medium text-foreground">{savingPercent(p)}% off</span>
                        </span>
                      )}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}
      {single && <ProductSpecs product={single} />}
      {!single && product && <ProductSpecs product={product} />}
      {product && (
        <Link
          href={`/create?product=${product.slug}&variant=${product.variant_id}&template=${template.slug}`}
          prefetch={false}
          data-testid="customize-design-cta"
          className="group flex h-[54px] items-center gap-3 rounded-full bg-primary pl-6 pr-1.5 text-[15px] font-medium text-primary-foreground transition-colors hover:bg-primary/85"
        >
          <span className="flex-1">Customize this design</span>
          <span className="grid size-[42px] place-items-center rounded-full bg-accent text-foreground transition-transform duration-300 group-hover:rotate-45">
            <ArrowUpRight className="size-5" />
          </span>
        </Link>
      )}
      <p className="text-xs text-muted-foreground">
        Your photos, dates, fonts and colours are all editable · preview every
        page before you order
      </p>
    </div>
  );
}

type TemplateProduct = TemplatePage["products"][number];

function savingPercent(p: TemplateProduct) {
  const was = Number(p.compare_at_price ?? 0);
  const now = Number(p.price);
  return was > now ? Math.round(((was - now) / was) * 100) : 0;
}

/** The one product this design is printed as: no radio buttons, just what the customer gets and what it costs. */
function ProductSummary({ product: p }: { product: TemplateProduct }) {
  const off = savingPercent(p);
  return (
    <div
      className="rounded-2xl bg-champagne/50 px-4 py-4 ring-1 ring-inset ring-border"
      data-testid="template-product-summary"
    >
      <p className="text-[13px] font-medium text-muted-foreground">
        Printed as
      </p>
      <div className="mt-1 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[17px] font-medium">{p.name}</p>
          <p className="text-xs text-muted-foreground">{p.variant_name}</p>
        </div>
        <div className="shrink-0 text-right tabular-nums">
          <p className="text-[17px] font-medium">{formatINR(p.price)}</p>
          {off > 0 && (
            <p className="text-xs text-muted-foreground">
              <span className="line-through">
                {formatINR(p.compare_at_price!)}
              </span>{" "}
              <span className="font-medium text-foreground">{off}% off</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/** Physical details of the chosen product, from its variant and product record. */
function ProductSpecs({ product: p }: { product: TemplateProduct }) {
  const rows: [string, string][] = [];
  if (p.width_mm && p.height_mm) {
    rows.push([
      "Size",
      `${Math.round(p.width_mm)} × ${Math.round(p.height_mm)} mm · ${p.width_mm > p.height_mm ? "landscape" : "portrait"}`,
    ]);
  }
  if (p.page_count)
    rows.push([
      "Pages",
      p.page_count === 13 ? "13 (cover + 12 months)" : String(p.page_count),
    ]);
  if (p.paper_type) rows.push(["Paper", p.paper_type]);
  if (p.binding_type) rows.push(["Binding", p.binding_type]);
  if (p.production_days_min && p.production_days_max)
    rows.push([
      "Made in",
      `${p.production_days_min}–${p.production_days_max} working days, then shipped`,
    ]);
  if (!rows.length) return null;
  return (
    <dl
      className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13px]"
      data-testid="template-product-specs"
    >
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="min-w-0">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
