import Image from 'next/image';
import { cn, skipOptimise } from '@/lib/utils';

/**
 * A true-to-proportion drawing of a desk-calendar page (or the admin's own preview image for the format).
 * Used wherever someone chooses between A5 Portrait and A5 Landscape.
 */
export function FormatSketch({ widthMm, heightMm, imageUrl, className }: { widthMm: number; heightMm: number; imageUrl?: string | null; className?: string }) {
  const portrait = heightMm > widthMm;
  return (
    <div className={cn('grid place-items-center', className)}>
      <div className={cn('relative max-w-full', portrait ? 'h-full' : 'h-[78%]')} style={{ aspectRatio: `${widthMm} / ${heightMm}` }}>
        {imageUrl ? (
          <Image src={imageUrl} alt="" fill sizes="200px" className="object-contain" unoptimized={skipOptimise(imageUrl)} />
        ) : (
          <div aria-hidden className="absolute inset-0 flex flex-col bg-white shadow-[0_14px_24px_-16px_rgb(24_43_58/0.45),0_0_0_1px_rgb(24_43_58/0.08)]">
            {/* wire-o binding along the top */}
            <div className="flex h-[7%] items-center justify-around px-[10%]">
              {Array.from({ length: portrait ? 9 : 13 }, (_, i) => (
                <span key={i} className="h-[70%] w-[2.2%] min-w-[2px] rounded-full bg-gradient-to-b from-[#6b6b6b] via-[#d6d6d6] to-[#4a4a4a]" />
              ))}
            </div>
            <div className={cn('flex flex-1 gap-[5%] p-[7%] pt-[3%]', portrait ? 'flex-col' : 'flex-row')}>
              <div className={cn('rounded-[2px] bg-gradient-to-br from-[#A8B3A0] to-[#5f7468]', portrait ? 'h-[56%]' : 'w-[55%]')} />
              <div className="flex flex-1 flex-col justify-center gap-[6%]">
                <span className="h-[9%] w-[55%] rounded-full bg-[#182B3A]/80" />
                <div className="grid flex-1 grid-cols-7 content-center gap-[6%]">
                  {Array.from({ length: 28 }, (_, i) => (
                    <span key={i} className={cn('aspect-square rounded-full', i === 17 ? 'bg-[#B49A68]' : 'bg-[#182B3A]/20')} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function formatDims(widthMm: number | string, heightMm: number | string) {
  return `${Number(widthMm)} × ${Number(heightMm)} mm`;
}

export const ORIENTATION_COPY: Record<'portrait' | 'landscape', string> = {
  portrait: 'A beautifully vertical canvas for your favourite portraits and personal moments.',
  landscape: 'A wider canvas for family photographs, shared memories and meaningful stories.',
};

/** Selectable format card body: sketch, name, size, description and an optional price. */
export function FormatCardBody({
  name, widthMm, heightMm, description, imageUrl, price, checked,
}: { name: string; widthMm: number; heightMm: number; description?: string; imageUrl?: string | null; price?: React.ReactNode; checked: boolean }) {
  return (
    <>
      <span aria-hidden className={cn('absolute right-3 top-3 grid size-5 place-items-center rounded-full border transition-colors', checked ? 'border-accent bg-accent' : 'border-foreground/30 bg-background')}>
        {checked && <span className="size-2 rounded-full bg-white" />}
      </span>
      <FormatSketch widthMm={widthMm} heightMm={heightMm} imageUrl={imageUrl} className="h-28 transition-transform duration-300 group-hover:-translate-y-0.5 sm:h-32" />
      <span className="mt-4 block text-[15px] font-medium leading-tight">{name}</span>
      <span className="mt-0.5 block text-xs tabular-nums text-muted-foreground">{formatDims(widthMm, heightMm)}</span>
      {description && <span className="mt-2 block text-[13px] leading-snug text-muted-foreground">{description}</span>}
      {price && <span className="mt-3 block text-[15px] font-medium tabular-nums">{price}</span>}
    </>
  );
}

export const formatCardClass = (checked: boolean) =>
  cn(
    'group relative flex min-h-[44px] cursor-pointer flex-col rounded-2xl p-4 text-left ring-1 ring-inset transition-all duration-200 focus-within:ring-2 focus-within:ring-accent',
    checked ? 'bg-champagne/50 ring-2 ring-accent' : 'bg-background ring-border hover:ring-foreground/30',
  );
