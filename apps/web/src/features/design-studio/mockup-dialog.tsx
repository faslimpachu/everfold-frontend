'use client';

/**
 * Product mockups: the current page is rendered by the preview renderer to a bitmap and
 * composited into a procedural scene. Mockups are a separate presentation layer. They are
 * never written into the design document and never reach the print renderer.
 */
import type { DesignDocument, HolidayMark } from '@cal/design-core';
import type Konva from 'konva';
import { Download } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Circle, Group, Image as KImage, Layer, Line, Rect, Stage } from 'react-konva';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/overlays';
import { Slider } from '@/features/calendar-editor/components/controls';
import PagePreview from '@/features/calendar-editor/render/page-preview';
import { cn } from '@/lib/utils';

export const MOCKUP_SCENES = [
  { id: 'wall', name: 'Wall calendar · hanging' },
  { id: 'spiral', name: 'Spiral wall calendar' },
  { id: 'desk', name: 'Desk calendar on stand' },
  { id: 'poster', name: 'Framed poster' },
  { id: 'card', name: 'Greeting card on table' },
  { id: 'flatlay', name: 'Stationery flat lay' },
  { id: 'hanging', name: 'Hanging on a ribbon' },
  { id: 'gift', name: 'Gift presentation' },
] as const;
export type SceneId = (typeof MOCKUP_SCENES)[number]['id'];

const W = 900;
const H = 700;

function Scene({ scene, art, aspect, scale, dx, dy }: { scene: SceneId; art: HTMLImageElement; aspect: number; scale: number; dx: number; dy: number }) {
  const baseW = scene === 'desk' || scene === 'card' || scene === 'flatlay' ? 360 : 300;
  const w = baseW * scale;
  const h = w * aspect;
  const x = W / 2 - w / 2 + dx;
  const y = (scene === 'desk' ? H * 0.42 : H / 2) - h / 2 + dy;
  const shadow = { shadowColor: '#2A211B', shadowBlur: 30, shadowOpacity: 0.28, shadowOffsetY: 14 };
  switch (scene) {
    case 'desk':
      return (
        <>
          <Rect width={W} height={H} fill="#EDE6DB" />
          <Rect y={H * 0.68} width={W} height={H * 0.32} fill="#C9B79C" />
          <Line points={[x + 20, y + h, x + w - 20, y + h, x + w + 10, y + h + 70, x - 10, y + h + 70]} closed fill="#B89A72" {...shadow} />
          <KImage image={art} x={x} y={y} width={w} height={h} {...shadow} />
          {Array.from({ length: 14 }).map((_, i) => (
            <Circle key={i} x={x + 14 + (i * (w - 28)) / 13} y={y - 2} radius={3} stroke="#6E655B" strokeWidth={2} />
          ))}
        </>
      );
    case 'poster':
      return (
        <>
          <Rect width={W} height={H} fill="#E9E3DA" />
          <Rect x={x - 26} y={y - 26} width={w + 52} height={h + 52} fill="#2A211B" {...shadow} />
          <Rect x={x - 18} y={y - 18} width={w + 36} height={h + 36} fill="#FBF8F2" />
          <KImage image={art} x={x} y={y} width={w} height={h} />
        </>
      );
    case 'card':
      return (
        <>
          <Rect width={W} height={H} fill="#D9CDBB" />
          <Group x={x + w / 2} y={y + h / 2} rotation={-4}>
            <KImage image={art} x={-w / 2} y={-h / 2} width={w} height={h} {...shadow} />
          </Group>
          <Rect x={x + w * 0.62} y={y + h * 0.55} width={w * 0.7} height={h * 0.9} fill="#F4EEE4" rotation={8} opacity={0.9} {...shadow} />
        </>
      );
    case 'flatlay':
      return (
        <>
          <Rect width={W} height={H} fill="#EFE7DA" />
          <Rect x={x + w * 0.55} y={y - 40} width={w * 0.9} height={h * 0.7} fill="#FFFFFF" rotation={10} {...shadow} />
          <Group x={x + w / 2} y={y + h / 2} rotation={-6}>
            <KImage image={art} x={-w / 2} y={-h / 2} width={w} height={h} {...shadow} />
          </Group>
          <Rect x={x - 80} y={y + h - 20} width={160} height={8} fill="#8C5A2B" rotation={-30} cornerRadius={4} {...shadow} />
        </>
      );
    case 'hanging':
      return (
        <>
          <Rect width={W} height={H} fill="#E4E8EC" />
          <Rect x={x + w * 0.2} y={y - 90} width={w * 0.6} height={3} fill="#B8862E" />
          <Line points={[x + w * 0.2, y - 88, x + w * 0.08, y, x + w * 0.92, y, x + w * 0.8, y - 88]} stroke="#B8862E" strokeWidth={2} />
          <Rect x={x - 6} y={y - 10} width={w + 12} height={10} fill="#6B4F2E" cornerRadius={3} {...shadow} />
          <KImage image={art} x={x} y={y} width={w} height={h} {...shadow} />
          <Rect x={0} y={H * 0.86} width={W} height={H * 0.14} fill="#D3D8DE" />
        </>
      );
    case 'gift':
      return (
        <>
          <Rect width={W} height={H} fill="#EFE7DA" />
          <Rect x={W * 0.08} y={H * 0.48} width={W * 0.34} height={H * 0.36} fill="#2F5BEA" cornerRadius={6} {...shadow} />
          <Rect x={W * 0.08 + W * 0.15} y={H * 0.48} width={W * 0.04} height={H * 0.36} fill="#F5B544" />
          <Rect x={W * 0.08} y={H * 0.48 + H * 0.15} width={W * 0.34} height={H * 0.04} fill="#F5B544" />
          <Group x={x + w / 2 + 70} y={y + h / 2} rotation={5}>
            <KImage image={art} x={-w / 2} y={-h / 2} width={w} height={h} {...shadow} />
          </Group>
          <Rect x={W * 0.62} y={H * 0.78} width={W * 0.3} height={10} fill="#B5475B" rotation={-8} cornerRadius={5} />
        </>
      );
    case 'spiral':
    case 'wall':
    default:
      return (
        <>
          <Rect width={W} height={H} fill="#E6E0D6" />
          <Circle x={W / 2 + dx} y={y - 60} radius={5} fill="#6E655B" />
          <Line points={[W / 2 + dx, y - 60, x + w * 0.3, y - 6, x + w * 0.7, y - 6, W / 2 + dx, y - 60]} stroke="#6E655B" strokeWidth={1.5} />
          <KImage image={art} x={x} y={y} width={w} height={h} {...shadow} />
          {scene === 'spiral'
            ? Array.from({ length: 22 }).map((_, i) => <Circle key={i} x={x + 10 + (i * (w - 20)) / 21} y={y} radius={4} stroke="#4A433C" strokeWidth={2} />)
            : <Rect x={x} y={y - 6} width={w} height={6} fill="#C9C1B4" />}
        </>
      );
  }
}

