import { describe, expect, it } from 'vitest';
import { ContextGrouper } from '../../src/client/models/ContextGrouper';
import type { ReviewContext } from '../../src/types';
import { fileDiff } from '../helpers/diffFactory';

const files = [fileDiff('src/a.ts'), fileDiff('src/b.ts'), fileDiff('src/c.ts')];
const contexts: ReviewContext[] = [
  { id: 'ac-1', title: 'AC-1', description: 'Uses [a](src/a.ts#L1).', files: ['src/b.ts', 'src/a.ts', 'gone.ts'] },
  { id: 'ac-2', title: 'AC-2', description: '- `src/a.ts`', files: ['src/a.ts'] },
];

describe('ContextGrouper', () => {
  it('keeps the context file order, reports missing files and collects the rest at the end', () => {
    const sections = ContextGrouper.group(contexts, files);
    expect(sections.map((section) => [section.context?.id ?? null, section.files.map((file) => file.path), section.missing])).toEqual([
      ['ac-1', ['src/b.ts', 'src/a.ts'], ['gone.ts']],
      ['ac-2', ['src/a.ts'], []],
      [null, ['src/c.ts'], []],
    ]);
    expect(sections.map((section) => section.sectionId)).toEqual(['context-ac-1', 'context-ac-2', 'context-__ungrouped__']);
  });

  it('omits the trailing section when every file has a context', () => {
    expect(ContextGrouper.group([{ ...contexts[0]!, files: ['src/a.ts', 'src/b.ts', 'src/c.ts'] }], files)).toHaveLength(1);
  });

  it('indexes every reference with the section it belongs to', () => {
    const references = ContextGrouper.references(ContextGrouper.group(contexts, files));
    expect([...references.entries()]).toEqual([
      ['context-ac-1:0', { sectionId: 'context-ac-1', target: { path: 'src/a.ts', side: 'new', startLine: 1, endLine: 1 } }],
      ['context-ac-2:0', { sectionId: 'context-ac-2', target: { path: 'src/a.ts', side: 'new', startLine: null, endLine: null } }],
    ]);
  });
});
