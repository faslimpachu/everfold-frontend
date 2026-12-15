'use client';

import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DesignDocument, DesignElement } from '@cal/design-core';
import { ArrowLeft, Eye, Heart, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/form-controls';
import { Dialog } from '@/components/ui/overlays';
import { LazyPagePreview } from '@/features/calendar-editor/render/lazy-preview';
import { sampleImage } from '@/features/calendar-editor/render/samples';
import { useEditor } from '@/features/calendar-editor/store/editor-store';
import { api, errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import { getFavourites, getRecents, insertAsset, selectionAsAssetData, toggleFavourite, type CreativeAsset } from './asset-insert';
import type { SceneId } from './mockup-dialog';

type Collection = { key: string; label: string; count: number };
type Page = { count: number; next: string | null; results: CreativeAsset[] };

const TYPE_LABEL: Record<CreativeAsset['asset_type'], string> = {
  elements: 'Editable elements',
  pattern: 'Editable pattern',
  background: 'Background',
  composition: 'Layout',
  mockup: 'Mockup · preview only',
  raster: 'Raster image',
};

const COLLECTION_HINT: Record<string, string> = {
  'number-styles': 'Year designs that follow your calendar year',
  'text-combos': 'Headlines, captions, quotes and month titles',
  backgrounds: 'Full-page backgrounds, behind your design',
  effects: 'Textures, grain, grids and halftones',
  vectors: 'Illustrations you can recolour and resize',
  brutalist: 'Bold blocks, grids and poster elements',
  symbols: 'Shapes, blobs, rings and symbols',
  patterns: 'Repeating patterns with full controls',
  compositions: 'Complete page layouts, fully editable',
  mockups: 'Preview your artwork in a scene',
};

const COLOR_FILTERS = ['#0E1525', '#2F5BEA', '#F5B544', '#C0643C', '#B5475B', '#2E4A3A', '#B8862E', '#F7F1E6'];

function assetQuery(params: Record<string, string | undefined>) {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]);
  return `/studio/assets/?${qs.toString()}`;
}

/** Live preview: the asset's real elements drawn by the editor's own renderer. */
function AssetPreview({ asset }: { asset: CreativeAsset }) {
  const doc = useEditor((s) => s.doc);
  const preview = useMemo<{ doc: DesignDocument; aspect: number } | null>(() => {
    if (!doc || !asset.data.elements?.length) return null;
    const [w, h] = asset.data.box ?? [100, 100];
    const elements = asset.data.elements.map((e, i) => ({ ...e, id: `p${i}`, ...(e.type === 'calendarGrid' ? { month: 1 } : {}) }) as DesignElement);
    const mini: DesignDocument = {
      ...doc,
      page: { ...doc.page, widthMm: w, heightMm: h, bleedMm: 0, safeMm: 0 },
      pages: [{ id: 'asset', kind: 'page', month: 1, background: asset.asset_type === 'background' || asset.asset_type === 'composition' ? '#FFFFFF' : 'transparent', layoutId: null, elements }],
    };
    return { doc: mini, aspect: h / w };
  }, [doc, asset]);

  if (asset.preview_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={asset.preview_url} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />;
  }
  if (asset.asset_type === 'mockup') {
    return (
      <div className="flex size-full items-end justify-center bg-[linear-gradient(#E6E0D6,#E6E0D6_70%,#C9B79C_70%)]">
        <div className="mb-[18%] h-[56%] w-[34%] rounded-[2px] bg-white shadow-[0_8px_16px_-6px_rgba(0,0,0,0.4)]" />
      </div>
    );
  }
  if (!preview) return null;
  const aspect = Math.min(1.6, Math.max(0.3, preview.aspect));
  return (
    <div className="pointer-events-none mx-auto" style={{ width: aspect > 1 ? `${100 / aspect}%` : '100%' }}>
      <LazyPagePreview doc={preview.doc} pageIndex={0} aspect={preview.aspect} sampleFor={sampleImage} className="!bg-transparent" />
    </div>
  );
}

