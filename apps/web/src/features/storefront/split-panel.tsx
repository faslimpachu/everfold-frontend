/**
 * Two-column layout for short task pages (login, tracking): a dark ink panel carrying the
 * heading and context, and the form on a white card.
 */
export function SplitPanel({ eyebrow, title, lead, points, children }: { eyebrow: string; title: string; lead: string; points?: string[]; children: React.ReactNode }) {
  return (
    <div className="px-2 py-4 md:px-3 md:py-6">
      <div className="grid gap-2 md:grid-cols-2 md:gap-3">
        <div className="relative isolate flex flex-col justify-between gap-10 overflow-hidden rounded-[24px] bg-ink p-7 text-white md:min-h-[560px] md:rounded-[32px] md:p-12">
                    <div className="space-y-5">
            <p className="eyebrow !border-white/20 !text-white/80">{eyebrow}</p>
            <h1 className="display-lg text-balance">{title}</h1>
            <p className="max-w-sm text-white/60">{lead}</p>
          </div>
          {points && points.length > 0 && (
            <ol className="hidden space-y-2 md:block">
              {points.map((p, i) => (
                <li key={p} className="flex items-center gap-4 border-t border-white/10 py-3.5 text-[14px] text-white/80">
                  <span className="text-[13px] text-white/40 tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                  {p}
                </li>
              ))}
            </ol>
          )}
        </div>
        <div className="flex items-center rounded-[24px] bg-secondary p-4 sm:p-6 md:rounded-[32px] md:p-12">
          <div className="mx-auto w-full max-w-sm rounded-[20px] bg-card p-6 md:p-8">{children}</div>
        </div>
      </div>
    </div>
  );
}
