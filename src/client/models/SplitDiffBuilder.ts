import type { DiffLine, SplitRow } from '../../types';

/** Pairs deletions with following additions so split view shows old and new side by side. */
export class SplitDiffBuilder {
  static build(lines: DiffLine[]): SplitRow[] {
    const rows: SplitRow[] = [];
    let deletions: DiffLine[] = [];
    let additions: DiffLine[] = [];

    const flush = (): void => {
      const size = Math.max(deletions.length, additions.length);
      for (let i = 0; i < size; i++) rows.push({ left: deletions[i] ?? null, right: additions[i] ?? null });
      deletions = [];
      additions = [];
    };

    for (const line of lines) {
      if (line.kind === 'context') {
        flush();
        rows.push({ left: line, right: line });
      } else if (line.kind === 'deletion') {
        if (additions.length) flush();
        deletions.push(line);
      } else {
        additions.push(line);
      }
    }
    flush();
    return rows;
  }
}
