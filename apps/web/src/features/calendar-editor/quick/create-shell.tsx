const STEP_LABELS = ['Calendar', 'Template', 'Photos', 'Name', 'Dates'];

/**
 * What /create looks like before the wizard's code has loaded: step 1's heading and a skeleton of the
 * product list, at the wizard's own size. The heading paints from the server HTML (the page's largest
 * text) and nothing below it jumps when the wizard takes over.
 */
export function CreateShell() {
  return (
    <div className="container min-h-[85dvh] max-w-6xl pb-36 pt-6 md:pt-10" aria-busy="true">
      <div className="mb-2 h-11" aria-hidden />
      <ol className="mb-6 flex items-center gap-1 text-xs" aria-label="Progress">
        {STEP_LABELS.map((label, i) => (
          <li key={label} className="flex flex-1 flex-col gap-1.5">
            <span className={i === 0 ? 'h-1 rounded-full bg-primary' : 'h-1 rounded-full bg-muted'} />
            <span className={i === 0 ? 'hidden font-semibold sm:block' : 'hidden text-muted-foreground sm:block'}>
              {i + 1}. {label}
            </span>
          </li>
        ))}
      </ol>
      <section aria-labelledby="s0-shell">
        <p className="eyebrow">Step 1 of 5</p>
        <h1 id="s0-shell" className="mt-4 text-[clamp(2.1rem,4vw,3rem)] leading-[1.05]">
          Which calendar would you like?
        </h1>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2" aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="h-[90px] animate-pulse rounded-[10px] border border-border bg-card" />
          ))}
        </ul>
      </section>
    </div>
  );
}
