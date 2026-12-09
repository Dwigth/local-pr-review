import type { DiffLine, FileDiff } from '../../src/types';

/** Builds a FileDiff with one hunk from compact line specs: "+text", "-text" or " text". */
export function fileDiff(path: string, lines: string[] = [], oldStart = 1, newStart = 1): FileDiff {
  let oldNumber = oldStart;
  let newNumber = newStart;
  const parsed: DiffLine[] = lines.map((spec) => {
    const content = spec.slice(1);
    if (spec.startsWith('+')) return { kind: 'addition', content, oldNumber: null, newNumber: newNumber++, noNewlineAtEnd: false };
    if (spec.startsWith('-')) return { kind: 'deletion', content, oldNumber: oldNumber++, newNumber: null, noNewlineAtEnd: false };
    return { kind: 'context', content, oldNumber: oldNumber++, newNumber: newNumber++, noNewlineAtEnd: false };
  });
  return {
    path,
    oldPath: null,
    status: 'modified',
    additions: parsed.filter((line) => line.kind === 'addition').length,
    deletions: parsed.filter((line) => line.kind === 'deletion').length,
    isBinary: false,
    oldMode: null,
    newMode: null,
    hunks: parsed.length ? [{ header: `@@ -${oldStart} +${newStart} @@`, oldStart, oldLines: 0, newStart, newLines: 0, lines: parsed }] : [],
  };
}
