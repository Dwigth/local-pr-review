import { describe, expect, it, vi } from 'vitest';
import { ContextController } from '../../src/client/controllers/ContextController';
import type { ContextApi } from '../../src/client/models/ContextApi';
import type { ContextsResponse, ContextsUpdate, ReviewContext } from '../../src/types';

const AC1: ReviewContext = { id: 'ac-1', title: 'AC-1', description: '', files: ['a.ts'] };

/** In-memory API that assigns ids like the server does. */
function fakeApi(initial: ReviewContext[] = [AC1]) {
  let stored = initial;
  const response = (): ContextsResponse => ({ head: 'feature', storagePath: '/repo/.git/x.json', updatedAt: null, contexts: stored });
  const api = {
    list: vi.fn(async () => response()),
    replace: vi.fn(async (_repo: string, _head: string, update: ContextsUpdate) => {
      stored = update.contexts.map((context, index) => ({ ...context, id: context.id ?? `new-${index}` }));
      return response();
    }),
  };
  return { api, controller: new ContextController(api as unknown as ContextApi) };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('ContextController', () => {
  it('loads once per repo and branch', async () => {
    const { api, controller } = fakeApi();
    controller.load('/repo', 'feature');
    controller.load('/repo', 'feature');
    await settle();
    expect(api.list).toHaveBeenCalledTimes(1);
    expect(controller.state).toMatchObject({ status: 'ready', contexts: [AC1], storagePath: '/repo/.git/x.json' });

    controller.load('/repo', 'other');
    await settle();
    expect(api.list).toHaveBeenLastCalledWith('/repo', 'other');
  });

  it('retries after a failed load and exposes the error', async () => {
    const { api, controller } = fakeApi();
    api.list.mockRejectedValueOnce(new Error('boom'));
    controller.load('/repo', 'feature');
    await settle();
    expect(controller.state).toMatchObject({ status: 'error', error: 'boom' });
    controller.load('/repo', 'feature');
    await settle();
    expect(controller.state.status).toBe('ready');
  });

  it('creates and edits contexts through drafts', async () => {
    const { api, controller } = fakeApi();
    controller.load('/repo', 'feature');
    await settle();

    controller.openNew(['b.ts']);
    expect(await controller.saveDraft({ ...controller.state.draft!, title: ' AC-2 ', description: ' text ' })).toBe(true);
    expect(api.replace).toHaveBeenLastCalledWith('/repo', 'feature', {
      contexts: [AC1, { title: 'AC-2', description: 'text', files: ['b.ts'] }],
    });
    expect(controller.state.draft).toBeNull();

    controller.openEdit(controller.state.contexts[0]!);
    await controller.saveDraft({ ...controller.state.draft!, title: 'AC-1 renamed' });
    expect(controller.state.contexts[0]).toMatchObject({ id: 'ac-1', title: 'AC-1 renamed' });
  });

  it('keeps the draft open and shows the error when saving fails', async () => {
    const { api, controller } = fakeApi();
    api.replace.mockRejectedValueOnce(new Error('contexts[0].title is required'));
    controller.openNew();
    expect(await controller.saveDraft(controller.state.draft!)).toBe(false);
    expect(controller.state).toMatchObject({ saving: false, error: 'contexts[0].title is required' });
    expect(controller.state.draft).not.toBeNull();
  });

  it('removes contexts', async () => {
    const { controller } = fakeApi();
    controller.load('/repo', 'feature');
    await settle();
    await controller.remove('ac-1');
    expect(controller.state.contexts).toEqual([]);
  });

  it('imports JSON documents or bare arrays and rejects invalid JSON locally', async () => {
    const { api, controller } = fakeApi([]);
    controller.setJsonEditorOpen(true);
    expect(await controller.importJson('{ nope')).toBe(false);
    expect(controller.state.error).toMatch(/^Invalid JSON/);
    expect(api.replace).not.toHaveBeenCalled();

    expect(await controller.importJson(JSON.stringify([{ title: 'T', files: [] }]))).toBe(true);
    expect(controller.state.jsonEditorOpen).toBe(false);
    expect(JSON.parse(controller.exportJson())).toEqual({ contexts: [{ id: 'new-0', title: 'T', files: [] }] });
  });

  it('toggles pinned references and tracks hover', () => {
    const { controller } = fakeApi();
    controller.togglePin('k:0');
    expect(controller.state.pinnedReference).toBe('k:0');
    controller.togglePin('k:1');
    expect(controller.state.pinnedReference).toBe('k:1');
    controller.togglePin('k:1');
    expect(controller.state.pinnedReference).toBeNull();
    controller.hoverReference('k:2');
    expect(controller.state.hoveredReference).toBe('k:2');
  });
});
