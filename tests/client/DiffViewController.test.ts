import { describe, expect, it } from 'vitest';
import { DiffViewController } from '../../src/client/controllers/DiffViewController';
import type { BrowserStorage } from '../../src/client/models/BrowserStorage';

function memoryStorage(seed: Record<string, unknown> = {}) {
  const data = new Map(Object.entries(seed));
  return {
    data,
    read: <T>(key: string, fallback: T) => (data.has(key) ? (data.get(key) as T) : fallback),
    write: <T>(key: string, value: T) => void data.set(key, value),
  };
}

describe('DiffViewController context support', () => {
  it('persists the file grouping', () => {
    const storage = memoryStorage();
    const controller = new DiffViewController(storage as unknown as BrowserStorage);
    expect(controller.state.grouping).toBe('tree');
    controller.setGrouping('context');
    expect(storage.data.get('file-grouping')).toBe('context');
    expect(new DiffViewController(storage as unknown as BrowserStorage).state.grouping).toBe('context');
  });

  it('show() expands a collapsed file and renders it even if large', () => {
    const controller = new DiffViewController(memoryStorage() as unknown as BrowserStorage);
    controller.toggleViewed('a.ts');
    expect(controller.state.collapsed.has('a.ts')).toBe(true);
    controller.show('a.ts');
    expect(controller.state.collapsed.has('a.ts')).toBe(false);
    expect(controller.state.revealed.has('a.ts')).toBe(true);
    expect(controller.state.viewed.has('a.ts')).toBe(true);
  });

  it('remembers which context section the active file belongs to', () => {
    const controller = new DiffViewController(memoryStorage() as unknown as BrowserStorage);
    controller.setActive('a.ts', 'context-ac-2');
    expect(controller.state).toMatchObject({ activePath: 'a.ts', activeSection: 'context-ac-2' });
    controller.setActive('b.ts');
    expect(controller.state).toMatchObject({ activePath: 'b.ts', activeSection: null });
  });
});
