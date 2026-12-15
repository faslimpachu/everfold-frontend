import type { DesignElement, DesignPage } from '@cal/design-core';
import { useEditor } from '@/features/calendar-editor/store/editor-store';
import { api } from '@/lib/api';

export interface CreativeAsset {
  key: string;
  name: string;
  description: string;
  collection: string;
  asset_type: 'elements' | 'pattern' | 'background' | 'composition' | 'mockup' | 'raster';
  style: string;
  tags: string[];
  colors: string[];
  compatibility: string[];
  data: { box?: [number, number]; placement?: 'center' | 'background' | 'page'; elements?: AssetElement[]; scene?: string };
  preview_url: string | null;
  is_featured: boolean;
  version: number;
  usage_count: number;
}

/** A design element without its id (distributes over the union so `type` still narrows). */
export type AssetElement = DesignElement extends infer E ? (E extends DesignElement ? Omit<E, 'id'> : never) : never;

const uid = () => `as_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;

/** Scale every size-like property so an asset looks the same at any product size. */
function scaleElement(e: AssetElement, kx: number, ky: number, dx: number, dy: number): AssetElement {
  const k = Math.min(kx, ky);
  const out = { ...e, x: e.x * kx + dx, y: e.y * ky + dy, width: e.width * kx, height: e.height * ky } as AssetElement;
  switch (e.type) {
    case 'text':
      Object.assign(out, { fontSize: Math.min(400, Math.max(4, e.fontSize * k)), letterSpacing: Math.max(-5, Math.min(50, e.letterSpacing * k)), strokeWidth: e.strokeWidth ? e.strokeWidth * k : e.strokeWidth });
      break;
    case 'shape':
      Object.assign(out, { strokeWidth: e.strokeWidth * k, cornerRadius: e.cornerRadius * k });
      break;
    case 'graphic':
      Object.assign(out, { strokeWidth: e.strokeWidth * k });
      break;
    case 'pattern':
      Object.assign(out, { scale: Math.max(0.5, Math.min(200, e.scale * k)), lineWidth: Math.max(0.05, Math.min(10, e.lineWidth * k)) });
      break;
    case 'image':
      Object.assign(out, { cornerRadius: e.cornerRadius * k });
      break;
    case 'calendarGrid':
      Object.assign(out, {
        style: {
          ...e.style,
          fontSize: Math.max(4, e.style.fontSize * k),
          headerFontSize: Math.max(4, e.style.headerFontSize * k),
          ...(e.style.labelFontSize ? { labelFontSize: e.style.labelFontSize * k } : {}),
        },
      });
      break;
  }
  return out;
}

export interface InsertResult {
  inserted: number;
  skipped: string[];
  /** compositions: the page layout was replaced (photos carried over) */
  replacedLayout?: boolean;
  carriedPhotos?: number;
}

/**
 * Insert an asset into the current page as ordinary, individually editable elements (grouped).
 * `at` = optional drop point in page mm.
 */
export function insertAsset(asset: CreativeAsset, at?: { x: number; y: number }): InsertResult {
  const st = useEditor.getState();
  const doc = st.doc;
  if (!doc) return { inserted: 0, skipped: [] };
  const page: DesignPage | undefined = doc.pages[st.pageIndex];
  if (!page) return { inserted: 0, skipped: [] };
  const els = asset.data.elements ?? [];
  const [bw, bh] = asset.data.box ?? [100, 100];
  const placement = asset.data.placement ?? 'center';
  const { widthMm: W, heightMm: H, bleedMm: B } = doc.page;

  let kx: number;
  let ky: number;
  let dx: number;
  let dy: number;
  if (placement === 'background') {
    kx = (W + 2 * B) / bw;
    ky = (H + 2 * B) / bh;
    dx = -B;
    dy = -B;
  } else if (placement === 'page') {
    kx = W / bw;
    ky = H / bh;
    dx = 0;
    dy = 0;
  } else {
    // keep proportions; about half the page wide, never larger than the page
    const k = Math.min((W * 0.55) / bw, (H * 0.55) / bh, 3);
    kx = ky = k;
    const cx = at?.x ?? W / 2;
    const cy = at?.y ?? H / 2;
    dx = cx - (bw * k) / 2;
    dy = cy - (bh * k) / 2;
  }

  const skipped: string[] = [];
  const groupId = els.length > 1 ? uid() : undefined;
  const created: DesignElement[] = [];
  for (const raw of els) {
    if (raw.type === 'calendarGrid' && !page.month) {
      skipped.push('calendar grid (this page has no month)');
      continue;
    }
    const scaled = scaleElement(raw, kx, ky, dx, dy) as DesignElement;
    const el = { ...scaled, id: uid(), ...(groupId ? { groupId } : {}) } as DesignElement;
    if (el.type === 'calendarGrid') el.month = page.month!;
    created.push(el);
  }
  if (!created.length) return { inserted: 0, skipped };

  let carried = 0;
  if (placement === 'page') {
    // A layout composition replaces the page's layout (one undo step). Photos already on the page move into
    // the new photo frames in order, so nothing the designer placed is lost.
    const photos = page.elements.filter((e): e is Extract<DesignElement, { type: 'image' }> => e.type === 'image' && Boolean(e.assetId));
    for (const el of created) {
      if (el.type === 'image' && photos.length) {
        const ph = photos.shift()!;
        Object.assign(el, { assetId: ph.assetId, placeholder: false, crop: { zoom: 1, panX: 0.5, panY: 0.5, rotate: ph.crop.rotate } });
        carried += 1;
      }
    }
  }

  st.commit((d) => {
    const p = d.pages[st.pageIndex]!;
    p.elements = placement === 'page' ? created : placement === 'background' ? [...created, ...p.elements] : [...p.elements, ...created];
  });
  useEditor.getState().selectMany(created.map((e) => e.id));
  void api(`/studio/assets/${asset.key}/used/`, { method: 'POST' }).catch(() => undefined);
  rememberRecent(asset.key);
  return { inserted: created.length, skipped, replacedLayout: placement === 'page', carriedPhotos: carried };
}

// ---- per-designer favourites & recents (browser-local)
const FAV = 'everfold:asset-favourites';
const RECENT = 'everfold:asset-recents';

function readList(key: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
function writeList(key: string, list: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    /* storage unavailable: favourites just won't persist */
  }
}
export const getFavourites = () => readList(FAV);
export const getRecents = () => readList(RECENT);
export function toggleFavourite(key: string): string[] {
  const list = readList(FAV);
  const next = list.includes(key) ? list.filter((k) => k !== key) : [key, ...list].slice(0, 200);
  writeList(FAV, next);
  return next;
}
function rememberRecent(key: string) {
  writeList(RECENT, [key, ...readList(RECENT).filter((k) => k !== key)].slice(0, 24));
}

/** Turn the current selection into a reusable asset payload (positions relative to the selection box). */
export function selectionAsAssetData(): CreativeAsset['data'] | null {
  const st = useEditor.getState();
  const page = st.doc?.pages[st.pageIndex];
  if (!page) return null;
  const sel = page.elements.filter((e) => st.selectedIds.includes(e.id));
  if (!sel.length) return null;
  const minX = Math.min(...sel.map((e) => e.x));
  const minY = Math.min(...sel.map((e) => e.y));
  const maxX = Math.max(...sel.map((e) => e.x + e.width));
  const maxY = Math.max(...sel.map((e) => e.y + e.height));
  const elements = sel.map((e) => {
    const { id: _id, groupId: _g, ...rest } = e as DesignElement & { groupId?: string };
    const copy = { ...rest, x: e.x - minX, y: e.y - minY } as AssetElement;
    // customer photos never go into the shared library: keep the frame, drop the photo
    if (copy.type === 'image') Object.assign(copy, { assetId: null, placeholder: true });
    return copy;
  });
  return { box: [Math.max(1, maxX - minX), Math.max(1, maxY - minY)], placement: 'center', elements };
}