export function MockupDialog({
  open,
  onOpenChange,
  doc,
  pageIndex,
  assetUrl,
  holidays,
  initialScene,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  doc: DesignDocument;
  pageIndex: number;
  assetUrl: (id: string) => string | null;
  holidays: HolidayMark[];
  /** preselected scene (Assets → Mockups) */
  initialScene?: SceneId;
}) {
  const artStage = useRef<Konva.Stage>(null);
  const sceneStage = useRef<Konva.Stage>(null);
  const [art, setArt] = useState<HTMLImageElement | null>(null);
  const [scene, setScene] = useState<SceneId>(initialScene ?? (doc.page.orientation === 'landscape' ? 'desk' : 'wall'));
  const [scale, setScale] = useState(1);
  const [dx, setDx] = useState(0);
  const [dy, setDy] = useState(0);
  const aspect = doc.page.heightMm / doc.page.widthMm;

  useEffect(() => {
    if (!open) return;
    setArt(null);
    const t = setTimeout(() => {
      const url = artStage.current?.toDataURL({ pixelRatio: 2 });
      if (!url) return;
      const img = new window.Image();
      img.onload = () => setArt(img);
      img.src = url;
    }, 900);
    return () => clearTimeout(t);
  }, [open, pageIndex]);

  const download = () => {
    const url = sceneStage.current?.toDataURL({ pixelRatio: 2, mimeType: 'image/jpeg', quality: 0.92 });
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `mockup-${scene}.jpg`;
    a.click();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Product mockup" description="Presentation preview only. Mockups are never included in print files." className="max-w-5xl">
      <div className="pointer-events-none fixed -left-[10000px] top-0" aria-hidden>
        {open && <PagePreview ref={artStage} doc={doc} pageIndex={pageIndex} width={600} assetUrl={assetUrl} holidays={holidays} />}
      </div>
      <div className="grid gap-4 md:grid-cols-[1fr_220px]">
        <div className="overflow-hidden rounded-md border border-border bg-secondary">
          {art ? (
            <Stage ref={sceneStage} width={W} height={H} style={{ width: '100%', height: 'auto', aspectRatio: `${W} / ${H}` }} className="[&_canvas]:!h-auto [&_canvas]:!w-full">
              <Layer listening={false}>
                <Scene scene={scene} art={art} aspect={aspect} scale={scale} dx={dx} dy={dy} />
              </Layer>
            </Stage>
          ) : (
            <div className="grid aspect-[9/7] place-items-center text-sm text-muted-foreground">Rendering artwork…</div>
          )}
        </div>
        <div className="space-y-3">
          <ul className="space-y-1">
            {MOCKUP_SCENES.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => setScene(s.id)} className={cn('w-full rounded-md border px-3 py-2 text-left text-sm', scene === s.id ? 'border-accent bg-accent/5' : 'border-border bg-card')}>
                  {s.name}
                </button>
              </li>
            ))}
          </ul>
          <Slider label="Artwork size" value={scale} min={0.6} max={1.6} step={0.05} onChange={setScale} suffix="×" />
          <Slider label="Move horizontally" value={dx} min={-200} max={200} onChange={setDx} />
          <Slider label="Move vertically" value={dy} min={-150} max={150} onChange={setDy} />
          <Button className="w-full" onClick={download} disabled={!art}>
            <Download /> Download mockup
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
