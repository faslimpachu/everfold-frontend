import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { serverApi } from '@/lib/server-api';
import type { SiteSettings } from '@/types/api';

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const site = await serverApi<SiteSettings>('/site/', 300);
  return (
    <div className="site-frame flex flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-full focus:bg-card focus:px-4 focus:py-2">
        Skip to content
      </a>
      <SiteHeader site={site} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter site={site} />
    </div>
  );
}
