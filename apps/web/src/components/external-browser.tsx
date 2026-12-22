'use client';

import { ArrowUpRight, Copy } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/overlays';
import { externalBrowser, isInAppBrowser, type ExternalBrowser } from '@/lib/in-app-browser';

const DISMISSED = 'everfold:in-app-prompt-dismissed';
/** Staff tools don't need it, and /login shows the same buttons in the page. */
const EXCLUDED = /^\/(admin|design-studio|staff|login)(\/|$)/;

/** "Open in Safari/Chrome", copy the link, and the by-hand way for phones that ignore the button. */
export function ExternalBrowserActions({ focusFirst = false }: { focusFirst?: boolean }) {
  // The address can change under an open page (filters, in-app navigation), so it is read again at the tap.
  const refresh = () => externalBrowser(navigator.userAgent, window.location.href);
  // Only ever mounted in the browser, after the in-app check, so this is safe to read on the first render.
  const [browser] = useState<ExternalBrowser | null>(refresh);
  const [link, setLink] = useState('');
  const [stuck, setStuck] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const main = useRef<HTMLAnchorElement>(null);
  // The dialog skips links when it chooses what to focus and would outline "Copy link" instead.
  useEffect(() => {
    if (focusFirst) main.current?.focus();
  }, [focusFirst]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Link copied. Paste it in Safari or Chrome.');
    } catch {
      setLink(window.location.href); // some in-app browsers refuse: show it, to copy by hand
    }
  };

  return (
    <div className="space-y-3">
      {browser && (
        <Button asChild size="lg" className="w-full">
          <a
            ref={main}
            href={browser.href}
            onClick={(e) => {
              const now = refresh();
              if (now) e.currentTarget.href = now.href;
              // A blocked link fails silently. Still looking at this page two seconds later means it was blocked
              // (or the app is asking permission, and then the steps do no harm).
              window.clearTimeout(timer.current);
              timer.current = window.setTimeout(() => {
                if (document.visibilityState === 'visible') setStuck(true);
              }, 2000);
            }}
          >
            {browser.name === 'browser' ? 'Open in my browser' : `Open in ${browser.name}`} <ArrowUpRight aria-hidden />
          </a>
        </Button>
      )}
      <Button type="button" variant="outline" size="lg" className="w-full" onClick={copy}>
        <Copy aria-hidden /> Copy link
      </Button>
      {link && <p className="select-all break-all rounded-xl bg-muted p-3 text-[13px]">{link}</p>}
      <div role="status" data-testid="menu-steps" data-stuck={stuck || undefined} className={stuck ? 'rounded-2xl bg-accent/10 p-4 text-[15px] ring-2 ring-accent' : 'text-[13px] text-muted-foreground'}>
        <p className={stuck ? 'font-medium' : undefined}>{stuck ? "Didn't open? Do this instead:" : 'Or do it from the app menu:'}</p>
        <ol className="mt-1.5 list-decimal space-y-1 pl-5 leading-relaxed">
          <li>
            Tap <strong className="font-semibold">⋯</strong> at the top right of the screen
          </li>
          <li>
            Choose <strong className="font-semibold">Open in external browser</strong>
          </li>
        </ol>
      </div>
    </div>
  );
}

/** Asks visitors from Instagram, Facebook and similar apps to switch browser before they start designing. Once per visit. */
export function ExternalBrowserPrompt() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!isInAppBrowser(navigator.userAgent)) return;
    try {
      if (sessionStorage.getItem(DISMISSED)) return;
    } catch {
      /* no storage: ask anyway */
    }
    setOpen(true);
  }, []);

  const change = (next: boolean) => {
    setOpen(next);
    if (next) return;
    try {
      sessionStorage.setItem(DISMISSED, '1');
    } catch {
      /* it may ask again on the next page load */
    }
  };

  return (
    <Dialog
      open={open && !EXCLUDED.test(pathname)}
      onOpenChange={change}
      title="Open Everfold in your browser"
      description="Sign-in doesn't work inside this app. Switch now, before you start, so your design and photos are saved where you can order."
    >
      <div data-testid="in-app-prompt">
        <ExternalBrowserActions focusFirst />
        <button type="button" onClick={() => change(false)} className="mt-2 min-h-11 w-full text-[14px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          Just browsing, stay here
        </button>
      </div>
    </Dialog>
  );
}
