import { buildTemplateDocument, pageSpecFor, TEMPLATE_PRESETS } from '@cal/design-core';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DesignDetail } from '@/types/api';
import { useEditor } from './editor-store';

function design(): DesignDetail {
  const doc = buildTemplateDocument(TEMPLATE_PRESETS[0]!, 'A4P', pageSpecFor('A4P'));
  return {
    id: 'd1',
    title: 'Test',
    status: 'draft',
    revision: 3,
    product_name: 'Classic',
    product_slug: 'classic',
    variant_name: 'A4',
    thumbnail_url: null,
    created_at: '',
    updated_at: '',
    document: doc,
    product: { id: 1, slug: 'classic', name: 'Classic', type: 'classic_wall' },
    variant: { id: 1, name: 'A4', formatCode: 'A4P', price: '799', page: doc.page },
    assets: {},
    is_template_draft: false,
    kind: 'customer',
    category: 'calendar',
  };
}

describe('editor store', () => {
  beforeEach(() => useEditor.getState().init(design()));

  it('commits changes, marks dirty and supports undo/redo', () => {
    const s = useEditor.getState();
    s.commit((d) => void (d.calendar.weekStart = 0));
    expect(useEditor.getState().doc?.calendar.weekStart).toBe(0);
    expect(useEditor.getState().saveStatus).toBe('dirty');
    useEditor.getState().undo();
    expect(useEditor.getState().doc?.calendar.weekStart).toBe(1);
    useEditor.getState().redo();
    expect(useEditor.getState().doc?.calendar.weekStart).toBe(0);
  });

  it('coalesces rapid edits with the same key into one undo step', () => {
    const el = useEditor.getState().doc!.pages[1]!.elements.find((e) => e.type === 'text')!;
    for (let size = 20; size < 30; size++) useEditor.getState().updateElement(el.id, { fontSize: size } as never, 'size');
    expect(useEditor.getState().past).toHaveLength(1);
    useEditor.getState().undo();
    const restored = useEditor.getState().doc!.pages[1]!.elements.find((e) => e.id === el.id);
    expect(restored && restored.type === 'text' && restored.fontSize).toBe(el.type === 'text' ? el.fontSize : -1);
  });

  it('records a gesture as a single history entry', () => {
    const img = useEditor.getState().doc!.pages[1]!.elements.find((e) => e.type === 'image')!;
    const s = useEditor.getState();
    s.beginGesture();
    for (let i = 1; i <= 5; i++) s.gestureUpdate(img.id, { x: img.x + i } as never);
    s.endGesture();
    expect(useEditor.getState().past).toHaveLength(1);
    expect(useEditor.getState().changeCounter).toBe(1);
  });

  it('keeps dirty status when edits happen during a save', () => {
    useEditor.getState().commit((d) => void (d.meta.title = 'x'));
    useEditor.getState().markSaving();
    useEditor.getState().markSaved(4, 'now', true);
    expect(useEditor.getState().saveStatus).toBe('dirty');
    expect(useEditor.getState().revision).toBe(4);
  });

  describe('moveLayer', () => {
    const ids = () => useEditor.getState().doc!.pages[0]!.elements.map((e) => e.id);
    const withLayers = (n: number) => {
      useEditor.getState().commit((d) => {
        const base = d.pages[0]!.elements[0]!;
        d.pages[0]!.elements = Array.from({ length: n }, (_, i) => ({ ...structuredClone(base), id: `L${i}`, groupId: null }));
      });
    };

    it('moves a layer up, down, to the front and to the back', () => {
      withLayers(4); // bottom → top: L0 L1 L2 L3
      useEditor.getState().moveLayer('L1', 3); // one up (Alt+↑ uses index + 2)
      expect(ids()).toEqual(['L0', 'L2', 'L1', 'L3']);
      useEditor.getState().moveLayer('L1', 1); // one down (index - 1)
      expect(ids()).toEqual(['L0', 'L1', 'L2', 'L3']);
      useEditor.getState().moveLayer('L0', 4); // front
      expect(ids()).toEqual(['L1', 'L2', 'L3', 'L0']);
      useEditor.getState().moveLayer('L0', 0); // back
      expect(ids()).toEqual(['L0', 'L1', 'L2', 'L3']);
    });

    it('keeps a group together and in order', () => {
      withLayers(5);
      useEditor.getState().commit((d) => {
        for (const e of d.pages[0]!.elements) if (e.id === 'L0' || e.id === 'L1') e.groupId = 'g';
      });
      useEditor.getState().moveLayer('L1', 5);
      expect(ids()).toEqual(['L2', 'L3', 'L4', 'L0', 'L1']);
    });

    it('is one undo step and a no-op move adds no history', () => {
      withLayers(3);
      const before = useEditor.getState().past.length;
      useEditor.getState().moveLayer('L2', 3); // already on top
      expect(useEditor.getState().past.length).toBe(before);
      useEditor.getState().moveLayer('L2', 0);
      expect(ids()).toEqual(['L2', 'L0', 'L1']);
      useEditor.getState().undo();
      expect(ids()).toEqual(['L0', 'L1', 'L2']);
    });
  });
});
