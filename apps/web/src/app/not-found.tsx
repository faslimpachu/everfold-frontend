import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="container grid min-h-[60dvh] place-items-center py-16 text-center">
      <div className="space-y-4">
        <p className="eyebrow">404</p>
        <h1 className="text-4xl">This page isn&apos;t on the calendar</h1>
        <p className="text-muted-foreground">The link may be old or mistyped.</p>
        <Button asChild>
          <Link href="/">Back to home</Link>
        </Button>
      </div>
    </div>
  );
}
