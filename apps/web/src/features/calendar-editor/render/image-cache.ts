'use client';

/**
 * Shared image cache for the preview renderer. Images are the compressed EDITOR copies
 * (≤1600px): print always uses originals on the server. Rotated variants are produced
 * once per (asset, rotation) on an offscreen canvas.
 */
type Source = HTMLImageElement | HTMLCanvasElement;
type Listener = () => void;

const images = new Map<string, HTMLImageElement>();
const failed = new Set<string>();
const rotated = new Map<string, HTMLCanvasElement>();
const listeners = new Set<Listener>();

export function subscribeImages(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notify() {
  listeners.forEach((fn) => fn());
}

export function loadImage(url: string): HTMLImageElement | null {
  const existing = images.get(url);
  if (existing) return existing.complete && existing.naturalWidth ? existing : null;
  if (failed.has(url)) return null;
  const img = new Image();
  img.decoding = 'async';
  img.onload = notify;
  img.onerror = () => {
    failed.add(url);
    notify();
  };
  img.src = url;
  images.set(url, img);
  return null;
}

export function imageFailed(url: string): boolean {
  return failed.has(url);
}

export function retryImage(url: string) {
  failed.delete(url);
  images.delete(url);
  loadImage(url);
}

export function rotatedSource(url: string, rotate: number): Source | null {
  const img = loadImage(url);
  if (!img) return null;
  if (!rotate) return img;
  const key = `${url}#${rotate}`;
  const cached = rotated.get(key);
  if (cached) return cached;
  const swap = rotate === 90 || rotate === 270;
  const canvas = document.createElement('canvas');
  canvas.width = swap ? img.naturalHeight : img.naturalWidth;
  canvas.height = swap ? img.naturalWidth : img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return img;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((rotate * Math.PI) / 180);
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
  rotated.set(key, canvas);
  return canvas;
}

export function sourceSize(src: Source): { width: number; height: number } {
  return src instanceof HTMLImageElement ? { width: src.naturalWidth, height: src.naturalHeight } : { width: src.width, height: src.height };
}

/** Release cached bitmaps that are no longer referenced (called when leaving the studio). */
export function releaseImages(keep: Set<string> = new Set()) {
  for (const url of images.keys()) if (!keep.has(url)) images.delete(url);
  for (const key of rotated.keys()) if (!keep.has(key.split('#')[0] ?? '')) rotated.delete(key);
}

const adjusted = new Map<string, HTMLCanvasElement>();

/** Rotated + pixel-adjusted source (same formulas as the print renderer's apply_adjust). */
export function adjustedSource(
  url: string,
  rotate: number,
  adj: { brightness: number; contrast: number; saturation: number; sepia: boolean } | null | undefined,
  apply: (r: number, g: number, b: number) => [number, number, number],
): Source | null {
  const base = rotatedSource(url, rotate);
  if (!base || !adj) return base;
  const key = `${url}#${rotate}#${adj.brightness}|${adj.contrast}|${adj.saturation}|${adj.sepia}`;
  const hit = adjusted.get(key);
  if (hit) return hit;
  const { width, height } = sourceSize(base);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return base;
  ctx.drawImage(base, 0, 0);
  const data = ctx.getImageData(0, 0, width, height);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    const [r, g, b] = apply(px[i]!, px[i + 1]!, px[i + 2]!);
    px[i] = r;
    px[i + 1] = g;
    px[i + 2] = b;
  }
  ctx.putImageData(data, 0, 0);
  if (adjusted.size > 40) adjusted.clear();
  adjusted.set(key, canvas);
  return canvas;
}
