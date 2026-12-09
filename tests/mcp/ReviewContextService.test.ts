import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ReviewContextService } from '../../src/mcp/ReviewContextService';
import { RepositoryRegistry } from '../../src/server/models/RepositoryRegistry';
import { GitFixture } from '../helpers/gitFixture';

const OLD = ['export function add(a, b) {', '  return a + b;', '}', '', 'export function sub(a, b) {', '  return a - b;', '}', ''].join('\n');
const NEW = ['export function add(a, b) {', '  if (typeof a !== "number") throw new TypeError();', '  return a + b;', '}', '', 'export function mul(a, b) {', '  return a * b;', '}', ''].join('\n');

describe('ReviewContextService', () => {
  let repo: GitFixture;
  let service: ReviewContextService;

  beforeAll(() => {
    repo = new GitFixture()
      .write({ 'src/math.js': OLD, 'README.md': '# demo\n' })
      .commit('init')
      .branch('feature/ac')
      .write({ 'src/math.js': NEW, 'src/math.test.js': 'test();\n', 'package.json': '{}\n' })
      .commit('work');
    service = new ReviewContextService(new RepositoryRegistry(repo.path), repo.path);
  });

  afterAll(() => repo.remove());

  it('defaults head to the checked-out branch and base to main', async () => {
    expect(await service.resolve({})).toEqual({ repo: repo.path, base: 'main', head: 'feature/ac' });
    await expect(service.resolve({ head: 'main' })).rejects.toThrow('base and head are both "main"');
  });

  it('summarizes the pull request with the line ranges visible in the diff', async () => {
    const text = await service.describePullRequest({});
    expect(text).toContain('# Pull request: feature/ac → main');
    expect(text).toMatch(/^- [0-9a-f]{7} work$/m);
    expect(text).toMatch(/- src\/math\.js — modified, \+3 −2 \[new L1-8; old L1-7\]/);
    expect(text).toContain('- src/math.test.js — added, +1 −0 [new L1]');
    expect(text).toContain('Existing review contexts: 0');
  });

  it('renders diffs with old and new line numbers to cite', async () => {
    const text = await service.describeFiles({}, ['src/math.js', 'missing.js']);
    expect(text).toContain('    6       -   return a - b;');
    expect(text).toContain('          6 + export function mul(a, b) {');
    expect(text).toContain('## missing.js\nNot changed in this pull request.');
  });

  it('reports references and files the review app could not show', async () => {
    const result = await service.saveContexts(
      {},
      {
        contexts: [
          {
            title: 'AC-1',
            files: ['src/math.js', 'docs/none.md'],
            description: '[Type check](src/math.js#L2) [too far](src/math.js#L40-L42) [partial](src/math.js#L7-L12) [elsewhere](src/math.test.js) [ghost](x.js#L1)',
          },
        ],
      },
      { dryRun: true },
    );
    expect(result.saved).toBe(false);
    const messages = result.issues.map((issue) => `${issue.level}: ${issue.message}`);
    expect(messages).toEqual([
      'warning: File "docs/none.md" is not changed in this pull request.',
      'warning: Reference "too far" → src/math.js, lines 40–42: those lines are not in the diff, so the arrow will point at the file header. Visible new lines: 1-8.',
      'info: Reference "partial" → src/math.js, lines 7–12: only lines 7-8 are in the diff.',
      'info: Reference "elsewhere" → src/math.test.js: the file is not in this context\'s file list.',
      'warning: Reference "ghost" → x.js, line 1: the file is not changed in this pull request.',
      'info: Files in no context (shown under "Files without context"): package.json, src/math.test.js.',
    ]);
    expect((await service.getContexts({})).contexts).toEqual([]);
  });

  it('refuses invalid contexts without saving', async () => {
    const result = await service.saveContexts({}, { contexts: [{ title: ' ', description: '', files: [] }] });
    expect(result).toMatchObject({ saved: false, issues: [{ level: 'error', message: 'contexts[0].title is required' }] });
  });

  it('saves, then upserts by id keeping contexts it was not given', async () => {
    const first = await service.saveContexts({}, {
      contexts: [
        { title: 'AC-1', description: '[check](src/math.js#L2)', files: ['src/math.js'] },
        { title: 'AC-2', description: '[mul](src/math.js#L6-L8)', files: ['src/math.js', 'src/math.test.js'] },
      ],
    });
    expect(first.saved).toBe(true);
    expect(first.storagePath).toContain('feature%2Fac.json');

    await service.saveContexts({}, { contexts: [{ id: 'ac-2', title: 'AC-2 (edited)', description: 'x', files: ['package.json'] }, { title: 'AC-3', description: '', files: ['README.md'] }] }, { mode: 'upsert' });
    const stored = (await service.getContexts({})).contexts;
    expect(stored.map((context) => [context.id, context.title])).toEqual([
      ['ac-1', 'AC-1'],
      ['ac-2', 'AC-2 (edited)'],
      ['ac-3', 'AC-3'],
    ]);
    expect(repo.git('status', '--porcelain')).toBe('');
  });

  it('builds the link to the review app', () => {
    expect(ReviewContextService.reviewUrl({ repo: '/r', base: 'main', head: 'feature/x' }, 4317)).toBe(
      'http://127.0.0.1:4317/?repo=%2Fr&base=main&head=feature%2Fx&tab=files',
    );
  });
});
