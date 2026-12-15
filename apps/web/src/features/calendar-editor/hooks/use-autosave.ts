'use client';

import type { DesignDocument } from '@cal/design-core';
import { useCallback, useEffect, useRef } from 'react';
import { api, ApiError } from '@/lib/api';
import { useEditor } from '../store/editor-store';

const DEBOUNCE_MS = 1500;
const BACKUP_PREFIX = 'design-backup:';

export interface LocalBackup {
  revision: number;
  savedAt: number;
  doc: DesignDocument;
}

export function readBackup(designId: string): LocalBackup | null {
  try {
    const raw = localStorage.getItem(BACKUP_PREFIX + designId);
    return raw ? (JSON.parse(raw) as LocalBackup) : null;
  } catch {
    return null;
  }
}

export function clearBackup(designId: string) {
  try {
    localStorage.removeItem(BACKUP_PREFIX + designId);
  } catch {
    /* storage unavailable */
  }
}

function writeBackup(designId: string, backup: LocalBackup) {
  try {
    localStorage.setItem(BACKUP_PREFIX + designId, JSON.stringify(backup));
  } catch {
    /* quota exceeded or private mode, the server copy remains the source of truth */
  }
}

/**
 * Debounced server autosave with optimistic concurrency. The server is the source of
 * truth; a local backup only protects unsaved edits against tab crashes / offline.
 */
export function useAutosave() {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef<Promise<boolean> | null>(null);
  const retryDelay = useRef(2000);

  const saveNow = useCallback(async (opts: { force?: boolean } = {}): Promise<boolean> => {
    if (inFlight.current) await inFlight.current;
    const state = useEditor.getState();
    if (!state.designId || !state.doc) return false;
    if (!opts.force && (state.saveStatus === 'saved' || state.saveStatus === 'conflict')) return state.saveStatus === 'saved';
    const counter = state.changeCounter;
    const run = (async () => {
      state.markSaving();
      try {
        const res = await api<{ revision: number; updatedAt: string }>(`/designs/${state.designId}/`, {
          method: 'PUT',
          body: { document: state.doc, base_revision: state.revision, title: state.title || undefined },
        });
        const stillDirty = useEditor.getState().changeCounter !== counter;
        useEditor.getState().markSaved(res.revision, res.updatedAt, stillDirty);
        retryDelay.current = 2000;
        if (!stillDirty) clearBackup(state.designId!);
        return true;
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) useEditor.getState().markSaveError('conflict');
        else if (err instanceof ApiError && err.status === 0) useEditor.getState().markSaveError('offline');
        else useEditor.getState().markSaveError(err instanceof ApiError && err.status >= 500 ? 'offline' : 'error');
        return false;
      }
    })();
    inFlight.current = run;
    const ok = await run;
    inFlight.current = null;
    return ok;
  }, []);

  useEffect(() => {
    const unsub = useEditor.subscribe((state, prev) => {
      if (state.changeCounter === prev.changeCounter || !state.designId || !state.doc) return;
      writeBackup(state.designId, { revision: state.revision, savedAt: Date.now(), doc: state.doc });
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void saveNow(), DEBOUNCE_MS);
    });
    return () => {
      unsub();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [saveNow]);

  // Retry transient failures with backoff
  useEffect(() => {
    return useEditor.subscribe((state, prev) => {
      if ((state.saveStatus === 'offline' || state.saveStatus === 'error') && state.saveStatus !== prev.saveStatus) {
        const delay = retryDelay.current;
        retryDelay.current = Math.min(delay * 2, 60_000);
        setTimeout(() => {
          if (['offline', 'error'].includes(useEditor.getState().saveStatus)) void saveNow({ force: true });
        }, delay);
      }
    });
  }, [saveNow]);

  // Flush on tab hide; warn before leaving with unsaved edits
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden' && useEditor.getState().saveStatus === 'dirty') void saveNow();
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      const s = useEditor.getState().saveStatus;
      if (s === 'dirty' || s === 'saving' || s === 'offline') {
        e.preventDefault();
      }
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('beforeunload', onBeforeUnload);
    const onOnline = () => void saveNow({ force: true });
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('online', onOnline);
    };
  }, [saveNow]);

  return { saveNow };
}
