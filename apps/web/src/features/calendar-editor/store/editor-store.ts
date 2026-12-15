'use client';

import { cloneDocument, findElement, newId, type DesignDocument, type DesignElement, type DesignPage, type HolidayMark } from '@cal/design-core';
import { create } from 'zustand';
import type { AssetInfo, DesignDetail } from '@/types/api';

const HISTORY_LIMIT = 100;
const COALESCE_MS = 800;

export type SaveStatus = 'saved' | 'dirty' | 'saving' | 'error' | 'conflict' | 'offline';

interface EditorState {
  designId: string | null;
  title: string;
  revision: number;
  doc: DesignDocument | null;
  productName: string;
  variantName: string;
  variantPrice: string;
  isTemplateDraft: boolean;
  assets: Record<string, AssetInfo>;
  holidays: HolidayMark[];
  pageIndex: number;
  selectedId: string | null;
  /** All selected element ids (multi-select / groups); selectedId is the primary one */
  selectedIds: string[];
  clipboard: DesignElement[];
  cropMode: boolean;
  past: DesignDocument[];
  future: DesignDocument[];
  lastCommitKey: string | null;
  lastCommitAt: number;
  gestureBase: DesignDocument | null;
  saveStatus: SaveStatus;
  lastSavedAt: string | null;
  changeCounter: number;

  init: (design: DesignDetail) => void;
  reset: () => void;
  setHolidays: (holidays: HolidayMark[]) => void;
  setPage: (index: number) => void;
  select: (id: string | null, opts?: { additive?: boolean; ignoreGroup?: boolean }) => void;
  selectMany: (ids: string[]) => void;
  /** Make one member of the current multi-selection the "current" element (photo target) without changing the selection. */
  focus: (id: string) => void;
  groupSelection: () => void;
  ungroupSelection: () => void;
  copySelection: () => void;
  paste: () => void;
  duplicateSelection: () => void;
  deleteSelection: () => void;
  moveSelection: (to: 'front' | 'back' | 'forward' | 'backward') => void;
  /** Move one layer (and the rest of its group) so its block starts at `toIndex` (0 = bottom) on the current page. */
  moveLayer: (id: string, toIndex: number) => void;
  setHidden: (id: string, hidden: boolean) => void;
  setCropMode: (on: boolean) => void;
  setTitle: (title: string) => void;
  /** Apply an undoable change. Same coalesceKey within 800ms merges into one history step. */
  commit: (mutate: (doc: DesignDocument) => void, coalesceKey?: string) => void;
  replaceDocument: (doc: DesignDocument) => void;
  updateElement: (id: string, patch: Partial<DesignElement>, coalesceKey?: string) => void;
  beginGesture: () => void;
  gestureUpdate: (id: string, patch: Partial<DesignElement>) => void;
  endGesture: () => void;
  undo: () => void;
  redo: () => void;
  addAssets: (assets: AssetInfo[]) => void;
  removeAsset: (id: string) => void;
  markSaving: () => void;
  markSaved: (revision: number, at: string, stillDirty?: boolean) => void;
  markSaveError: (status: Extract<SaveStatus, 'error' | 'conflict' | 'offline'>) => void;
}

function patchElement(doc: DesignDocument, id: string, patch: Partial<DesignElement>) {
  const found = findElement(doc, id);
  if (!found) return;
  const page = doc.pages[found.pageIndex] as DesignPage;
  page.elements = page.elements.map((el) => (el.id === id ? ({ ...el, ...patch } as DesignElement) : el));
}

const initial = {
  designId: null,
  title: '',
  revision: 0,
  doc: null,
  productName: '',
  variantName: '',
  variantPrice: '0',
  isTemplateDraft: false,
  assets: {},
  holidays: [],
  pageIndex: 0,
  selectedId: null,
  selectedIds: [] as string[],
  clipboard: [] as DesignElement[],
  cropMode: false,
  past: [],
  future: [],
  lastCommitKey: null,
  lastCommitAt: 0,
  gestureBase: null,
  saveStatus: 'saved' as SaveStatus,
  lastSavedAt: null,
  changeCounter: 0,
};