function AssetCard({ asset, favourite, onFavourite, onInsert, onPreview }: { asset: CreativeAsset; favourite: boolean; onFavourite: () => void; onInsert: () => void; onPreview: () => void }) {
  return (
    <li>
      <div
        role="button"
        tabIndex={0}
        draggable={asset.asset_type !== 'mockup'}
        onDragStart={(e) => {
          e.dataTransfer.setData('application/x-everfold-asset', JSON.stringify(asset));
          e.dataTransfer.effectAllowed = 'copy';
        }}
        onClick={onInsert}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onInsert())}
        className="group relative block w-full cursor-pointer rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-accent"
        aria-label={`Insert ${asset.name}`}
        data-testid={`asset-${asset.key}`}
      >
        <div className="grid aspect-square place-items-center overflow-hidden rounded-xl bg-secondary p-2 transition-colors group-hover:bg-champagne">
          <AssetPreview asset={asset} />
        </div>
        <div className="absolute right-1.5 top-1.5 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
          <button type="button" aria-label={`Preview ${asset.name}`} className="grid size-7 place-items-center rounded-full bg-background shadow-sm" onClick={(e) => (e.stopPropagation(), onPreview())}>
            <Eye className="size-3.5" />
          </button>
        </div>
        <button
          type="button"
          aria-label={favourite ? `Remove ${asset.name} from favourites` : `Add ${asset.name} to favourites`}
          aria-pressed={favourite}
          className={cn('absolute left-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-background shadow-sm transition-opacity', favourite ? 'opacity-100' : 'opacity-0 group-hover:opacity-100')}
          onClick={(e) => (e.stopPropagation(), onFavourite())}
        >
          <Heart className={cn('size-3.5', favourite && 'fill-rose-500 text-rose-500')} />
        </button>
      </div>
      <p className="mt-1.5 truncate text-[12px] font-medium">{asset.name}</p>
      <p className="truncate text-[11px] text-muted-foreground">
        {TYPE_LABEL[asset.asset_type]}
        {asset.style ? ` · ${asset.style}` : ''}
      </p>
    </li>
  );
}

function AssetGrid({ assets, favourites, onFavourite, onInsert, onPreview }: { assets: CreativeAsset[]; favourites: string[]; onFavourite: (k: string) => void; onInsert: (a: CreativeAsset) => void; onPreview: (a: CreativeAsset) => void }) {
  return (
    <ul className="grid grid-cols-2 gap-x-2.5 gap-y-3">
      {assets.map((a) => (
        <AssetCard key={a.key} asset={a} favourite={favourites.includes(a.key)} onFavourite={() => onFavourite(a.key)} onInsert={() => onInsert(a)} onPreview={() => onPreview(a)} />
      ))}
    </ul>
  );
}

const memory = { collection: null as string | null, q: '', style: '', color: '', sort: 'featured' };

/** Fetch specific assets by key (favourites, recents). */
function useKeyedAssets(keys: string[], tag: string, enabled: boolean) {
  return useQuery({ queryKey: ['assets', tag, keys.join(',')], queryFn: () => api<Page>(assetQuery({ keys: keys.join(','), page_size: '24' })), enabled: enabled && keys.length > 0, staleTime: 60_000 });
}

