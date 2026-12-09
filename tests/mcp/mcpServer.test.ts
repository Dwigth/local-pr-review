import { resolve } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GitFixture } from '../helpers/gitFixture';

const ROOT = resolve(import.meta.dirname, '../..');

/** Runs the real server over stdio, the way Claude Code launches it. */
describe('local-pr-review MCP server (stdio)', () => {
  let repo: GitFixture;
  let client: Client;

  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const result = await client.callTool({ name, arguments: args });
    return { isError: Boolean(result.isError), text: (result.content as Array<{ text: string }>)[0]!.text };
  };

  beforeAll(async () => {
    repo = new GitFixture().write({ 'a.js': 'one\n' }).commit('init').branch('feature/ac').write({ 'a.js': 'one\ntwo\n' }).commit('add two');
    client = new Client({ name: 'test', version: '0' });
    await client.connect(
      new StdioClientTransport({
        command: resolve(ROOT, 'node_modules/.bin/tsx'),
        args: [resolve(ROOT, 'src/mcp/main.ts')],
        cwd: repo.path,
        stderr: 'ignore',
      }),
    );
  }, 30_000);

  afterAll(async () => {
    await client?.close();
    repo?.remove();
  });

  it('lists its tools and the ticket prompt', async () => {
    expect((await client.listTools()).tools.map((tool) => tool.name)).toEqual(['get_pull_request', 'get_file_diffs', 'get_contexts', 'save_contexts']);
    const prompt = await client.getPrompt({ name: 'create_review_contexts', arguments: { ticket: 'AC-1: show two' } });
    expect(JSON.stringify(prompt.messages)).toContain('AC-1: show two');
  });

  it('uses the directory it runs in as the repository', async () => {
    const { isError, text } = await call('get_pull_request');
    expect(isError).toBe(false);
    expect(text).toContain('# Pull request: feature/ac → main');
    expect(text).toContain('- a.js — modified, +1 −0 [new L1-2; old L1]');
  });

  it('checks, saves and reads back contexts', async () => {
    const contexts = [{ title: 'AC-1: show two', description: '[Prints two](a.js#L2)', files: ['a.js'] }];
    const dryRun = await call('save_contexts', { contexts, dry_run: true });
    expect(dryRun.text).toContain('Dry run: checked 1 contexts; nothing was saved.');
    expect(dryRun.text).toContain('No issues found.');

    const saved = await call('save_contexts', { contexts });
    expect(saved.text).toMatch(/^Saved 1 contexts to .*feature%2Fac\.json\.\nReview them at http:\/\/127\.0\.0\.1:\d+\/\?repo=/);
    expect(JSON.parse((await call('get_contexts')).text).contexts).toEqual([{ id: 'ac-1-show-two', ...contexts[0] }]);
  });

  it('returns readable tool errors', async () => {
    expect(await call('get_file_diffs', { paths: ['a.js'], head: 'nope' })).toEqual({ isError: true, text: 'Ref not found: nope' });
  });
});
