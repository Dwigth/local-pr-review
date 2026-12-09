import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HttpError } from '../../src/server/errors/HttpError';
import { ContextStore } from '../../src/server/models/ContextStore';

describe('ContextStore.validate', () => {
  it('derives ids from titles and keeps given ids unique', () => {
    const { contexts } = ContextStore.validate({
      contexts: [
        { title: 'AC-1: Válidación de entrada', files: [] },
        { title: 'AC-1: Válidación de entrada', files: [] },
        { id: 'custom', title: 'Other', files: [] },
        { id: 'custom', title: 'Again', files: [] },
      ],
    });
    expect(contexts.map((context) => context.id)).toEqual(['ac-1-validacion-de-entrada', 'ac-1-validacion-de-entrada-2', 'custom', 'custom-2']);
  });

  it('trims titles and paths, drops empty and duplicate paths, and defaults the description', () => {
    const { contexts } = ContextStore.validate({ contexts: [{ title: '  T  ', files: [' a.ts ', 'a.ts', '', 'b.ts'] }] });
    expect(contexts[0]).toEqual({ id: 't', title: 'T', description: '', files: ['a.ts', 'b.ts'] });
  });

  it.each([
    [null, 'Expected an object with a "contexts" array'],
    [{ contexts: {} }, 'Expected an object with a "contexts" array'],
    [{ contexts: ['x'] }, 'contexts[0] must be an object'],
    [{ contexts: [{ title: ' ', files: [] }] }, 'contexts[0].title is required'],
    [{ contexts: [{ title: 'T' }] }, 'contexts[0].files must be an array of paths'],
    [{ contexts: [{ title: 'T', files: [1] }] }, 'contexts[0].files[0] must be a string'],
    [{ contexts: [{ title: 'T', description: 3, files: [] }] }, 'contexts[0].description must be a string'],
    [{ contexts: [{ title: 'x'.repeat(201), files: [] }] }, 'contexts[0].title is longer than 200 characters'],
  ])('rejects invalid input %#', (input, message) => {
    expect(() => ContextStore.validate(input)).toThrow(message);
    try {
      ContextStore.validate(input);
    } catch (error) {
      expect(error).toBeInstanceOf(HttpError);
      expect((error as HttpError).status).toBe(400);
    }
  });

  it('limits the number of contexts', () => {
    const contexts = Array.from({ length: 201 }, (_, index) => ({ title: `C${index}`, files: [] }));
    expect(() => ContextStore.validate({ contexts })).toThrow('At most 200 contexts are allowed');
  });
});

describe('ContextStore persistence', () => {
  let gitDir: string;
  let store: ContextStore;

  beforeEach(() => {
    gitDir = mkdtempSync(join(tmpdir(), 'context-store-'));
    store = new ContextStore(gitDir);
  });

  afterEach(() => rmSync(gitDir, { recursive: true, force: true }));

  it('returns an empty list when nothing was saved', async () => {
    const result = await store.read('feature/x');
    expect(result).toMatchObject({ head: 'feature/x', updatedAt: null, contexts: [] });
    expect(result.storagePath).toBe(join(gitDir, 'local-pr-review', 'contexts', 'feature%2Fx.json'));
  });

  it('writes a versioned document and reads it back', async () => {
    const written = await store.write('feature/x', { contexts: [{ title: 'AC-1', description: 'Done', files: ['a.ts'] }] });
    expect(written.updatedAt).not.toBeNull();
    const document = JSON.parse(readFileSync(written.storagePath, 'utf8'));
    expect(document).toMatchObject({ version: 1, head: 'feature/x', contexts: [{ id: 'ac-1', title: 'AC-1' }] });
    expect(await store.read('feature/x')).toEqual(written);
  });

  it('keeps branches apart', async () => {
    await store.write('a', { contexts: [{ title: 'A', files: [] }] });
    expect((await store.read('b')).contexts).toEqual([]);
  });

  it('reports a corrupted file as a client error', async () => {
    const path = join(gitDir, 'local-pr-review', 'contexts', 'main.json');
    mkdirSync(join(gitDir, 'local-pr-review', 'contexts'), { recursive: true });
    writeFileSync(path, '{ nope');
    await expect(store.read('main')).rejects.toMatchObject({ status: 400 });
  });
});