export const useEditor = create<EditorState>((set, get) => ({
  ...initial,

  init: (design) =>
    set({
      ...initial,
      designId: design.id,
      title: design.title,
      revision: design.revision,
      doc: design.document,
      productName: design.product?.name ?? '',
      variantName: design.variant?.name ?? '',
      variantPrice: design.variant?.price ?? '0',
      isTemplateDraft: design.is_template_draft,
      assets: design.assets,
      lastSavedAt: design.updated_at,
    }),

  reset: () => set({ ...initial }),
  setHolidays: (holidays) => set({ holidays }),
  setPage: (index) => {
    const doc = get().doc;
    if (!doc) return;
    set({ pageIndex: Math.max(0, Math.min(doc.pages.length - 1, index)), selectedId: null, selectedIds: [], cropMode: false });
  },
  select: (id, opts = {}) =>
    set((s) => {
      if (!id) return { selectedId: null, selectedIds: [], cropMode: false };
      const page = s.doc?.pages[s.pageIndex];
      const el = page?.elements.find((e) => e.id === id);
      const members = !opts.ignoreGroup && el?.groupId ? page!.elements.filter((e) => e.groupId === el.groupId).map((e) => e.id) : [id];
      let ids = members;
      if (opts.additive) {
        const has = members.every((m) => s.selectedIds.includes(m));
        ids = has ? s.selectedIds.filter((x) => !members.includes(x)) : Array.from(new Set([...s.selectedIds, ...members]));
      }
      return { selectedId: ids.includes(id) ? id : ids[ids.length - 1] ?? null, selectedIds: ids, cropMode: id && s.selectedId === id && ids.length === 1 ? s.cropMode : false };
    }),
  selectMany: (ids) => set({ selectedIds: ids, selectedId: ids[ids.length - 1] ?? null, cropMode: false }),
  focus: (id) => set((s) => (s.selectedIds.includes(id) ? { selectedId: id, cropMode: false } : {})),
  groupSelection: () => {
    const ids = get().selectedIds;
    if (ids.length < 2) return;
    const gid = newId('grp');
    get().commit((d) => d.pages.forEach((p) => p.elements.forEach((e) => ids.includes(e.id) && (e.groupId = gid))));
  },
  ungroupSelection: () => {
    const ids = get().selectedIds;
    get().commit((d) => d.pages.forEach((p) => p.elements.forEach((e) => ids.includes(e.id) && (e.groupId = null))));
  },
  copySelection: () => {
    const { doc, pageIndex, selectedIds } = get();
    const els = doc?.pages[pageIndex]?.elements.filter((e) => selectedIds.includes(e.id)) ?? [];
    set({ clipboard: structuredClone(els) });
  },
  paste: () => {
    const { clipboard, pageIndex } = get();
    if (!clipboard.length) return;
    const gidMap = new Map<string, string>();
    const copies = clipboard.map((e) => ({
      ...structuredClone(e),
      id: newId(e.type.slice(0, 3)),
      x: e.x + 5,
      y: e.y + 5,
      name: e.name.startsWith('user:') ? e.name : `user:${e.name}`,
      groupId: e.groupId ? gidMap.get(e.groupId) ?? (gidMap.set(e.groupId, newId('grp')), gidMap.get(e.groupId)!) : null,
    })) as DesignElement[];
    get().commit((d) => d.pages[pageIndex]?.elements.push(...copies));
    set({ clipboard: copies, selectedIds: copies.map((c) => c.id), selectedId: copies[copies.length - 1]?.id ?? null });
  },
  duplicateSelection: () => {
    get().copySelection();
    get().paste();
  },
  deleteSelection: () => {
    const ids = get().selectedIds;
    if (!ids.length) return;
    get().commit((d) => d.pages.forEach((p) => (p.elements = p.elements.filter((e) => !ids.includes(e.id) || e.locked))));
    set({ selectedIds: [], selectedId: null });
  },
  moveLayer: (id, toIndex) => {
    const { pageIndex } = get();
    const page = get().doc?.pages[pageIndex];
    const el = page?.elements.find((e) => e.id === id);
    if (!page || !el) return;
    const inBlock = (e: DesignElement) => e.id === id || (Boolean(el.groupId) && e.groupId === el.groupId);
    const block = page.elements.filter(inBlock);
    const rest = page.elements.filter((e) => !inBlock(e));
    // toIndex counts positions in the full list; translate to a position among the remaining layers
    const before = page.elements.slice(0, Math.max(0, toIndex)).filter((e) => !inBlock(e)).length;
    const next = [...rest.slice(0, before), ...block, ...rest.slice(before)];
    if (next.every((e, i) => e.id === page.elements[i]?.id)) return; // no change: no history step
    get().commit((d) => {
      const p = d.pages[pageIndex];
      if (p) p.elements = next.map((e) => p.elements.find((x) => x.id === e.id)!);
    });
  },
  moveSelection: (to) => {
    const { selectedIds, pageIndex } = get();
    get().commit((d) => {
      const page = d.pages[pageIndex];
      if (!page) return;
      const sel = page.elements.filter((e) => selectedIds.includes(e.id));
      const rest = page.elements.filter((e) => !selectedIds.includes(e.id));
      if (to === 'front') page.elements = [...rest, ...sel];
      else if (to === 'back') page.elements = [...sel, ...rest];
      else {
        const els = [...page.elements];
        const idxs = els.map((e, i) => (selectedIds.includes(e.id) ? i : -1)).filter((i) => i >= 0);
        const order = to === 'forward' ? [...idxs].reverse() : idxs;
        for (const i of order) {
          const j = to === 'forward' ? i + 1 : i - 1;
          if (j < 0 || j >= els.length || selectedIds.includes(els[j]!.id)) continue;
          [els[i], els[j]] = [els[j]!, els[i]!];
        }
        page.elements = els;
      }
    });
  },
  setHidden: (id, hidden) => get().commit((d) => d.pages.forEach((p) => p.elements.forEach((e) => e.id === id && (e.hidden = hidden)))),
  setCropMode: (on) => set({ cropMode: on }),
  setTitle: (title) => {
    set({ title });
    get().commit((d) => {
      d.meta.title = title.slice(0, 120);
    }, 'title');
  },

  commit: (mutate, coalesceKey) => {
    const { doc, past, lastCommitKey, lastCommitAt } = get();
    if (!doc) return;
    const next = cloneDocument(doc);
    mutate(next);
    const now = Date.now();
    const merge = coalesceKey && coalesceKey === lastCommitKey && now - lastCommitAt < COALESCE_MS;
    set((s) => ({
      doc: next,
      past: merge ? past : [...past, doc].slice(-HISTORY_LIMIT),
      future: [],
      lastCommitKey: coalesceKey ?? null,
      lastCommitAt: now,
      saveStatus: s.saveStatus === 'conflict' ? 'conflict' : 'dirty',
      changeCounter: s.changeCounter + 1,
    }));
  },

  replaceDocument: (doc) => get().commit((d) => Object.assign(d, cloneDocument(doc))),

  updateElement: (id, patch, coalesceKey) => get().commit((d) => patchElement(d, id, patch), coalesceKey ? `${id}:${coalesceKey}` : undefined),

  beginGesture: () => set((s) => ({ gestureBase: s.doc })),
  gestureUpdate: (id, patch) => {
    const doc = get().doc;
    if (!doc) return;
    const next = cloneDocument(doc);
    patchElement(next, id, patch);
    set({ doc: next });
  },
  endGesture: () => {
    const { gestureBase, doc, past } = get();
    if (!gestureBase || !doc || gestureBase === doc) {
      set({ gestureBase: null });
      return;
    }
    set((s) => ({
      past: [...past, gestureBase].slice(-HISTORY_LIMIT),
      future: [],
      gestureBase: null,
      lastCommitKey: null,
      saveStatus: s.saveStatus === 'conflict' ? 'conflict' : 'dirty',
      changeCounter: s.changeCounter + 1,
    }));
  },

  undo: () => {
    const { past, doc, future } = get();
    const prev = past[past.length - 1];
    if (!prev || !doc) return;
    set((s) => ({
      doc: prev,
      past: past.slice(0, -1),
      future: [doc, ...future].slice(0, HISTORY_LIMIT),
      selectedId: null,
      selectedIds: [],
      cropMode: false,
      lastCommitKey: null,
      saveStatus: s.saveStatus === 'conflict' ? 'conflict' : 'dirty',
      changeCounter: s.changeCounter + 1,
    }));
  },

  redo: () => {
    const { past, doc, future } = get();
    const next = future[0];
    if (!next || !doc) return;
    set((s) => ({
      doc: next,
      past: [...past, doc],
      future: future.slice(1),
      selectedId: null,
      selectedIds: [],
      lastCommitKey: null,
      saveStatus: s.saveStatus === 'conflict' ? 'conflict' : 'dirty',
      changeCounter: s.changeCounter + 1,
    }));
  },

  addAssets: (assets) => set((s) => ({ assets: { ...s.assets, ...Object.fromEntries(assets.map((a) => [a.id, a])) } })),
  removeAsset: (id) =>
    set((s) => {
      const next = { ...s.assets };
      delete next[id];
      return { assets: next };
    }),

  markSaving: () => set({ saveStatus: 'saving' }),
  markSaved: (revision, at, stillDirty = false) => set({ revision, lastSavedAt: at, saveStatus: stillDirty ? 'dirty' : 'saved' }),
  markSaveError: (status) => set({ saveStatus: status }),
}));

export function selectedElement(state: Pick<EditorState, 'doc' | 'selectedId'>): DesignElement | null {
  if (!state.doc || !state.selectedId) return null;
  return findElement(state.doc, state.selectedId)?.element ?? null;
}
