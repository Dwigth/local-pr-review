import { existsSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppServer } from '../../src/server/AppServer';
import type { ContextsResponse } from '../../src/types';
import { GitFixture } from '../helpers/gitFixture';

describe('/api/pull/contexts', () => {
  let repo: GitFixture;
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    repo = new GitFixture().write({ 'a.txt': 'one\n' }).commit('init').branch('feature/ac').write({ 'a.txt': 'two\n' }).commit('change');
    const app = new AppServer({ host: '127.0.0.1', port: 0, defaultRepoPath: repo.path, clientDistPath: join(repo.path, 'no-dist') });
    server = app.handler.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/pull/contexts`;
  });

  afterAll(() => {
    server?.close();
    repo?.remove();
  });

  const put = (head: string, body: string) =>
    fetch(`${baseUrl}?head=${encodeURIComponent(head)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body });

  it('starts empty, then returns what was saved', async () => {
    const empty = (await (await fetch(`${baseUrl}?head=feature/ac`)).json()) as ContextsResponse;
    expect(empty.contexts).toEqual([]);

    const response = await put('feature/ac', JSON.stringify({ contexts: [{ title: 'AC-1', description: 'x', files: ['a.txt'] }] }));
    expect(response.status).toBe(200);
    const saved = (await response.json()) as ContextsResponse;
    expect(saved.contexts).toEqual([{ id: 'ac-1', title: 'AC-1', description: 'x', files: ['a.txt'] }]);

    const loaded = (await (await fetch(`${baseUrl}?head=feature/ac`)).json()) as ContextsResponse;
    expect(loaded.contexts).toEqual(saved.contexts);
  });

  it('stores contexts inside the git directory, never in the working tree', async () => {
    await put('feature/ac', JSON.stringify({ contexts: [] }));
    expect(existsSync(join(repo.path, '.git', 'local-pr-review', 'contexts', 'feature%2Fac.json'))).toBe(true);
    expect(repo.git('status', '--porcelain')).toBe('');
  });

  it('rejects malformed JSON, invalid contexts, missing head and unknown refs', async () => {
    expect((await put('feature/ac', '{bad')).status).toBe(400);
    expect((await put('feature/ac', JSON.stringify({ contexts: [{ files: [] }] }))).status).toBe(400);
    expect((await fetch(baseUrl)).status).toBe(400);
    const unknown = await fetch(`${baseUrl}?head=does-not-exist`);
    expect(unknown.status).toBe(404);
    expect(await unknown.json()).toEqual({ error: 'Ref not found: does-not-exist' });
  });
});
