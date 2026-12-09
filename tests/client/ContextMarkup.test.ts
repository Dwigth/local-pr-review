import { describe, expect, it } from 'vitest';
import { ContextMarkup } from '../../src/client/models/ContextMarkup';

const KNOWN = new Set(['src/a.ts', 'src/b.ts']);

describe('ContextMarkup.parseTarget', () => {
  it.each([
    ['src/a.ts', { path: 'src/a.ts', side: 'new', startLine: null, endLine: null }],
    ['./src/a.ts', { path: 'src/a.ts', side: 'new', startLine: null, endLine: null }],
    ['src/a.ts#L7', { path: 'src/a.ts', side: 'new', startLine: 7, endLine: 7 }],
    ['src/a.ts#L7-L9', { path: 'src/a.ts', side: 'new', startLine: 7, endLine: 9 }],
    ['src/a.ts#L7-9', { path: 'src/a.ts', side: 'new', startLine: 7, endLine: 9 }],
    ['src/a.ts#L9-L7', { path: 'src/a.ts', side: 'new', startLine: 9, endLine: 9 }],
    ['src/a.ts#old-L3-L4', { path: 'src/a.ts', side: 'old', startLine: 3, endLine: 4 }],
  ])('parses %s', (target, expected) => {
    expect(ContextMarkup.parseTarget(target)).toEqual(expected);
  });

  it('describes references for tooltips', () => {
    expect(ContextMarkup.describe({ path: 'a.ts', side: 'new', startLine: null, endLine: null })).toBe('a.ts');
    expect(ContextMarkup.describe({ path: 'a.ts', side: 'new', startLine: 2, endLine: 2 })).toBe('a.ts, line 2');
    expect(ContextMarkup.describe({ path: 'a.ts', side: 'old', startLine: 2, endLine: 5 })).toBe('a.ts, lines 2–5 (previous version)');
  });
});

describe('ContextMarkup.parse', () => {
  it('splits paragraphs and lists, joining wrapped lines', () => {
    const blocks = ContextMarkup.parse('First line\nsame paragraph.\n\n- item one\n  continues\n* item two\nAfter list', KNOWN, 'k');
    expect(blocks).toEqual([
      { kind: 'paragraph', inlines: [{ kind: 'text', text: 'First line same paragraph.' }] },
      { kind: 'list', items: [[{ kind: 'text', text: 'item one continues' }], [{ kind: 'text', text: 'item two' }]] },
      { kind: 'paragraph', inlines: [{ kind: 'text', text: 'After list' }] },
    ]);
  });

  it('turns sentences written as links into code references with unique keys', () => {
    const [block] = ContextMarkup.parse('[Validates input](src/a.ts#L2-L4) and [removes x](src/b.ts#old-L1).', KNOWN, 'ctx');
    expect(block).toEqual({
      kind: 'paragraph',
      inlines: [
        {
          kind: 'reference',
          text: 'Validates input',
          parts: [{ kind: 'text', text: 'Validates input' }],
          key: 'ctx:0',
          target: { path: 'src/a.ts', side: 'new', startLine: 2, endLine: 4 },
        },
        { kind: 'text', text: ' and ' },
        {
          kind: 'reference',
          text: 'removes x',
          parts: [{ kind: 'text', text: 'removes x' }],
          key: 'ctx:1',
          target: { path: 'src/b.ts', side: 'old', startLine: 1, endLine: 1 },
        },
        { kind: 'text', text: '.' },
      ],
    });
  });

  it('keeps `code` and **bold** inside a reference sentence, with a plain-text version', () => {
    const [block] = ContextMarkup.parse('[`store.stats` returns **all** fields](src/a.ts#L3)', KNOWN, 'k');
    expect(block).toMatchObject({
      inlines: [
        {
          kind: 'reference',
          text: 'store.stats returns all fields',
          parts: [
            { kind: 'code', text: 'store.stats' },
            { kind: 'text', text: ' returns ' },
            { kind: 'strong', text: 'all' },
            { kind: 'text', text: ' fields' },
          ],
        },
      ],
    });
  });

  it('links to files outside the diff too (shown as unavailable by the view)', () => {
    const [block] = ContextMarkup.parse('[see](docs/other.md)', KNOWN, 'k');
    expect(block).toMatchObject({ inlines: [{ kind: 'reference', target: { path: 'docs/other.md' } }] });
  });

  it('keeps external links as links, and bold and code as formatting', () => {
    const [block] = ContextMarkup.parse('**Note** see [ticket](https://example.com/T-1) and `npm test`', KNOWN, 'k');
    expect(block).toEqual({
      kind: 'paragraph',
      inlines: [
        { kind: 'strong', text: 'Note' },
        { kind: 'text', text: ' see ' },
        { kind: 'link', text: 'ticket', href: 'https://example.com/T-1' },
        { kind: 'text', text: ' and ' },
        { kind: 'code', text: 'npm test' },
      ],
    });
  });

  it('makes inline code a reference only when it names a changed file', () => {
    const [block] = ContextMarkup.parse('`src/a.ts#L3` vs `src/zzz.ts`', KNOWN, 'k');
    expect(block).toMatchObject({
      inlines: [
        { kind: 'reference', text: 'src/a.ts#L3', target: { path: 'src/a.ts', startLine: 3 } },
        { kind: 'text', text: ' vs ' },
        { kind: 'code', text: 'src/zzz.ts' },
      ],
    });
  });

  it('never produces HTML: markup-like text stays plain text', () => {
    const [block] = ContextMarkup.parse('<img src=x onerror=alert(1)>', KNOWN, 'k');
    expect(block).toEqual({ kind: 'paragraph', inlines: [{ kind: 'text', text: '<img src=x onerror=alert(1)>' }] });
  });

  it('returns no blocks for an empty description', () => {
    expect(ContextMarkup.parse('  \n\n', KNOWN, 'k')).toEqual([]);
  });
});
