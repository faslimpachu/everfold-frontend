import { Spinner } from '@/components/ui/misc';

export default function StudioLoading() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <Spinner label="Opening the studio" />
    </div>
  );
}
