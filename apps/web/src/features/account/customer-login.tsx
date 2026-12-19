'use client';

import { useQuery } from '@tanstack/react-query';
import { ErrorState, Spinner } from '@/components/ui/misc';
import { api } from '@/lib/api';
import type { Me, SiteSettings } from '@/types/api';
import { GoogleLogin } from './google-login';
import { OtpLogin } from './otp-login';

/** The sign-in methods switched on at the server (CUSTOMER_LOGIN_METHODS): Google, a mobile code, or both. */
export function CustomerLogin({ onSuccess }: { onSuccess: (me: Me) => void }) {
  const site = useQuery({ queryKey: ['site'], queryFn: () => api<SiteSettings>('/site/') });
  if (site.isLoading) return <div className="grid min-h-24 place-items-center"><Spinner /></div>;
  if (!site.data) return <ErrorState message="Sign-in couldn't load. Please try again." onRetry={() => site.refetch()} />;
  const methods = site.data.login_methods ?? [];
  const google = methods.includes('google') && site.data.google_client_id;
  const phone = methods.includes('phone');
  if (!google && !phone) return <p className="text-sm text-muted-foreground">Sign-in isn&apos;t available right now. Please try again later.</p>;
  return (
    <div className="space-y-6">
      {google && <GoogleLogin clientId={google} onSuccess={onSuccess} />}
      {google && phone && (
        <p className="flex items-center gap-3 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">or use your mobile number</p>
      )}
      {phone && <OtpLogin heading={null} onSuccess={onSuccess} />}
    </div>
  );
}
