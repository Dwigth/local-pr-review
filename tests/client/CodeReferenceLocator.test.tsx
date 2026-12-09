// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CodeReferenceLocator } from '../../src/client/models/CodeReferenceLocator';
import { SplitDiffTable } from '../../src/client/views/files/SplitDiffTable';
import { UnifiedDiffTable } from '../../src/client/views/files/UnifiedDiffTable';
import type { DiffTableProps } from '../../src/types';
import { fileDiff } from '../helpers/diffFactory';

const FILE = fileDiff('src/a.ts', [' keep', '-old one', '-old two', '+new one', '+new two', '+new three', ' tail'], 10, 10);

function renderFile(Table: (props: DiffTableProps) => React.ReactNode, sectionId?: string) {
  const file = (
    <section className="file" data-file-path="src/a.ts">
      <header className="file-header">src/a.ts</header>
      <Table file={FILE} highlighted={new Map()} />
    </section>
  );
  return render(sectionId ? <div id={sectionId}>{file}</div> : file);
}

afterEach(cleanup);

describe('CodeReferenceLocator', () => {
  it('finds a new-version line range as unified rows', () => {
    renderFile(UnifiedDiffTable);
    const located = CodeReferenceLocator.locate({ path: 'src/a.ts', side: 'new', startLine: 11, endLine: 12 }, undefined)!;
    expect(located.exact).toBe(true);
    expect(located.lines.map((element) => [element.tagName, element.dataset.newLine, element.className])).toEqual([
      ['TR', '11', 'diff-line diff-line--addition'],
      ['TR', '12', 'diff-line diff-line--addition'],
    ]);
    expect(located.anchor).toBe(located.lines[0]);
  });

  it('finds old-version lines as split-view code cells', () => {
    renderFile(SplitDiffTable);
    const located = CodeReferenceLocator.locate({ path: 'src/a.ts', side: 'old', startLine: 11, endLine: 12 })!;
    expect(located.lines.map((element) => [element.tagName, element.dataset.oldLine, element.className])).toEqual([
      ['TD', '11', 'blob-code diff-cell--deletion'],
      ['TD', '12', 'blob-code diff-cell--deletion'],
    ]);
  });

  it('falls back to the file header for whole-file references and lines outside the hunks', () => {
    renderFile(UnifiedDiffTable);
    const header = document.querySelector('.file-header');
    expect(CodeReferenceLocator.locate({ path: 'src/a.ts', side: 'new', startLine: null, endLine: null })).toEqual({ anchor: header, lines: [], exact: true });
    expect(CodeReferenceLocator.locate({ path: 'src/a.ts', side: 'new', startLine: 500, endLine: 501 })).toEqual({ anchor: header, lines: [], exact: false });
    expect(CodeReferenceLocator.locate({ path: 'nope.ts', side: 'new', startLine: null, endLine: null })).toBeNull();
  });

  it('prefers the copy of a file inside the given section', () => {
    renderFile(UnifiedDiffTable);
    renderFile(UnifiedDiffTable, 'context-ac-2');
    const inSection = CodeReferenceLocator.file('src/a.ts', 'context-ac-2');
    expect(inSection?.closest('#context-ac-2')).not.toBeNull();
    expect(CodeReferenceLocator.file('src/a.ts')?.closest('#context-ac-2')).toBeNull();
  });
});
