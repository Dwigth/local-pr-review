// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContextController } from '../../src/client/controllers/ContextController';
import { DiffViewController } from '../../src/client/controllers/DiffViewController';
import { PullRequestController } from '../../src/client/controllers/PullRequestController';
import type { BrowserStorage } from '../../src/client/models/BrowserStorage';
import type { ContextApi } from '../../src/client/models/ContextApi';
import type { PullRequestApi } from '../../src/client/models/PullRequestApi';
import type { UrlState } from '../../src/client/models/UrlState';
import { FilesTab } from '../../src/client/views/files/FilesTab';
import type { ContextsResponse, PullRequestState, ReviewContext } from '../../src/types';
import { fileDiff } from '../helpers/diffFactory';

const leaderLines = vi.hoisted(() => [] as Array<{ start: Element; end: Element; options: Record<string, unknown>; remove: ReturnType<typeof vi.fn> }>);

vi.mock('leader-line-new', () => ({
  default: vi.fn(function (this: Record<string, unknown>, start: Element, end: Element, options: Record<string, unknown>) {
    const line = { start, end, options, remove: vi.fn(), position: vi.fn(), show: vi.fn(), hide: vi.fn() };
    leaderLines.push(line);
    return line;
  }),
}));

const FILES = [
  fileDiff('src/math.js', [' export function add(a, b) {', '+  if (typeof a !== "number") throw new TypeError();', '   return a + b;']),
  fileDiff('src/main.js', ['+console.log(mul(3, 4));']),
  fileDiff('README.md', ['+docs']),
];

const CONTEXTS: ReviewContext[] = [
  { id: 'ac-1', title: 'AC-1: add() rejects non-numbers', description: '[add() validates its arguments](src/math.js#L2).', files: ['src/math.js'] },
  { id: 'ac-2', title: 'AC-2: Multiplication', description: '[Entry point prints a product](src/main.js#L1)', files: ['src/main.js', 'docs/missing.md'] },
];

function setup() {
  const storage = new Map<string, unknown>([['file-grouping', 'context']]);
  const diffView = new DiffViewController({
    read: (key: string, fallback: unknown) => (storage.has(key) ? storage.get(key) : fallback),
    write: (key: string, value: unknown) => storage.set(key, value),
  } as unknown as BrowserStorage);
  const contextsApi = {
    list: vi.fn(async (): Promise<ContextsResponse> => ({ head: 'feature', storagePath: '/x', updatedAt: null, contexts: CONTEXTS })),
    replace: vi.fn(),
  };
  const contexts = new ContextController(contextsApi as unknown as ContextApi);
  const url = { read: () => ({ repo: '/repo', base: 'main', head: 'feature', tab: 'files', commit: null }), write: vi.fn() };
  const controller = new PullRequestController({} as PullRequestApi, url as unknown as UrlState);
  const state: PullRequestState = {
    ...controller.state,
    repositoryStatus: 'ready',
    summaryStatus: 'ready',
    summary: null,
    diff: { files: FILES, stats: { files: 3, additions: 3, deletions: 0 } },
    diffStatus: 'ready',
  };
  render(<FilesTab controller={controller} state={state} diffView={diffView} contexts={contexts} />);
  return { contexts, diffView, contextsApi };
}

beforeEach(() => {
  leaderLines.length = 0;
  Element.prototype.scrollIntoView = vi.fn();
  globalThis.ResizeObserver ??= class {
    observe() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

afterEach(cleanup);

describe('Files changed grouped by context', () => {
  it('renders one section per context plus the files without context', async () => {
    const { contextsApi } = setup();
    await screen.findAllByText('AC-1: add() rejects non-numbers');
    expect(contextsApi.list).toHaveBeenCalledWith('/repo', 'feature');

    const sections = document.querySelectorAll('.context-section');
    expect([...sections].map((section) => section.getAttribute('aria-label'))).toEqual([
      'AC-1: add() rejects non-numbers',
      'AC-2: Multiplication',
      'Files without context',
    ]);
    expect(within(sections[2] as HTMLElement).getByText('README.md')).toBeTruthy();
    expect(within(sections[1] as HTMLElement).getByText(/Also lists 1 file not changed/)).toBeTruthy();
  });

  it('draws a leader line from the hovered sentence to the referenced line and highlights it', async () => {
    setup();
    const sentence = await screen.findByText('add() validates its arguments');
    act(() => void fireEvent.mouseEnter(sentence));

    expect(leaderLines).toHaveLength(1);
    const [line] = leaderLines;
    expect(line!.start).toBe(sentence);
    expect(line!.end.getAttribute('data-new-line')).toBe('2');
    expect(line!.end.closest('#context-ac-1')).not.toBeNull();
    expect(line!.options).toMatchObject({ endPlug: 'arrow3', path: 'fluid', dash: false });
    expect(line!.end.classList.contains('is-referenced')).toBe(true);
    expect(sentence.classList.contains('is-connected')).toBe(true);

    act(() => void fireEvent.mouseLeave(sentence));
    expect(line!.remove).toHaveBeenCalled();
    expect(document.querySelectorAll('.is-referenced')).toHaveLength(0);
  });

  it('pins a reference on click, expanding a collapsed file and scrolling to it; Escape unpins', async () => {
    const { contexts, diffView } = setup();
    const sentence = await screen.findByText('Entry point prints a product');
    act(() => diffView.toggleViewed('src/main.js'));
    expect(diffView.state.collapsed.has('src/main.js')).toBe(true);

    await act(async () => {
      fireEvent.click(sentence);
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });
    expect(contexts.state.pinnedReference).toBe('context-ac-2:0');
    expect(diffView.state.collapsed.has('src/main.js')).toBe(false);
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    expect(leaderLines.at(-1)!.end.getAttribute('data-new-line')).toBe('1');

    act(() => void fireEvent.keyDown(window, { key: 'Escape' }));
    expect(contexts.state.pinnedReference).toBeNull();
  });

  it('marks references to files outside the diff as unavailable', async () => {
    const { contexts } = setup();
    await screen.findAllByText('AC-2: Multiplication');
    act(() => {
      (contexts as unknown as { setState: (patch: object) => void }).setState({
        contexts: [{ ...CONTEXTS[0]!, description: '[Docs updated](docs/missing.md)' }],
      });
    });
    const reference = screen.getByText('Docs updated');
    expect(reference.classList.contains('is-unavailable')).toBe(true);
    expect(reference.getAttribute('role')).toBeNull();
  });

  it('switches back to the file tree grouping', async () => {
    setup();
    await screen.findAllByText('AC-1: add() rejects non-numbers');
    fireEvent.click(screen.getByRole('button', { name: 'Files' }));
    expect(document.querySelectorAll('.context-section')).toHaveLength(0);
    expect(screen.getByRole('tree', { name: 'Changed files' })).toBeTruthy();
  });
});
