import type { DiffHunk, DiffViewMode } from '../../../types';

interface HunkHeaderRowProps {
  hunk: DiffHunk;
  mode: DiffViewMode;
}

export function HunkHeaderRow({ hunk, mode }: HunkHeaderRowProps) {
  return (
    <tr className="diff-hunk">
      <td className="blob-num blob-num-hunk" colSpan={mode === 'split' ? 1 : 2} />
      <td className="blob-code blob-code-hunk" colSpan={mode === 'split' ? 3 : 1}>
        {hunk.header}
      </td>
    </tr>
  );
}