/** `customer`: the shop's design studio. No mockup scenes and no saving to the shared library. */
export function AssetsPanel({ onOpenMockup, customer = false }: { onOpenMockup?: (scene: SceneId) => void; customer?: boolean }) {
  const qc = useQueryClient();
  // Browsing position survives switching to other tabs and back (session memory).
  const [collection, setCollection] = useState<string | null>(memory.collection);
  const [q, setQ] = useState(memory.q);
  const [style, setStyle] = useState(memory.style);
  const [color, setColor] = useState(memory.color);
  const [sort, setSort] = useState(memory.sort);
  useEffect(() => {
    Object.assign(memory, { collection, q, style, color, sort });
  }, [collection, q, style, color, sort]);
  const [favourites, setFavourites] = useState<string[]>(() => getFavourites());
  const [recents, setRecents] = useState<string[]>(() => getRecents());
  const [previewing, setPreviewing] = useState<CreativeAsset | null>(null);
  const [saving, setSaving] = useState(false);
  const hasSelection = useEditor((s) => s.selectedIds.length > 0);
  const searching = q.trim().length > 1;

  const collections = useQuery({ queryKey: ['asset-collections'], queryFn: () => api<{ collections: Collection[]; styles: string[] }>('/studio/assets/collections/'), staleTime: 5 * 60_000 });
  const featured = useQuery({ queryKey: ['assets', 'featured'], queryFn: () => api<Page>(assetQuery({ featured: '1', page_size: '8' })), enabled: !collection && !searching, staleTime: 5 * 60_000 });
  const recentQ = useKeyedAssets(recents, 'recent', !collection && !searching);
  const favQ = useKeyedAssets(favourites, 'fav', !collection && !searching);

  const listing = useInfiniteQuery({
    queryKey: ['assets', 'list', collection, q.trim(), style, color, sort],
    queryFn: ({ pageParam }) => api<Page>(assetQuery({ collection: collection ?? undefined, q: q.trim() || undefined, style: style || undefined, color: color || undefined, sort, page: String(pageParam), page_size: '24' })),
    initialPageParam: 1,
    getNextPageParam: (last, all) => (last.next ? all.length + 1 : undefined),
    enabled: Boolean(collection) || searching,
    staleTime: 60_000,
  });
  const items = (listing.data?.pages.flatMap((p) => p.results) ?? []).filter((a) => !customer || a.asset_type !== 'mockup');
  const orderBy = (list: CreativeAsset[] | undefined, keys: string[]) => keys.map((k) => list?.find((a) => a.key === k)).filter((a): a is CreativeAsset => Boolean(a));

  const insert = (a: CreativeAsset) => {
    if (a.asset_type === 'mockup') {
      onOpenMockup?.((a.data.scene ?? 'wall') as SceneId);
      return;
    }
    const res = insertAsset(a);
    if (res.replacedLayout) toast.success(`Layout applied${res.carriedPhotos ? `, ${res.carriedPhotos} photo${res.carriedPhotos > 1 ? 's' : ''} kept` : ''}. Press Ctrl+Z to undo`);
    else if (res.inserted) toast.success(`${a.name} added. Every part is editable${res.inserted > 1 ? ' (ungroup to edit pieces separately)' : ''}`);
    if (res.skipped.length) toast.message(`Skipped: ${res.skipped.join(', ')}`);
    setRecents(getRecents());
  };
  const fav = (k: string) => setFavourites(toggleFavourite(k));
  const grid = (all: CreativeAsset[]) => { const list = customer ? all.filter((a) => a.asset_type !== 'mockup') : all; return <AssetGrid assets={list} favourites={favourites} onFavourite={fav} onInsert={insert} onPreview={setPreviewing} />; };

  return (
    <div className="space-y-4 p-3" data-testid="assets-panel">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search all assets" aria-label="Search assets" className="h-10 pl-9" />
      </div>

      {collection || searching ? (
        <>
          <div className="flex items-center gap-2">
            {collection && (
              <button type="button" className="grid size-8 place-items-center rounded-full hover:bg-secondary" aria-label="Back to all collections" onClick={() => (setCollection(null), setStyle(''), setColor(''))}>
                <ArrowLeft className="size-4" />
              </button>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{collection ? collections.data?.collections.find((c) => c.key === collection)?.label : `Results for “${q.trim()}”`}</p>
              {collection && <p className="truncate text-[11px] text-muted-foreground">{COLLECTION_HINT[collection]}</p>}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Select value={style} onChange={(e) => setStyle(e.target.value)} aria-label="Style" className="h-9 text-xs">
              <option value="">All styles</option>
              {collections.data?.styles.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/-/g, ' ')}
                </option>
              ))}
            </Select>
            <Select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort" className="h-9 text-xs">
              <option value="featured">Featured</option>
              <option value="popular">Popular</option>
              <option value="new">Newest</option>
              <option value="name">A–Z</option>
            </Select>
          </div>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Colour filter">
            {COLOR_FILTERS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Colour ${c}`}
                aria-pressed={color === c}
                onClick={() => setColor(color === c ? '' : c)}
                className={cn('size-6 rounded-full ring-1 ring-inset ring-black/10', color === c && 'ring-2 ring-accent ring-offset-2')}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          {listing.isLoading ? <p className="text-xs text-muted-foreground">Loading…</p> : items.length ? grid(items) : <p className="text-xs text-muted-foreground">No assets match.</p>}
          {listing.hasNextPage && (
            <Button size="sm" variant="outline" className="w-full" onClick={() => listing.fetchNextPage()} loading={listing.isFetchingNextPage}>
              Load more
            </Button>
          )}
        </>
      ) : (
        <>
          {favourites.length > 0 && favQ.data && (
            <section className="space-y-2">
              <h3 className="text-xs font-semibold">Favourites</h3>
              {grid(orderBy(favQ.data.results, favourites).slice(0, 6))}
            </section>
          )}
          {recents.length > 0 && recentQ.data && (
            <section className="space-y-2">
              <h3 className="text-xs font-semibold">Recently used</h3>
              {grid(orderBy(recentQ.data.results, recents).slice(0, 4))}
            </section>
          )}
          <section className="space-y-2">
            <h3 className="text-xs font-semibold">Collections</h3>
            <ul className="space-y-1.5">
              {collections.data?.collections.filter((c) => !customer || c.key !== 'mockups').map((c) => (
                <li key={c.key}>
                  <button type="button" onClick={() => setCollection(c.key)} className="flex w-full items-center justify-between gap-2 rounded-xl bg-secondary px-3 py-2.5 text-left transition-colors hover:bg-champagne" data-testid={`collection-${c.key}`}>
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold">{c.label}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">{COLLECTION_HINT[c.key]}</span>
                    </span>
                    <span className="shrink-0 rounded-full bg-background px-2 py-0.5 text-[11px] tabular-nums">{c.count}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
          {featured.data && featured.data.results.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-xs font-semibold">Featured</h3>
              {grid(featured.data.results)}
            </section>
          )}
        </>
      )}

      {!customer && (
        <div className="sticky bottom-0 -mx-3 border-t border-border bg-background/95 p-3 backdrop-blur">
          <Button size="sm" variant="outline" className="w-full" disabled={!hasSelection} onClick={() => setSaving(true)}>
            <Plus /> Save selection as asset
          </Button>
        </div>
      )}

      <Dialog open={Boolean(previewing)} onOpenChange={(o) => !o && setPreviewing(null)} title={previewing?.name ?? ''} description={previewing?.description}>
        {previewing && (
          <div className="space-y-4">
            <div className="grid aspect-[4/3] place-items-center rounded-xl bg-secondary p-6">
              <AssetPreview asset={previewing} />
            </div>
            <p className="text-xs text-muted-foreground">
              {TYPE_LABEL[previewing.asset_type]} · {previewing.style} · v{previewing.version}
            </p>
            <Button className="w-full" onClick={() => (insert(previewing), setPreviewing(null))}>
              {previewing.asset_type === 'mockup' ? 'Open mockup preview' : 'Insert into design'}
            </Button>
          </div>
        )}
      </Dialog>
      {saving && <SaveAssetDialog onClose={() => setSaving(false)} onSaved={() => void qc.invalidateQueries({ queryKey: ['assets'] })} />}
    </div>
  );
}

function SaveAssetDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState('');
  const [collection, setCollection] = useState('text-combos');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const data = selectionAsAssetData();
    if (!data || !name.trim()) return;
    setBusy(true);
    try {
      const key = `custom-${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50)}-${Date.now().toString(36)}`;
      await api('/admin/creative-assets/', { method: 'POST', body: { key, name: name.trim(), collection, asset_type: 'elements', style: 'custom', tags: ['custom'], data, status: 'published' } });
      toast.success('Saved to the Assets library');
      onSaved();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Save selection as asset" description="The selected layers become a reusable, editable asset. Photos are not saved, their frames are.">
      <div className="space-y-3">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Asset name" aria-label="Asset name" maxLength={120} />
        <Select value={collection} onChange={(e) => setCollection(e.target.value)} aria-label="Collection">
          <option value="text-combos">Text combinations</option>
          <option value="number-styles">Year number styles</option>
          <option value="vectors">Vector library</option>
          <option value="brutalist">Brutalist & geometric</option>
          <option value="symbols">Symbols & shapes</option>
          <option value="compositions">Layout compositions</option>
        </Select>
        <Button className="w-full" onClick={save} loading={busy} disabled={!name.trim()}>
          Save asset
        </Button>
      </div>
    </Dialog>
  );
}
