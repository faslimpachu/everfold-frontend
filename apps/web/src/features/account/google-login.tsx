'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Copy, ExternalLink } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/misc';
import { toast } from 'sonner';
import { api, errorMessage } from '@/lib/api';
import { isInAppBrowser } from '@/lib/in-app-browser';
import type { Me } from '@/types/api';

interface GoogleId {
  initialize(options: { client_id: string; callback: (r: { credential?: string }) => void; ux_mode: 'popup'; auto_select: boolean }): void;
  renderButton(parent: HTMLElement, options: Record<string, string | number>): void;
}
declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleId } };
  }
}

const SCRIPT = 'https://accounts.google.com/gsi/client';
let loading: Promise<GoogleId> | null = null;

/** Google's own script, loaded only on pages that show the button. A failed load can be tried again. */
function loadGoogle(): Promise<GoogleId> {
  const ready = window.google?.accounts?.id;
  if (ready) return Promise.resolve(ready);
  loading ??= new Promise<GoogleId>((resolve, reject) => {
    const script = document.createElement('script');
    const fail = () => {
      loading = null;
      script.remove();
      reject(new Error('Google sign-in could not load'));
    };
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => (window.google?.accounts?.id ? resolve(window.google.accounts.id) : fail());
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return loading;
}

/** "Continue with Google". Guest cart and designs are merged into the account by the server. */
export function GoogleLogin({ clientId, onSuccess }: { clientId: string; onSuccess: (me: Me) => void }) {
  const qc = useQueryClient();
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed' | 'in-app'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const signIn = async (credential: string | undefined) => {
    if (!credential) return;
    setError('');
    setBusy(true);
    try {
      const res = await api<{ user: Me }>('/auth/google/', { method: 'POST', body: { credential } });
      qc.setQueryData(['me'], res.user);
      await Promise.all([['cart'], ['assets'], ['designs']].map((queryKey) => qc.invalidateQueries({ queryKey })));
      onSuccess(res.user);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  // Google keeps the callback it was given first, so it always calls the latest version through this ref.
  const latest = useRef(signIn);
  useEffect(() => {
    latest.current = signIn;
  });

  useEffect(() => {
    if (isInAppBrowser(navigator.userAgent)) {
      setState('in-app');
      return;
    }
    let cancelled = false;
    let observer: ResizeObserver | null = null;
    setState('loading');
    loadGoogle()
      .then((google) => {
        const node = box.current;
        if (cancelled || !node) return;
        google.initialize({ client_id: clientId, callback: (r) => void latest.current(r.credential), ux_mode: 'popup', auto_select: false });
        // Google draws its button at a fixed 200 to 400 px, so draw it again when the card's width changes (rotation,
        // a scrollbar appearing).
        let drawn = 0;
        observer = new ResizeObserver(() => {
          const width = Math.min(400, Math.max(200, Math.floor(node.clientWidth)));
          if (width === drawn) return;
          drawn = width;
          node.replaceChildren();
          google.renderButton(node, { type: 'standard', theme: 'filled_black', size: 'large', text: 'continue_with', shape: 'pill', logo_alignment: 'left', width });
        });
        observer.observe(node);
        setState('ready');
      })
      .catch(() => !cancelled && setState('failed'));
    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, [clientId, attempt]);

  if (state === 'in-app') return <OpenInBrowser />;
  return (
    <div className="space-y-3" data-testid="google-login">
      <div className="relative min-h-11">
        <div ref={box} className={busy ? 'pointer-events-none opacity-40' : undefined} />
        {(state === 'loading' || busy) && (
          <span className="absolute inset-0 grid place-items-center" role="status" aria-label={busy ? 'Signing you in' : 'Loading Google sign-in'}>
            <Spinner />
          </span>
        )}
      </div>
      {state === 'failed' && (
        <div className="space-y-3 text-sm" role="alert">
          <p>Google sign-in couldn&apos;t load. Check your connection, or turn off any blocker for this page.</p>
          <Button type="button" variant="outline" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </Button>
        </div>
      )}
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Google refuses to sign people in inside the browsers built into Instagram, Facebook and similar apps. */
function OpenInBrowser() {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Link copied');
    } catch {
      toast.error('Could not copy. Use the menu at the top of the screen instead.');
    }
  };
  return (
    <div className="space-y-4 rounded-2xl bg-secondary p-5 text-sm" data-testid="open-in-browser">
      <p className="flex gap-2.5">
        <ExternalLink className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          <strong className="font-medium">Open this page in Safari or Chrome to sign in.</strong> Google sign-in doesn&apos;t work inside this app. Open the app&apos;s menu and choose
          &ldquo;Open in browser&rdquo;, or copy the link.
        </span>
      </p>
      <Button type="button" variant="outline" onClick={copy}>
        <Copy className="size-4" /> Copy link
      </Button>
    </div>
  );
}
