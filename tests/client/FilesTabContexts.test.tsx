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

type FakeLine = {
  start: unknown;
  end: Element;
  options: Record<string, unknown>;
  remove: ReturnType<typeof vi.fn>;
  show: ReturnType<typeof vi.fn>;
  hide: ReturnType<typeof vi.fn>;
  setOptions: ReturnType<typeof vi.fn>;
};
const leaderLines = vi.hoisted(() => [] as FakeLine[]);

vi.mock('leader-line-new', () => {
  const LeaderLine = vi.fn(function (start: unknown, end: Element, options: Record<string, unknown>) {
    const line = { start, end, options, remove: vi.fn(), position: vi.fn(), show: vi.fn(), hide: vi.fn(), setOptions: vi.fn() };
    leaderLines.push(line);
    return line;
  });
  return { default: Object.assign(LeaderLine, { pointAnchor: (element: Element, point: object) => ({ element, ...point }) }) };
});

/** Lays out elements for happy-dom (which has no layout): each matched element gets the given box. */
function layout(boxes: Array<[match: (element: Element) => boolean, box: { top: number; left: number; width: number; height: number }]>) {
  const rect = (box: { top: number; left: number; width: number; height: number }) =>
    ({ ...box, x: box.left, y: box.top, right: box.left + box.width, bottom: box.top + box.height, toJSON: () => box }) as DOMRect;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const box = boxes.find(([match]) => match(this))?.[1];
    return rect(box ?? { top: 0, left: 0, width: 0, height: 0 });
  });
}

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
    expect((line!.start as { element: Element }).element).toBe(sentence);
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

  it('renders code inside a reference sentence as code, not as backticks', async () => {
    const { contexts } = setup();
    await screen.findAllByText('AC-2: Multiplication');
    act(() => {
      (contexts as unknown as { setState: (patch: object) => void }).setState({
        contexts: [{ ...CONTEXTS[0]!, description: '[`add()` validates](src/math.js#L2)' }],
      });
    });
    const reference = document.querySelector('[data-reference-key]')!;
    expect(reference.textContent).toBe('add() validates');
    expect(reference.querySelector('code')?.textContent).toBe('add()');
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

  it('starts the line where the sentence text ends, not at the edge of its wrapped box', async () => {
    setup();
    const sentence = await screen.findByText('add() validates its arguments');
    // Two wrapped lines: the box is 300px wide, but the second line ends 120px in.
    vi.spyOn(sentence, 'getBoundingClientRect').mockReturnValue({ top: 100, left: 20, width: 300, height: 40, right: 320, bottom: 140 } as DOMRect);
    vi.spyOn(sentence, 'getClientRects').mockReturnValue([
      { top: 100, left: 40, right: 320, bottom: 120, height: 20 },
      { top: 120, left: 20, right: 140, bottom: 140, height: 20 },
    ] as unknown as DOMRectList);
    act(() => void fireEvent.mouseEnter(sentence));
    const { element, ...point } = leaderLines.at(-1)!.start as { element: Element; x: number; y: number };
    expect(element).toBe(sentence);
    expect(point).toEqual({ x: 120, y: 30 });
  });

  it('shows which way the code is when it is off screen, and the line once both ends are visible', async () => {
    setup();
    const sentence = await screen.findByText('add() validates its arguments');
    const target = () => document.querySelector('#context-ac-1 [data-new-line="2"]');
    let codeTop = 5000;
    layout([
      [(element) => element === sentence, { top: 100, left: 20, width: 200, height: 20 }],
      [(element) => element === target(), { top: codeTop, left: 400, width: 800, height: 20 }],
    ]);
    act(() => void fireEvent.mouseEnter(sentence));
    const line = leaderLines.at(-1)!;
    expect(sentence.dataset.targetDirection).toBe('below');
    expect(line.hide).toHaveBeenCalled();
    expect(line.show).not.toHaveBeenCalled();

    codeTop = 300;
    layout([
      [(element) => element === sentence, { top: 100, left: 20, width: 200, height: 20 }],
      [(element) => element === target(), { top: codeTop, left: 400, width: 800, height: 20 }],
    ]);
    await act(async () => {
      window.dispatchEvent(new Event('scroll'));
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });
    expect(sentence.dataset.targetDirection).toBeUndefined();
    expect(line.show).toHaveBeenCalled();

    act(() => void fireEvent.mouseLeave(sentence));
    expect(sentence.dataset.targetDirection).toBeUndefined();
  });

  it('highlights a file shared by several contexts only in the card that was used', async () => {
    const { contexts, diffView } = setup();
    await screen.findAllByText('AC-2: Multiplication');
    act(() => {
      (contexts as unknown as { setState: (patch: object) => void }).setState({
        contexts: [CONTEXTS[0]!, { ...CONTEXTS[1]!, files: ['src/main.js', 'src/math.js'] }],
      });
    });
    const cards = [...document.querySelectorAll<HTMLElement>('.context-card')];
    const active = () => cards.map((card) => card.querySelectorAll('.tree-row.is-active').length);

    fireEvent.click(within(cards[1]!).getByTitle('src/math.js'));
    expect(active()).toEqual([0, 1, 0]);
    expect(diffView.state).toMatchObject({ activePath: 'src/math.js', activeSection: 'context-ac-2' });

    fireEvent.click(within(cards[0]!).getByTitle('src/math.js'));
    expect(active()).toEqual([1, 0, 0]);
  });
});
